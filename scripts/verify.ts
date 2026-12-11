/**
 * 統計計算の検算スクリプト。実行: npm run verify（= npx tsx scripts/verify.ts）
 *
 * 期待値の出どころ:
 *  - 「SciPy」と書いた値は SciPy 1.18.1 の出力（2026年12月に再計算して小数6桁以上で記載）。
 *    同じデータを R 4.3.3 の標準関数（t.test, var.test, aov, TukeyHSD, wilcox.test, kruskal.test,
 *    friedman.test, chisq.test, fisher.test, mcnemar.test, cor.test, shapiro.test, binom.test）でも
 *    計算し、同じ値になることを確認済み
 *  - 「手計算」と書いた値は定義式から直接求めた値
 *  - Tukey法は数表の臨界値、および k=2 のときにt分布と一致する性質で確認
 * 許容誤差(tol)は、期待値の桁数で表せる範囲でできるだけ小さくしている
 * （以前は許容誤差が大きく、期待値の4桁目以降の誤りを見逃していたため）。
 */
import jStat from 'jstat';
import { formatApa } from '../src/stats/apa';
import { chiSquareGoodness } from '../src/stats/chiSquareGoodness';
import { chiSquareIndependence } from '../src/stats/chiSquareIndependence';
import { cochranQ } from '../src/stats/cochranQ';
import { friedmanTest } from '../src/stats/friedmanTest';
import { fTestVariance } from '../src/stats/fTestVariance';
import { kendallTau } from '../src/stats/kendallTau';
import { leveneTest } from '../src/stats/leveneTest';
import { mcnemarTest } from '../src/stats/mcnemarTest';
import { repeatedMeasuresAnova } from '../src/stats/repeatedMeasuresAnova';
import { shapiroWilk } from '../src/stats/shapiroWilk';
import { signTest } from '../src/stats/signTest';
import { tTestOneSample } from '../src/stats/tTestOneSample';
import { twoWayAnova } from '../src/stats/twoWayAnova';
import { welchTTest } from '../src/stats/welchTTest';
import { translateStatsText } from '../src/stats/statsLabels';
import { getLocalizedTest } from '../src/data/tests.en';
import { tests, getTestById } from '../src/data/tests';
import { GUIDE_NODES, GUIDE_START, parseResult } from '../src/data/guideTree';
import { getLocalizedNode, GUIDE_NODES_EN } from '../src/data/guideTree.en';
import { computeResult, parseCell } from '../src/stats/index';
import { exactDiff } from '../src/stats/utils';
import { fisherExact } from '../src/stats/fisherExact';
import { kruskalWallis } from '../src/stats/kruskalWallis';
import { mannWhitneyU } from '../src/stats/mannWhitneyU';
import { oneWayAnova } from '../src/stats/oneWayAnova';
import { pearsonCorrelation } from '../src/stats/pearsonCorrelation';
import { spearmanCorrelation } from '../src/stats/spearmanCorrelation';
import { tTestIndependent } from '../src/stats/tTestIndependent';
import { tTestPaired } from '../src/stats/tTestPaired';
import { ptukey } from '../src/stats/tukey';
import { wilcoxonSigned } from '../src/stats/wilcoxonSigned';

let failed = 0;
let total = 0;

function check(name: string, actual: number, expected: number, tol: number) {
  const ok = Math.abs(actual - expected) <= tol;
  total++;
  if (!ok) failed++;
  console.log(
    `${ok ? 'OK ' : 'NG '} ${name}: actual=${actual.toFixed(6)} expected=${expected.toFixed(6)} (tol=${tol})`,
  );
}

// --- 対応なしt検定: A=[1..5], B=[2,4,6,8,10] → SciPy ttest_ind: t=-1.897367, df=8, p=0.094350
{
  const r = tTestIndependent([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]);
  check('t-indep t', r.statValue, -1.897367, 1e-6);
  check('t-indep p', r.pValue, 0.09435, 1e-6);
}

// --- 対応ありt検定: SciPy ttest_rel: t=-3.207135, df=4, p=0.032678
{
  const r = tTestPaired([1, 2, 3, 4, 5], [2, 3, 5, 4, 7]);
  check('t-paired t', r.statValue, -3.207135, 1e-6);
  check('t-paired p', r.pValue, 0.032678, 1e-6);
}

// --- ANOVA: [[1,2,3],[2,3,4],[4,5,6]] → SciPy f_oneway: F=7, df=(2,6), p=0.027000
{
  const r = oneWayAnova([
    [1, 2, 3],
    [2, 3, 4],
    [4, 5, 6],
  ]);
  check('anova F', r.statValue, 7, 1e-9);
  check('anova p', r.pValue, 0.027, 1e-6);
  // Tukey法の多重比較: R の TukeyHSD → p adj = 0.482727（1-2）, 0.024229（1-3）, 0.108867（2-3）
  // （ステューデント化された範囲分布を数値積分で近似しているため、許容誤差は0.0005）
  check('tukey p (群1-群2)', r.tukey![0].p, 0.482727, 0.0005);
  check('tukey p (群1-群3)', r.tukey![1].p, 0.024229, 0.0005);
  check('tukey p (群2-群3)', r.tukey![2].p, 0.108867, 0.0005);
}

// --- ptukey: k=2 のとき ptukey(q,2,df) = 2*P(T<=q/√2) - 1 と一致するはず
for (const df of [5, 15, 60]) {
  for (const q of [1.5, 3.0, 4.5]) {
    const exact = 2 * jStat.studentt.cdf(q / Math.SQRT2, df) - 1;
    check(`ptukey(q=${q},k=2,df=${df})`, ptukey(q, 2, df), exact, 0.0005);
  }
}
// 数表の臨界値: q_{0.05}(k=3, df=12) = 3.773 → CDF ≈ 0.95
check('ptukey(3.773,3,12)', ptukey(3.773, 3, 12), 0.95, 0.001);

// --- マン・ホイットニー: A=[1..5], B=[6..10] → SciPy mannwhitneyu(method='asymptotic'): U=0, p=0.012186
{
  const r = mannWhitneyU([1, 2, 3, 4, 5], [6, 7, 8, 9, 10]);
  check('MWU U', r.statValue, 0, 1e-9);
  check('MWU p', r.pValue, 0.012186, 1e-6);
}

// --- ウィルコクソン符号順位: 差=[+1..+5] → SciPy wilcoxon(method='asymptotic', correction=True): W=0, p=0.059058
{
  const r = wilcoxonSigned([2, 4, 6, 8, 10], [1, 2, 3, 4, 5]);
  check('wilcoxon W', r.statValue, 0, 1e-9);
  check('wilcoxon p', r.pValue, 0.059058, 1e-6);
}

// --- クラスカル・ウォリス: [[1,2,3],[4,5,6],[7,8,9]] → SciPy kruskal: H=7.2, p=0.027324
{
  const r = kruskalWallis([
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
  ]);
  check('KW H', r.statValue, 7.2, 1e-9);
  check('KW p', r.pValue, 0.027324, 1e-6);
}

// --- カイ二乗独立性: [[10,20],[30,40]] → SciPy chi2_contingency(correction=False): χ²=0.793651, df=1, p=0.372998
{
  const r = chiSquareIndependence([
    [10, 20],
    [30, 40],
  ]);
  check('chi2', r.statValue, 0.793651, 1e-6);
  check('chi2 p', r.pValue, 0.372998, 1e-6);
}

// --- フィッシャー正確検定: [[1,9],[11,3]] → 両側p=0.00275946（SciPy fisher_exact。Rのfisher.testと同じ定義）
{
  const r = fisherExact([
    [1, 9],
    [11, 3],
  ]);
  check('fisher p', r.pValue, 0.00275946, 1e-8);
}

// --- ピアソン: x=[1..5], y=[2,1,4,3,7] → SciPy pearsonr: r=0.824163, p=0.086139
{
  const r = pearsonCorrelation([1, 2, 3, 4, 5], [2, 1, 4, 3, 7]);
  check('pearson r', r.correlation!.r, 0.824163, 1e-6);
  check('pearson p', r.pValue, 0.086139, 1e-6);
}

// --- スピアマン: 同データ → SciPy spearmanr: ρ=0.8, t近似p=0.104088
{
  const r = spearmanCorrelation([1, 2, 3, 4, 5], [2, 1, 4, 3, 7]);
  check('spearman rho', r.correlation!.r, 0.8, 1e-9);
  check('spearman p', r.pValue, 0.104088, 1e-6);
}

// ===== 追加13検定（SciPyの出力・手計算と照合） =====

// --- 1標本t検定: scipy.ttest_1samp → t=0.727607, p=0.490469
{
  const r = tTestOneSample([4.8, 5.2, 5.6, 4.7, 5.1, 5.0, 4.9, 5.3], 5.0);
  check('one-sample t', r.statValue, 0.727607, 1e-6);
  check('one-sample p', r.pValue, 0.490469, 1e-6);
}

// --- ウェルチ: scipy.ttest_ind(equal_var=False) → t=-1.897367, p=0.107531
{
  const r = welchTTest([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]);
  check('welch t', r.statValue, -1.897367, 1e-6);
  check('welch p', r.pValue, 0.107531, 1e-6);
  check('welch df', Number(r.df), 5.88, 0.005);
}

// --- 等分散性のF検定: F=0.25, 両側p=0.208
{
  const r = fTestVariance([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]);
  check('f-test F', r.statValue, 0.25, 1e-9);
  check('f-test p', r.pValue, 0.208, 1e-6);
}

// --- ルビーン検定: scipy.levene(center='mean') → W=3.428571, p=0.06641
{
  const r = leveneTest([
    [1, 2, 3, 4, 5],
    [2, 4, 6, 8, 10],
    [1, 5, 9, 13, 17],
  ]);
  check('levene W', r.statValue, 3.428571, 1e-6);
  check('levene p', r.pValue, 0.06641, 1e-6);
}

// --- シャピロ・ウィルク: scipy.shapiro と照合
{
  const r = shapiroWilk([148, 154, 158, 160, 161, 162, 166, 170, 182, 195, 236]);
  check('shapiro n=11 W', r.statValue, 0.788815, 0.001);
  check('shapiro n=11 p', r.pValue, 0.006704, 0.001);
  const r2 = shapiroWilk([
    2.1, 3.4, 1.9, 2.8, 3.0, 2.2, 2.5, 3.1, 2.7, 2.9, 2.4, 2.6, 3.3, 2.0, 2.35,
  ]);
  check('shapiro n=15 W', r2.statValue, 0.970937, 0.001);
  check('shapiro n=15 p', r2.pValue, 0.871684, 0.005);
}

// --- 符号検定: 正8・負2 → 正確p = 0.109375
{
  const r = signTest(
    [2, 3, 4, 5, 6, 7, 8, 9, 1, 2],
    [1, 2, 3, 4, 5, 6, 7, 8, 3, 4],
  );
  check('sign S', r.statValue, 8, 1e-9);
  check('sign p', r.pValue, 0.109375, 1e-6);
}

// --- フリードマン検定: scipy.friedmanchisquare → χ²=0.5, p=0.778801
{
  const r = friedmanTest([
    [7, 6, 9, 8],
    [9, 5, 7, 5],
    [8, 7, 6, 6],
  ]);
  check('friedman chi2', r.statValue, 0.5, 1e-6);
  check('friedman p', r.pValue, 0.778801, 1e-6);
}

// --- 適合度検定: scipy.chisquare → χ²=0.8, p=0.849467
{
  const r = chiSquareGoodness([8, 12, 10, 20], [1, 1, 1, 2]);
  check('goodness chi2', r.statValue, 0.8, 1e-9);
  check('goodness p', r.pValue, 0.849467, 1e-6);
}

// --- マクネマー（正確二項検定、b+c=12≤25）: b=3, c=9 → 正確p=0.145996, 統計量min(b,c)=3, dfなし
{
  const r = mcnemarTest([
    [20, 3],
    [9, 18],
  ]);
  check('mcnemar exact: statValue = min(b,c)', r.statValue, 3, 1e-9);
  check('mcnemar exact: no df', r.df === undefined ? 1 : 0, 1, 0);
  check('mcnemar exact p', r.pValue, 0.14599609375, 1e-9);
}

// --- マクネマー（連続性補正付きχ²検定、b+c=30＞25）: b=10, c=20 → χ²(補正)=(|10-20|-1)²/30=81/30=2.7
{
  const r = mcnemarTest([
    [50, 10],
    [20, 40],
  ]);
  check('mcnemar chi2: statValue = χ²', r.statValue, 2.7, 1e-9);
  check('mcnemar chi2: df = 1', r.df === '1' ? 1 : 0, 1, 0);
  check('mcnemar chi2 p', r.pValue, 1 - jStat.chisquare.cdf(2.7, 1), 1e-9);
}

// --- コクランのQ: 手計算（scipyで検算済み）→ Q=5.2, p=0.074274
{
  const r = cochranQ([
    [1, 1, 1, 1, 1, 1],
    [1, 0, 1, 0, 0, 1],
    [0, 0, 1, 0, 1, 0],
  ]);
  check('cochran Q', r.statValue, 5.2, 1e-9);
  check('cochran p', r.pValue, 0.074274, 1e-6);
}

// --- ケンドールτb: scipy.kendalltau(method='asymptotic') → τ=0.276026, p=0.277289
{
  const r = kendallTau(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    [3, 1, 4, 1, 5, 9, 2, 6, 5, 3],
  );
  check('kendall tau', r.correlation!.r, 0.276026, 1e-6);
  check('kendall p', r.pValue, 0.277289, 1e-6);
}

// --- 反復測定ANOVA: k=2 のとき対応ありt検定と等価（F = t²）→ F=10.285714, p=0.032678
{
  const r = repeatedMeasuresAnova([
    [1, 2, 3, 4, 5],
    [2, 3, 5, 4, 7],
  ]);
  check('RM-ANOVA F (=t²)', r.statValue, 10.285714, 1e-6);
  check('RM-ANOVA p', r.pValue, 0.032678, 1e-6);
}

// --- 二元配置ANOVA: 2×2×2 手計算例 → F_A=64 (p=0.001324), F_B=16 (p=0.01613), F_AB=0
{
  const r = twoWayAnova(
    [
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
    ],
    2,
    2,
  );
  const rows = r.anovaRows!;
  check('two-way F_A', rows[0].f, 64, 1e-9);
  check('two-way p_A', rows[0].p, 0.001324, 1e-6);
  check('two-way F_B', rows[1].f, 16, 1e-9);
  check('two-way p_B', rows[1].p, 0.01613, 1e-6);
  check('two-way F_AB', rows[2].f, 0, 1e-9);
}

// ===== 効果量（手計算・定義式と照合） =====
{
  const r = tTestIndependent([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]);
  // d = (3-6)/√6.25 = -1.2
  check("effect: t-indep Cohen's d", r.effectSizes![0].value, -1.2, 1e-9);
}
{
  const r = tTestPaired([1, 2, 3, 4, 5], [2, 3, 5, 4, 7]);
  // dz = -1.2/√0.7 = -1.43427
  check('effect: paired dz', r.effectSizes![0].value, -1.2 / Math.sqrt(0.7), 1e-9);
}
{
  const r = tTestOneSample([4.8, 5.2, 5.6, 4.7, 5.1, 5.0, 4.9, 5.3], 5.0);
  // d = t/√n = 0.727607/√8
  check('effect: one-sample d', r.effectSizes![0].value, 0.727607 / Math.sqrt(8), 1e-6);
}
{
  const r = welchTTest([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]);
  // d_av = -3/√((2.5+10)/2) = -1.2
  check('effect: welch d', r.effectSizes![0].value, -1.2, 1e-9);
}
{
  const r = oneWayAnova([
    [1, 2, 3],
    [2, 3, 4],
    [4, 5, 6],
  ]);
  // η² = 14/20 = 0.7
  check('effect: anova η²', r.effectSizes![0].value, 0.7, 1e-9);
}
{
  const r = twoWayAnova(
    [
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
    ],
    2,
    2,
  );
  check('effect: two-way 偏η²A', r.effectSizes![0].value, 32 / 34, 1e-9);
  check('effect: two-way 偏η²B', r.effectSizes![1].value, 0.8, 1e-9);
  check('effect: two-way 偏η²AB', r.effectSizes![2].value, 0, 1e-9);
}
{
  const r = repeatedMeasuresAnova([
    [1, 2, 3, 4, 5],
    [2, 3, 5, 4, 7],
  ]);
  // 偏η² = 3.6/(3.6+1.4) = 0.72
  check('effect: RM 偏η²', r.effectSizes![0].value, 0.72, 1e-6);
}
{
  const r = mannWhitneyU([1, 2, 3, 4, 5], [6, 7, 8, 9, 10]);
  // r = z/√N。z = (|U − n1n2/2| − 0.5)/σ = (12.5 − 0.5)/√(5·5·11/12)
  check('effect: MWU r', r.effectSizes![0].value, 12 / Math.sqrt(275 / 12) / Math.sqrt(10), 1e-9);
}
{
  const r = wilcoxonSigned([2, 4, 6, 8, 10], [1, 2, 3, 4, 5]);
  // r = z/√n。z = (|W − n(n+1)/4| − 0.5)/σ = (7.5 − 0.5)/√(5·6·11/24)
  check('effect: wilcoxon r', r.effectSizes![0].value, 7 / Math.sqrt(13.75) / Math.sqrt(5), 1e-9);
}
{
  const r = kruskalWallis([
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
  ]);
  // η²H = (7.2-3+1)/(9-3)
  check('effect: KW η²H', r.effectSizes![0].value, 5.2 / 6, 1e-9);
}
{
  const r = chiSquareIndependence([
    [10, 20],
    [30, 40],
  ]);
  // V = √(0.793651/100)
  check("effect: chi2 Cramér's V", r.effectSizes![0].value, Math.sqrt(0.793651 / 100), 1e-6);
}
{
  const r = fisherExact([
    [1, 9],
    [11, 3],
  ]);
  // φ = (3-99)/√(10·14·12·12)
  check('effect: fisher φ', r.effectSizes![0].value, -96 / Math.sqrt(10 * 14 * 12 * 12), 1e-9);
}
{
  const r = chiSquareGoodness([8, 12, 10, 20], [1, 1, 1, 2]);
  // w = √(0.8/50)
  check("effect: goodness Cohen's w", r.effectSizes![0].value, Math.sqrt(0.8 / 50), 1e-9);
}
{
  const r = friedmanTest([
    [7, 6, 9, 8],
    [9, 5, 7, 5],
    [8, 7, 6, 6],
  ]);
  // W = 0.5/(4·2)
  check('effect: friedman W', r.effectSizes![0].value, 0.0625, 1e-9);
}
{
  const r = mcnemarTest([
    [20, 3],
    [9, 18],
  ]);
  check('effect: mcnemar OR', r.effectSizes![0].value, 1 / 3, 1e-9);
}
{
  const r = pearsonCorrelation([1, 2, 3, 4, 5], [2, 1, 4, 3, 7]);
  // r² = 0.824163²
  check('effect: pearson r²', r.effectSizes![0].value, 0.824163 ** 2, 1e-5);
}

// ===== APA形式レポート文の整形 =====
function checkStr(name: string, actual: string, expected: string) {
  const ok = actual === expected;
  total++;
  if (!ok) failed++;
  console.log(`${ok ? 'OK ' : 'NG '} ${name}: actual="${actual}" expected="${expected}"`);
}

{
  const r = tTestIndependent([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]);
  checkStr('apa: t-indep', formatApa(r), 't(8) = -1.90, p = .094');
}
{
  const r = oneWayAnova([
    [1, 2, 3],
    [2, 3, 4],
    [4, 5, 6],
  ]);
  checkStr('apa: anova', formatApa(r), 'F(2, 6) = 7.00, p = .027');
}
{
  const r = pearsonCorrelation([1, 2, 3, 4, 5], [2, 1, 4, 3, 7]);
  checkStr('apa: pearson', formatApa(r), 'r(3) = .82, p = .086');
}
{
  // スピアマン：df分岐（相関係数のうちdfを持つケース）
  const r = spearmanCorrelation([1, 2, 3, 4, 5], [2, 1, 4, 3, 7]);
  checkStr('apa: spearman', formatApa(r), 'rs(3) = .80, p = .104');
}
{
  // ケンドールのτ：dfを持たずNを併記するケース
  const r = kendallTau([1, 2, 3, 4, 5], [2, 1, 4, 3, 7]);
  checkStr('apa: kendall', formatApa(r), 'τb = .60, p = .142 (N = 5)');
}
{
  const r = chiSquareIndependence([
    [10, 20],
    [30, 40],
  ]);
  checkStr('apa: chi2', formatApa(r), 'χ²(1, N = 100) = 0.79, p = .373');
}
{
  const r = fisherExact([
    [1, 9],
    [11, 3],
  ]);
  checkStr('apa: fisher', formatApa(r), "Fisher's exact test, p = .003（両側）");
}
{
  const r = mannWhitneyU([1, 2, 3, 4, 5], [6, 7, 8, 9, 10]);
  checkStr('apa: mwu', formatApa(r), 'U = 0.00, p = .012');
}
{
  // マクネマー（正確二項検定の場合）：χ²・自由度を出さず「exact test」表記になることを固定する
  const r = mcnemarTest([
    [20, 3],
    [9, 18],
  ]);
  checkStr('apa: mcnemar exact', formatApa(r), "McNemar's exact test, p = .146");
}
{
  // マクネマー（連続性補正付きχ²検定の場合）
  const r = mcnemarTest([
    [50, 10],
    [20, 40],
  ]);
  checkStr('apa: mcnemar chi2', formatApa(r), 'χ²(1, N = 120) = 2.70, p = .100');
}
{
  const r = shapiroWilk([148, 154, 158, 160, 161, 162, 166, 170, 182, 195, 236]);
  checkStr('apa: shapiro', formatApa(r), 'W = .79, p = .007');
}
{
  const r = twoWayAnova(
    [
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
    ],
    2,
    2,
  );
  checkStr(
    'apa: two-way',
    formatApa(r),
    '要因A: F(1, 4) = 64.00, p = .001\n要因B: F(1, 4) = 16.00, p = .016\n交互作用 A×B: F(1, 4) = 0.00, p > .999',
  );
}

// ===== 英語ロケール（i18n）の検証 =====

// --- 完全一致・テンプレートパターンの翻訳辞書 ---
checkStr('i18n: exact match', translateStatsText('群A', 'en'), 'Group A');
checkStr('i18n: ja passthrough', translateStatsText('群A', 'ja'), '群A');
checkStr('i18n: unknown text passthrough', translateStatsText('未知の文字列xyz', 'en'), '未知の文字列xyz');
checkStr('i18n: template 群N', translateStatsText('群3', 'en'), 'Group 3');
checkStr('i18n: template 条件N', translateStatsText('条件2', 'en'), 'Condition 2');
checkStr('i18n: template 群Nの順位和', translateStatsText('群2の順位和', 'en'), 'Rank sum of Group 2');
checkStr('i18n: template 条件Nの順位和', translateStatsText('条件3の順位和', 'en'), 'Rank sum of Condition 3');
checkStr(
  'i18n: template カテゴリNの期待度数',
  translateStatsText('カテゴリ4の期待度数', 'en'),
  'Expected count for Category 4',
);
checkStr('i18n: template tukey pair', translateStatsText('群1 - 群2', 'en'), 'Group 1 - Group 2');
checkStr('i18n: 二元配置のセル名（英語表示では中黒を使わない）', translateStatsText('A1・B2', 'en'), 'A1·B2');
checkStr(
  'i18n: template goodness warning',
  translateStatsText('期待度数が5未満のカテゴリが2個あります。χ²近似の精度が下がります。', 'en'),
  '2 categories have an expected count below 5. The χ² approximation will be less accurate.',
);

// --- 全23検定に英語オーバーレイが存在し、formula（LaTeX）は不変であること ---
{
  let allCovered = true;
  for (const def of tests) {
    const en = getLocalizedTest(def, 'en');
    if (en.name === def.name || en.explanation.formula !== def.explanation.formula) {
      allCovered = false;
      console.log(`NG  i18n: ${def.id} に英語版の不備があります`);
    }
  }
  check('i18n: 全23検定の英語オーバーレイ', allCovered ? 1 : 0, 1, 0);
}

// --- ガイドツリー：英語版の質問・選択肢が日本語版と過不足なく対応していること ---
// （getLocalizedNode は足りない選択肢を日本語で補うため、その戻り値ではなく英語辞書そのものを数える）
{
  const problems: string[] = [];
  for (const id of Object.keys(GUIDE_NODES)) {
    const ja = GUIDE_NODES[id];
    const en = GUIDE_NODES_EN[id];
    if (ja.id !== id) problems.push(`${id}: idがキーと一致しません`);
    if (!en) {
      problems.push(`${id}: 英語版がありません`);
      continue;
    }
    if (en.options.length !== ja.options.length) {
      problems.push(`${id}: 選択肢の数が違います（日本語${ja.options.length}／英語${en.options.length}）`);
    }
    if (en.question === ja.question) problems.push(`${id}: 質問文が翻訳されていません`);
    const localized = getLocalizedNode(id, 'en');
    localized.options.forEach((opt, i) => {
      if (opt.label === ja.options[i].label) problems.push(`${id}: 選択肢${i + 1}が翻訳されていません`);
      if (opt.next !== ja.options[i].next) problems.push(`${id}: 選択肢${i + 1}の遷移先が違います`);
    });
  }
  for (const id of Object.keys(GUIDE_NODES_EN)) {
    if (!GUIDE_NODES[id]) problems.push(`${id}: 英語版にしかない質問です`);
  }
  problems.forEach((p) => console.log(`NG  ガイド: ${p}`));
  check('i18n: ガイドツリー英語版の整合性', problems.length === 0 ? 1 : 0, 1, 0);
}

// --- ガイドツリー：遷移先がすべて実在し、全23検定に到達でき、行き止まり・到達不能な質問がないこと ---
{
  const problems: string[] = [];
  const reachedTests = new Set<string>();
  const reachedNodes = new Set<string>();
  const stack = [GUIDE_START];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (reachedNodes.has(id)) continue;
    reachedNodes.add(id);
    const node = GUIDE_NODES[id];
    if (!node) {
      problems.push(`存在しない質問 ${id} への遷移があります`);
      continue;
    }
    if (node.options.length < 2) problems.push(`${id}: 選択肢が2つ未満です`);
    for (const opt of node.options) {
      const testId = parseResult(opt.next);
      if (testId) {
        if (!getTestById(testId)) problems.push(`${id}: 存在しない検定 ${testId} を指しています`);
        reachedTests.add(testId);
      } else {
        stack.push(opt.next);
      }
    }
  }
  for (const id of Object.keys(GUIDE_NODES)) {
    if (!reachedNodes.has(id)) problems.push(`${id}: どの経路からも到達できない質問です`);
  }
  for (const def of tests) {
    if (!reachedTests.has(def.id)) problems.push(`${def.id}: ガイドから到達できません`);
  }
  problems.forEach((p) => console.log(`NG  ガイド: ${p}`));
  check('ガイドツリー: 全23検定に到達でき、遷移先がすべて実在する', problems.length === 0 ? 1 : 0, 1, 0);
  check('検定の総数', tests.length, 23, 0);
}

// --- APA形式（英語ロケール） ---
{
  const r = tTestIndependent([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]);
  checkStr('apa(en): t-indep（記号は言語非依存）', formatApa(r, 'en'), 't(8) = -1.90, p = .094');
}
{
  const r = fisherExact([
    [1, 9],
    [11, 3],
  ]);
  checkStr('apa(en): fisher', formatApa(r, 'en'), "Fisher's exact test, p = .003 (two-sided)");
}
{
  const r = twoWayAnova(
    [
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
    ],
    2,
    2,
  );
  checkStr(
    'apa(en): two-way',
    formatApa(r, 'en'),
    'Factor A: F(1, 4) = 64.00, p = .001\nFactor B: F(1, 4) = 16.00, p = .016\nInteraction A×B: F(1, 4) = 0.00, p > .999',
  );
}
{
  const r = signTest(
    [2, 3, 4, 5, 6, 7, 8, 9, 1, 2],
    [1, 2, 3, 4, 5, 6, 7, 8, 3, 4],
  );
  checkStr('apa(en): sign-test', formatApa(r, 'en'), 'Sign test: positive = 8, valid pairs = 10, p = .109');
}

// ===== 過去に見つかった不具合の再発防止（2026年12月の全体点検で修正したもの） =====

// --- 小数データの差：0.1刻みの値どうしの引き算で誤差が出ないこと（1.3−1.0 が 0.3 と等しくなる）
check('exactDiff(1.3, 1.0) === 0.3', exactDiff(1.3, 1.0) === 0.3 ? 1 : 0, 1, 0);
check('exactDiff(0.3, 0.1) === 0.2', exactDiff(0.3, 0.1) === 0.2 ? 1 : 0, 1, 0);
check('exactDiff(5, 7.25) === -2.25', exactDiff(5, 7.25) === -2.25 ? 1 : 0, 1, 0);
check('exactDiff(1e-7, 3e-7)', exactDiff(1e-7, 3e-7), -2e-7, 1e-20);

// --- ウィルコクソン：小数データでも、10倍して整数にしたデータと同じ結果になること
// （以前は 1.3−1.0 と 2.3−2.0 が別の値として扱われ、同順位が崩れてp値がずれていた）
{
  const dec = wilcoxonSigned([1.3, 2.3, 5.0, 7.5, 9.1], [1.0, 2.0, 5.3, 7.0, 9.0]);
  const int = wilcoxonSigned([13, 23, 50, 75, 91], [10, 20, 53, 70, 90]);
  check('wilcoxon 小数データ W', dec.statValue, int.statValue, 0);
  check('wilcoxon 小数データ p', dec.pValue, int.pValue, 1e-12);
  // SciPy wilcoxon(method='asymptotic', correction=True) → W=3, p=0.271818
  check('wilcoxon 同順位あり W', int.statValue, 3, 0);
  check('wilcoxon 同順位あり p', int.pValue, 0.271818, 1e-6);
}

// --- 符号検定：差が0.1+0.2のような小数でも、差0のペアが正しく除外されること
{
  // 差は 0, +0.3, +0.4, −0.4 → 正2・負1・有効3（SciPy binomtest(2, 3) → p=1）
  const r = signTest([0.3, 1.5, 2.5, 3.5], [0.3, 1.2, 2.1, 3.9]);
  check('sign 小数データ: 正の数', r.statValue, 2, 0);
  check('sign 小数データ: 有効ペア数（差0を除外）', Number(r.extraStats![2].value), 3, 0);
  check('sign 小数データ: p', r.pValue, 1, 1e-12);
}

// --- 値がすべて同じ小数データ：巨大な統計量ではなくエラーになること
// （以前は 0.1+0.1+0.1 の丸め誤差で分散がごく小さい正の値になり、t値が10の16乗などと表示されていた）
{
  const expectError = (name: string, fn: () => unknown) => {
    let threw = false;
    try {
      fn();
    } catch {
      threw = true;
    }
    check(`定数データはエラー: ${name}`, threw ? 1 : 0, 1, 0);
  };
  expectError('1標本t', () => tTestOneSample([0.1, 0.1, 0.1], 0));
  expectError('対応ありt（差が一定）', () => tTestPaired([1.1, 2.2, 3.3, 4.4], [1.0, 2.1, 3.2, 4.3]));
  expectError('対応なしt', () => tTestIndependent([0.1, 0.1, 0.1], [0.3, 0.3, 0.3]));
  expectError('ウェルチ', () => welchTTest([0.1, 0.1, 0.1], [0.3, 0.3, 0.3]));
  expectError('分散分析', () => oneWayAnova([[0.1, 0.1, 0.1], [0.3, 0.3, 0.3], [0.7, 0.7, 0.7]]));
  expectError('F検定', () => fTestVariance([0.1, 0.1, 0.1], [0.3, 0.4, 0.7]));
  expectError('ルビーン', () => leveneTest([[0.1, 0.1, 0.1], [0.3, 0.3, 0.3]]));
  expectError('ピアソン（Xが一定）', () => pearsonCorrelation([0.1, 0.1, 0.1], [1, 2, 3]));
  expectError('反復測定（誤差0）', () =>
    repeatedMeasuresAnova([[1.1, 2.1, 3.1], [1.3, 2.3, 3.3], [1.6, 2.6, 3.6]]),
  );
}

// --- 反復測定分散分析：データの単位（桁）を変えてもF値が変わらないこと
// （以前は誤差の判定が絶対値だったため、0.000001倍のデータは「誤差0」として計算できなかった）
{
  const base = [
    [12.1, 10.4, 13.9, 11.2, 12.8],
    [13.0, 11.9, 14.1, 12.5, 14.2],
    [14.2, 12.1, 15.8, 13.1, 15.0],
  ];
  const f1 = repeatedMeasuresAnova(base).statValue;
  for (const scale of [1e-3, 1e-6, 1e3]) {
    const f = repeatedMeasuresAnova(base.map((c) => c.map((v) => v * scale))).statValue;
    check(`RM-ANOVA 単位を${scale}倍してもFが同じ`, f / f1, 1, 1e-6);
  }
}

// --- マクネマー（χ²）：b = c のとき χ²=0・p=1 になること（以前は (0−1)²/(b+c) > 0 になっていた）
{
  const r = mcnemarTest([
    [10, 13],
    [13, 10],
  ]);
  check('mcnemar b=c: χ²=0', r.statValue, 0, 0);
  check('mcnemar b=c: p=1', r.pValue, 1, 1e-12);
}

// --- クラメールのV：3×3以上の表で効果の目安が小さく出すぎないこと
// （目安 0.1/0.3/0.5 は w = √(χ²/N) に対するもの。V=0.236 でも w=0.334 なら「中程度」）
{
  const r = chiSquareIndependence([
    [20, 10, 10],
    [10, 20, 10],
    [10, 10, 20],
  ]);
  check("Cramér's V 3×3", r.effectSizes![0].value, Math.sqrt(r.statValue / 120 / 2), 1e-12);
  checkStr("Cramér's V 3×3 の目安（wで判定）", r.effectSizes![0].interpretation ?? '', '中程度の効果');
}

// --- 入力値の読み取り：全角・マイナス記号の種類を吸収し、数値でない書式は受け付けないこと
check("parseCell('−1.5')（数学のマイナス記号）", parseCell('−1.5') ?? NaN, -1.5, 0);
check("parseCell('－１．５')（全角）", parseCell('－１．５') ?? NaN, -1.5, 0);
check("parseCell('＋2')", parseCell('＋2') ?? NaN, 2, 0);
check("parseCell('.5')", parseCell('.5') ?? NaN, 0.5, 0);
check("parseCell('1e3')", parseCell('1e3') ?? NaN, 1000, 0);
check("parseCell('0x10') は数値として扱わない", parseCell('0x10') === null ? 1 : 0, 1, 0);
check("parseCell('1,5') は数値として扱わない", parseCell('1,5') === null ? 1 : 0, 1, 0);
check("parseCell('') は数値として扱わない", parseCell('') === null ? 1 : 0, 1, 0);

// --- 画面からの計算経路（computeResult）でも同じ結果になること
{
  const def = getTestById('t-test-independent')!;
  const r = computeResult(def, { kind: 'groups', sizes: [5, 5] }, [
    ['1', '2', '3', '4', '5'],
    ['2', '4', '6', '8', '10'],
  ]);
  check('computeResult 経由の t-indep p', r.pValue, 0.09435, 1e-6);
}

// --- ルビーン検定：各群2個では計算できないため、入力の下限が3個になっていること
check('levene の最小サンプル数', getTestById('levene-test')!.input!.minN, 3, 0);

// getTestByIdが未使用警告にならないよう、存在確認に利用
check('i18n: getTestById smoke test', getTestById('t-test-independent') ? 1 : 0, 1, 0);
check('i18n: parseResult smoke test', parseResult('RESULT:x') === 'x' ? 1 : 0, 1, 0);

// ===== 全23検定：method/statLabel/approxNote/extraStats/warningsが実際に英訳されることの検証 =====
// statsLabels.tsのtranslateStatsTextは、辞書・テンプレートのどちらにも一致しない文字列は
// 「無警告で原文（日本語）のまま」返す設計になっている。そのため、stats/*.tsの文言を変更した際に
// statsLabels.tsへの追記を忘れると、英語画面に日本語が混在するバグが検算なしに埋め込まれてしまう
// （実際に、マクネマー検定のstatLabel/approxNote修正時にこの見落としが発生し、本チェックの追加時に発覚した）。
// 日本語を含む文字列が1つでも「翻訳後も変化しない（＝辞書・テンプレートに一致しなかった）」場合はNGとする。
{
  const containsJapanese = (s: string) => /[぀-ヿ㐀-鿿]/.test(s);
  const untranslated: string[] = [];
  function checkTranslated(label: string, text: string | undefined) {
    if (!text || !containsJapanese(text)) return;
    const translated = translateStatsText(text, 'en');
    if (translated === text) untranslated.push(`${label}: "${text}"`);
  }
  function auditResult(testId: string, r: ReturnType<typeof tTestIndependent>) {
    checkTranslated(`${testId} method`, r.method);
    checkTranslated(`${testId} statLabel`, r.statLabel);
    checkTranslated(`${testId} approxNote`, r.approxNote);
    r.extraStats?.forEach((e) => checkTranslated(`${testId} extraStats label`, e.label));
    r.effectSizes?.forEach((e) => checkTranslated(`${testId} effectSize label`, e.label));
    r.warnings?.forEach((w) => checkTranslated(`${testId} warning`, w));
  }

  auditResult('t-test-independent', tTestIndependent([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]));
  auditResult('t-test-paired', tTestPaired([1, 2, 3, 4, 5], [2, 3, 5, 4, 7]));
  auditResult('t-test-one-sample', tTestOneSample([1, 2, 3, 4, 5], 2));
  auditResult('welch-t-test', welchTTest([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]));
  auditResult('one-way-anova', oneWayAnova([[1, 2, 3], [2, 3, 4], [4, 5, 6]]));
  auditResult(
    'two-way-anova',
    twoWayAnova(
      [
        [1, 2],
        [3, 4],
        [5, 6],
        [7, 8],
      ],
      2,
      2,
    ),
  );
  auditResult('repeated-measures-anova', repeatedMeasuresAnova([[1, 2, 3], [2, 3, 4], [3, 5, 6]]));
  auditResult('f-test-variance', fTestVariance([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]));
  auditResult('levene-test', leveneTest([[1, 2, 3, 4], [2, 4, 6, 8], [1, 3, 5, 7]]));
  auditResult('shapiro-wilk', shapiroWilk([2, 4, 5, 7, 8, 9, 11, 13, 14, 20]));
  auditResult('pearson-correlation', pearsonCorrelation([1, 2, 3, 4, 5], [2, 1, 4, 3, 7]));
  auditResult('spearman-correlation', spearmanCorrelation([1, 2, 3, 4, 5], [2, 1, 4, 3, 7]));
  auditResult('kendall-tau', kendallTau([1, 2, 3, 4, 5], [2, 1, 4, 3, 7]));
  auditResult('mann-whitney-u', mannWhitneyU([1, 2, 3, 4, 5], [6, 7, 8, 9, 10]));
  auditResult('wilcoxon-signed-rank', wilcoxonSigned([2, 4, 6, 8, 10], [1, 2, 3, 4, 5]));
  auditResult('kruskal-wallis', kruskalWallis([[1, 2, 3], [4, 5, 6], [7, 8, 9]]));
  auditResult('friedman-test', friedmanTest([[1, 2, 3], [2, 3, 1], [3, 1, 2]]));
  auditResult(
    'sign-test',
    signTest([2, 3, 4, 5, 6, 7, 8, 9, 1, 2], [1, 2, 3, 4, 5, 6, 7, 8, 3, 4]),
  );
  auditResult(
    'chi-square-independence',
    chiSquareIndependence([
      [10, 20],
      [30, 40],
    ]),
  );
  auditResult('chi-square-goodness', chiSquareGoodness([18, 22, 20, 40], [1, 1, 1, 1]));
  auditResult(
    'fisher-exact',
    fisherExact([
      [1, 9],
      [11, 3],
    ]),
  );
  auditResult(
    'mcnemar-test (exact)',
    mcnemarTest([
      [20, 3],
      [9, 18],
    ]),
  );
  auditResult(
    'mcnemar-test (chi2)',
    mcnemarTest([
      [50, 10],
      [20, 40],
    ]),
  );
  auditResult(
    'cochran-q',
    cochranQ([
      [1, 1, 1, 1, 1, 1],
      [1, 0, 1, 0, 0, 1],
      [0, 0, 1, 0, 1, 0],
    ]),
  );

  if (untranslated.length > 0) {
    console.log('NG  i18n: 以下の文字列が英語画面でも日本語のまま表示されます（statsLabels.tsへの追記漏れ）:');
    untranslated.forEach((u) => console.log(`     - ${u}`));
  }
  check('i18n: 全検定結果のmethod/statLabel/approxNote/extraStats/warningsが英訳される', untranslated.length === 0 ? 1 : 0, 1, 0);
}

console.log(
  failed === 0
    ? `\n全${total}項目がすべて一致しました。`
    : `\n全${total}項目中、${failed}件の不一致があります。`,
);
process.exit(failed === 0 ? 0 : 1);
