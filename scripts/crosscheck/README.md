# 他の統計ソフトとの大量照合（クロスチェック）

`npm run verify`（`scripts/verify.ts`）は、決まった少数のデータで計算結果を確認します。
こちらはそれを補うもので、**乱数で作った約9,000件のデータ**を本アプリの計算関数に通し、
同じデータを Python の統計ライブラリ（SciPy・statsmodels）で計算した結果と1件ずつ比べます。
小数のデータ、同じ値が多いデータ、桁の大きい・小さいデータ、極端に少ないデータなどを
意図的に混ぜてあり、決まった例だけでは見つからない不具合を探すのが目的です。

## 実行方法

Python 3 と、次のライブラリが必要です。

```bash
pip install scipy statsmodels pandas numpy
```

リポジトリのルートで次を実行します。

```bash
npm run crosscheck
```

これは次の2つを順に実行します。

```bash
npx tsx scripts/crosscheck/gen.ts .crosscheck/cases.json       # 本アプリで計算
python3 scripts/crosscheck/check.py .crosscheck/cases.json .crosscheck/issues.json   # 照合
```

検定ごとに「件数・一致・不一致・本アプリがエラーにした件数」の表が表示されます。
不一致（`bad` 列、`MISMATCH`）が1件でもあれば終了コード1で終わります。
詳細は `.crosscheck/issues.json` に書き出されます（このフォルダはGitの管理対象外です）。

## 照合の内容

| 検定 | 比べる相手 |
| --- | --- |
| t検定（対応なし・ウェルチ・対応あり・1標本） | `scipy.stats.ttest_ind` / `ttest_rel` / `ttest_1samp` |
| 等分散性のF検定 | F分布（`scipy.stats.f`）から定義どおりに計算 |
| ルビーン検定 | `scipy.stats.levene(center='mean')` |
| 一元配置分散分析・Tukey法 | `scipy.stats.f_oneway` / `tukey_hsd` |
| 二元配置分散分析 | `statsmodels` の `ols` + `anova_lm` |
| 反復測定分散分析 | `statsmodels` の `AnovaRM` |
| 相関（ピアソン・スピアマン・ケンドール） | `scipy.stats.pearsonr` / `spearmanr` / `kendalltau(method='asymptotic')` |
| シャピロ・ウィルク検定 | `scipy.stats.shapiro` |
| マン・ホイットニーU検定 | `scipy.stats.mannwhitneyu(method='asymptotic', use_continuity=True)` |
| ウィルコクソン符号順位検定 | `scipy.stats.wilcoxon(method='asymptotic', correction=True)` |
| クラスカル・ウォリス検定・フリードマン検定 | `scipy.stats.kruskal` / `friedmanchisquare` |
| 符号検定 | `scipy.stats.binomtest` |
| コクランのQ検定 | `statsmodels` の `cochrans_q` |
| マクネマー検定 | b+c ≤ 25 は `statsmodels` の正確法、それ以外は定義式（Rの `mcnemar.test` と同じ） |
| カイ二乗検定（独立性・適合度） | `scipy.stats.chi2_contingency(correction=False)` / `chisquare` |
| フィッシャーの正確確率検定 | `scipy.stats.fisher_exact` |

## 注意

- 「本アプリはエラーにしたが参照側は値を返した」件数は不具合ではありません。
  値がすべて同じデータなど、検定として意味を持たないデータを本アプリは意図的にエラーにしています
  （参照側は `inf` や `p = 1` を返します）。
- 乱数のシードは固定なので、何度実行しても同じデータになります。
- CI（GitHub Actions）では実行していません。計算部分（`src/stats/`）を変更したときに手元で実行してください。
- 最後に全件一致を確認した環境：SciPy 1.18.1、statsmodels 0.15.0（2026年12月）。
