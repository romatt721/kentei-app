"""本アプリの計算結果を SciPy / statsmodels の結果と照合する。

使い方（詳しくは scripts/crosscheck/README.md）:
    npx tsx scripts/crosscheck/gen.ts cases.json
    python3 scripts/crosscheck/check.py cases.json issues.json

gen.ts が書き出した「入力データと本アプリの計算結果」を1件ずつ読み、同じデータを
SciPy / statsmodels で計算した値と比べる。統計量・p値のどちらかが一致しない検定が
1件でもあれば終了コード1で終わる。
"""
import json, sys, math, warnings
import numpy as np
from scipy import stats
import pandas as pd
warnings.filterwarnings('ignore')
from statsmodels.stats.contingency_tables import mcnemar as sm_mcnemar, cochrans_q
from statsmodels.stats.anova import AnovaRM, anova_lm
from statsmodels.formula.api import ols

cases = json.load(open(sys.argv[1]))
from collections import defaultdict
summary = defaultdict(lambda: dict(n=0, err=0, ok=0, bad=0, skipped=0))
bad = []

def close(a, b, rtol=1e-6, atol=1e-9):
    if a is None or b is None: return False
    if isinstance(a, float) and isinstance(b, float) and math.isnan(a) and math.isnan(b): return True
    if math.isinf(a) or math.isinf(b): return a == b
    return abs(a - b) <= atol + rtol * abs(b)

def pclose(a, b):
    # p-values: absolute 1e-6 or relative 1e-4
    if a is None or b is None or (isinstance(b, float) and math.isnan(b)): return None
    return abs(a - b) <= max(2e-6, 1e-4 * abs(b))

def ref(c):
    t = c['test']; i = c['input']
    if t == 't-indep':
        r = stats.ttest_ind(i['a'], i['b'], equal_var=True); return dict(stat=r.statistic, p=r.pvalue)
    if t == 'welch':
        r = stats.ttest_ind(i['a'], i['b'], equal_var=False); return dict(stat=r.statistic, p=r.pvalue, df=r.df)
    if t == 't-paired':
        r = stats.ttest_rel(i['a'], i['b']); return dict(stat=r.statistic, p=r.pvalue)
    if t == 't-one':
        r = stats.ttest_1samp(i['a'], i['mu0']); return dict(stat=r.statistic, p=r.pvalue)
    if t == 'f-var':
        a, b = np.array(i['a']), np.array(i['b'])
        f = a.var(ddof=1) / b.var(ddof=1); d1, d2 = len(a) - 1, len(b) - 1
        cdf = stats.f.cdf(f, d1, d2); sf = stats.f.sf(f, d1, d2)
        return dict(stat=f, p=min(1, 2 * min(cdf, sf)))
    if t == 'levene':
        r = stats.levene(*i['groups'], center='mean'); return dict(stat=r.statistic, p=r.pvalue)
    if t == 'anova':
        r = stats.f_oneway(*i['groups'])
        tk = stats.tukey_hsd(*i['groups'])
        k = len(i['groups'])
        tp = [tk.pvalue[a][b] for a in range(k) for b in range(a + 1, k)]
        return dict(stat=r.statistic, p=r.pvalue, tukey=tp)
    if t == 'two-way':
        a, b = i['a'], i['b']
        rows = []
        for idx, cell in enumerate(i['cells']):
            for v in cell: rows.append(dict(y=v, A=idx // b, B=idx % b))
        df = pd.DataFrame(rows)
        # centre y for numerical stability in OLS
        df['y'] = df['y'] - df['y'].mean()
        m = ols('y ~ C(A) * C(B)', data=df).fit()
        tab = anova_lm(m, typ=2)
        return dict(fA=tab.loc['C(A)', 'F'], pA=tab.loc['C(A)', 'PR(>F)'], fB=tab.loc['C(B)', 'F'], pB=tab.loc['C(B)', 'PR(>F)'], fAB=tab.loc['C(A):C(B)', 'F'], pAB=tab.loc['C(A):C(B)', 'PR(>F)'])
    if t == 'rm':
        conds = np.array(i['conds']); k, n = conds.shape
        g = conds.mean(); ssc = n * ((conds.mean(axis=1) - g) ** 2).sum(); sss = k * ((conds.mean(axis=0) - g) ** 2).sum()
        sst = ((conds - g) ** 2).sum(); sse = sst - ssc - sss
        f = (ssc / (k - 1)) / (sse / ((k - 1) * (n - 1)))
        # independent check through statsmodels
        rows = [dict(y=conds[j, s] - g, c=j, s=s) for j in range(k) for s in range(n)]
        r = AnovaRM(pd.DataFrame(rows), 'y', 's', within=['c']).fit().anova_table
        return dict(stat=r['F Value'].iloc[0], p=r['Pr > F'].iloc[0])
    if t == 'pearson':
        r = stats.pearsonr(i['a'], i['b']); return dict(r=r.statistic, p=r.pvalue)
    if t == 'spearman':
        r = stats.spearmanr(i['a'], i['b']); return dict(r=r.statistic, p=r.pvalue)
    if t == 'kendall':
        r = stats.kendalltau(i['a'], i['b'], method='asymptotic'); return dict(r=r.statistic, p=r.pvalue)
    if t == 'shapiro':
        r = stats.shapiro(i['a']); return dict(stat=r.statistic, p=r.pvalue)
    if t == 'mwu':
        r = stats.mannwhitneyu(i['a'], i['b'], alternative='two-sided', method='asymptotic', use_continuity=True)
        n1, n2 = len(i['a']), len(i['b'])
        return dict(stat=min(r.statistic, n1 * n2 - r.statistic), p=r.pvalue)
    if t == 'wilcoxon':
        d = np.array(i['a']) - np.array(i['b'])
        d = np.round(d, 9) if np.abs(d).max() > 1e-3 else d
        r = stats.wilcoxon(d, zero_method='wilcox', correction=True, method='asymptotic'); return dict(stat=r.statistic, p=r.pvalue)
    if t == 'kw':
        r = stats.kruskal(*i['groups']); return dict(stat=r.statistic, p=r.pvalue)
    if t == 'sign':
        d = np.array(i['a']) - np.array(i['b']); pos = int((d > 0).sum()); n = int((d != 0).sum())
        return dict(stat=pos, p=stats.binomtest(pos, n, 0.5).pvalue)
    if t == 'friedman':
        conds = i['conds']
        if len(conds) < 3: return None
        r = stats.friedmanchisquare(*conds); return dict(stat=r.statistic, p=r.pvalue)
    if t == 'cochran':
        x = np.array(i['conds']).T
        r = cochrans_q(x, return_object=True); return dict(stat=r.statistic, p=r.pvalue)
    if t == 'mcnemar':
        tb = i['table']; n = tb[0][1] + tb[1][0]
        if n <= 25:
            r = sm_mcnemar(tb, exact=True); return dict(stat=float(min(tb[0][1], tb[1][0])), p=r.pvalue)
        # 連続性補正つきχ²。statsmodels は b = c のときも (0-1)²/(b+c) を返すが、
        # R の mcnemar.test と本アプリは b = c のとき χ² = 0（p = 1）とするので、定義式で計算する
        b, c_ = tb[0][1], tb[1][0]
        chi2 = max(0, abs(b - c_) - 1) ** 2 / n
        return dict(stat=chi2, p=float(stats.chi2.sf(chi2, 1)))
    if t == 'chi2':
        r = stats.chi2_contingency(i['table'], correction=False); return dict(stat=r.statistic, p=r.pvalue)
    if t == 'fisher':
        r = stats.fisher_exact(i['table']); return dict(stat=r.pvalue, p=r.pvalue)
    if t == 'gof':
        obs = np.array(i['obs'], dtype=float); ra = np.array(i['ratios'], dtype=float)
        exp = obs.sum() * ra / ra.sum()
        r = stats.chisquare(obs, exp); return dict(stat=r.statistic, p=r.pvalue)
    raise KeyError(t)

for c in cases:
    t = c['test']; s = summary[t]; s['n'] += 1
    if 'error' in c:
        s['err'] += 1
        # is the error justified? try reference
        try:
            r = ref(c)
            if r is not None and 'p' in r and r['p'] is not None and not math.isnan(r['p']):
                bad.append((t, 'APP_ERROR_BUT_REF_OK', c['error'], r, c['input']))
        except Exception as e:
            pass
        continue
    res = c['result']
    try:
        r = ref(c)
    except Exception as e:
        s['skipped'] += 1
        bad.append((t, 'REF_ERROR_BUT_APP_OK', repr(e)[:200], dict(stat=res['statValue'], p=res['pValue']), c['input']))
        continue
    if r is None:
        s['skipped'] += 1; continue
    problems = []
    ap = res['pValue']
    if ap is None or (isinstance(ap, float) and math.isnan(ap)): problems.append(('p is NaN/None', ap, r.get('p')))
    if t == 'two-way':
        rows = {x['source']: x for x in res['anovaRows']}
        for key, f, p in [('要因A', 'fA', 'pA'), ('要因B', 'fB', 'pB'), ('交互作用 A×B', 'fAB', 'pAB')]:
            if not close(rows[key]['f'], r[f], rtol=1e-5, atol=1e-6): problems.append((key + ' F', rows[key]['f'], r[f]))
            if pclose(rows[key]['p'], r[p]) is False: problems.append((key + ' p', rows[key]['p'], r[p]))
    else:
        if 'stat' in r:
            av = res['statValue']
            ok = close(abs(av) if av is not None else None, abs(r['stat']), rtol=1e-5, atol=1e-7)
            if not ok: problems.append(('stat', av, r['stat']))
        if 'r' in r:
            if not close(res['correlation']['r'], r['r'], rtol=1e-6, atol=1e-9): problems.append(('r', res['correlation']['r'], r['r']))
        if pclose(ap, r['p']) is False: problems.append(('p', ap, r['p']))
        if 'df' in r and not close(float(res['df']), r['df'], rtol=1e-3, atol=0.006): problems.append(('df', res['df'], r['df']))
        if 'tukey' in r:
            for row, rp in zip(res['tukey'], r['tukey']):
                if abs(row['p'] - rp) > max(5e-5, 1e-3 * rp): problems.append(('tukey p ' + row['pair'], row['p'], rp))
    if problems:
        s['bad'] += 1; bad.append((t, 'MISMATCH', problems, None, c['input']))
    else:
        s['ok'] += 1

print(f"{'test':10s} {'n':>5s} {'ok':>5s} {'bad':>5s} {'apperr':>6s} {'skip':>5s}")
for t, s in summary.items():
    print(f"{t:10s} {s['n']:5d} {s['ok']:5d} {s['bad']:5d} {s['err']:6d} {s['skipped']:5d}")
json.dump(bad, open(sys.argv[2], 'w'), ensure_ascii=False, default=str)
from collections import Counter
counts = Counter(b[1] for b in bad)
mismatches = counts.get('MISMATCH', 0)
print()
print(f"結果が一致しなかった件数（MISMATCH）: {mismatches}")
print(f"本アプリはエラーにしたが参照側は値を返した件数（APP_ERROR_BUT_REF_OK）: {counts.get('APP_ERROR_BUT_REF_OK', 0)}")
print("  ※ 値がすべて同じ・変化したペアが0など、計算できないデータを本アプリが意図的にエラーにしているもの。")
print("    参照側は inf や p=1 を返す。内容は出力ファイルで確認できる。")
print(f"参照側がエラーになった件数（REF_ERROR_BUT_APP_OK）: {counts.get('REF_ERROR_BUT_APP_OK', 0)}")
sys.exit(1 if mismatches else 0)
