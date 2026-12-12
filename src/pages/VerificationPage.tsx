import { Link } from 'react-router-dom';
import { useLocale } from '../i18n/LocaleContext';

const GITHUB = 'https://github.com/romatt721/kentei-app';

const CONTENT = {
  ja: {
    title: '計算結果の検証について',
    subtitle:
      '本サイトの統計計算がどのように検証されているか、そして計算コード自体をどこで確認できるかをまとめています。',
    sections: [
      {
        heading: '1. ソースコードはすべて公開されています',
        body: 'すべての検定の計算ロジックは、GitHub上のリポジトリで誰でも閲覧できます。統計に詳しい方は、実際に使われている数式やアルゴリズムをコードレベルで確認いただけます。',
        link: { label: 'GitHubでソースコードを見る', url: GITHUB },
      },
      {
        heading: '2. 既知の値との自動照合（検算）',
        body: '全23種類の検定について、あらかじめ答えの分かっているデータを計算させ、結果が期待値と一致するかを確かめる検算スクリプトを用意しています。期待値には、統計解析ソフトR（4.3.3）とPythonの統計ライブラリSciPy（1.18.1）の両方で同じ値になることを確認した値、定義式からの手計算、数表の値を使っています。',
        detail:
          '現在、150項目以上の検算（統計量・p値・効果量・APA形式のレポート文・過去に見つかった不具合の再発防止・日本語／英語表示の整合性）がすべて一致しています。',
        link: {
          label: '検算スクリプト（scripts/verify.ts）を見る',
          url: `${GITHUB}/blob/main/scripts/verify.ts`,
        },
      },
      {
        heading: '3. 約9,000件のデータによる大量照合',
        body: '決まった例だけでは見つからない不具合を探すため、乱数で作った約9,000件のデータ（小数のデータ、同じ値が多いデータ、桁の大きい・小さいデータ、極端に件数の少ないデータを含む）を全検定に計算させ、SciPy・statsmodelsで計算した結果と1件ずつ照合するスクリプトも公開しています。2026年12月時点で、統計量・p値ともに全件が一致しています。',
        link: {
          label: '大量照合スクリプト（scripts/crosscheck）を見る',
          url: `${GITHUB}/tree/main/scripts/crosscheck`,
        },
      },
      {
        heading: '4. 継続的な検算（CI）',
        body: 'コードに変更を加えるたびに、GitHub Actions上で自動的に検算スクリプトが実行されます。検算がすべて通過していることは、リポジトリのバッジで確認できます。将来コードを修正した際に、意図せず計算結果がずれてしまう事故を防ぐ仕組みです。',
      },
      {
        heading: '5. 各検定の解説ページに実装方法を明記',
        body: 'すべての検定の解説ページ（検定一覧から各検定を選ぶと表示されます）に、「連続性補正の有無」「同順位（タイ）の扱い」「正確法か近似法か」といった、結果に影響しうる実装上の選択を明記しています。近似アルゴリズムを使っている検定（シャピロ・ウィルク検定など）には、根拠となる論文名も記載しています。',
      },
      {
        heading: '6. お手元でも検証いただけます（サンプルデータ）',
        body: '以下のデータを実際にサイトへ入力すると、下記の結果が表示されるはずです。Rの標準的な関数で計算した値と一致することを確認済みです。ご自身の統計ソフトと突き合わせてご確認いただけます。',
        examples: [
          {
            title: '対応なし2標本t検定',
            input: '群A = 1, 2, 3, 4, 5 ／ 群B = 2, 4, 6, 8, 10',
            expected: 't(8) = -1.8974, p = 0.0943（Rの t.test(A, B, var.equal = TRUE) と一致）',
          },
          {
            title: 'ウェルチのt検定（上と同じデータ）',
            input: '群A = 1, 2, 3, 4, 5 ／ 群B = 2, 4, 6, 8, 10',
            expected: 't(5.88) = -1.8974, p = 0.1075（Rの t.test(A, B) と一致。Rの既定はウェルチの方法です）',
          },
          {
            title: 'カイ二乗独立性検定',
            input: '分割表 = [[10, 20], [30, 40]]',
            expected: 'χ²(1) = 0.7937, p = 0.3730（Rの chisq.test(x, correct = FALSE) と一致）',
          },
        ],
      },
      {
        heading: '7. 既知の制限事項・他のソフトと結果が異なる場合',
        body: '以下は、本サイトの実装上の選択や制限です。他の統計ソフトと結果が合わないときは、まずこれらの設定の違いをご確認ください。',
        list: [
          '反復測定分散分析は球面性を仮定しており、Greenhouse-Geisser等の補正は行っていません。',
          '二元配置分散分析は、すべてのセルのデータ数が等しい（釣り合い型の）対応のないデータにのみ対応しています。',
          'カイ二乗独立性検定・適合度検定はイェーツの連続性補正を行いません（Rの chisq.test(correct = FALSE) に相当。Rの既定では2×2表に補正がかかります）。',
          'マン・ホイットニーU検定・ウィルコクソン符号順位検定・ケンドールの順位相関は、データ数によらず正規近似（同順位補正あり。前の2つは連続性補正もあり）でp値を計算します。スピアマンの順位相関はt分布による近似です。データ数がおおむね10未満の小標本では近似の精度が下がり、正確法を既定とするソフト（Rなど）とp値が異なります。',
          'クラスカル・ウォリス検定・フリードマン検定・コクランのQ検定はχ²分布による近似でp値を計算しており、小標本では近似の精度が下がります。',
          'ウィルコクソン符号順位検定の統計量は、正の順位和と負の順位和の小さい方を表示します（Rは正の順位和Vを表示しますが、p値は同じです）。また、0.1刻みなどの小数データでは、本サイトは差を10進数として正確に求めてから順位をつけます。Rの wilcox.test は既定では2進数の丸め誤差により同順位を見落とすことがあり、その場合は digits.rank = 7 を指定すると本サイトと一致します。',
          'マクネマー検定は、変化したペア数（b+c）が25以下のときは二項分布による正確法、それより多いときは連続性補正つきのχ²近似を使います。',
          'ルビーン検定は群の平均を中心とする方法です。中央値を中心とする方法（ブラウン＝フォーサイス検定。Rの car::leveneTest やSciPyの既定）とは結果が異なります。',
          'シャピロ・ウィルク検定はサンプルサイズ3〜500件に対応しています（Royston (1995) の近似アルゴリズム）。',
          'フィッシャーの正確確率検定は2×2の分割表にのみ対応しています。',
          '一元配置分散分析の多重比較はTukey-Kramer法のみです。p値は数値積分による近似ですが、SciPyの tukey_hsd と約8,400組を比べた差は0.000001未満でした。ノンパラメトリック検定の多重比較は未実装です。',
          '入力できるデータ数には上限があります（1群あたり500件、群・条件は10まで、分割表は10×10まで、二元配置は各要因5水準・各セル100件まで）。',
          'すべての計算はJavaScriptの倍精度浮動小数点数（IEEE 754）で行われており、極端に大きい値・小さい値では丸め誤差が生じる場合があります。',
        ],
      },
      {
        heading: '8. 計算に関する修正履歴',
        body: '計算結果に影響する修正は、ここに記録します。',
        list: [
          '2026年12月：小数を含むデータで、ウィルコクソン符号順位検定の同順位が正しく判定されず、p値がずれることがある不具合を修正しました（対応ありt検定・符号検定の「差が0」の判定も同じ方法に統一）。',
          '2026年12月：すべての値が同じ小数データ（例：0.1, 0.1, 0.1）で、エラーにならず極端に大きな統計量が表示されることがある不具合を修正しました（t検定・分散分析・等分散性のF検定・ルビーン検定・ピアソンの相関）。',
          '2026年12月：マクネマー検定（χ²近似）で b = c のときに χ² が0にならない不具合、反復測定分散分析で値の桁が非常に小さいデータを計算できない不具合を修正しました。',
          '2026年12月：3×3以上の分割表で、クラメールのVの「効果の大きさの目安」が小さく表示されすぎる点を修正しました（Vの値そのものは変わりません）。',
        ],
      },
      {
        heading: '9. それでも確認いただきたいこと',
        body: '本サイトは学習・参考目的のツールであり、正確性を保証するものではありません。研究発表や論文投稿、医療・実務上の重要な意思決定には、必ず専門家の確認や、R・SPSSなどの専用統計ソフトウェアによる並行検証を行ってください。',
      },
    ],
  },
  en: {
    title: 'How Calculation Accuracy Is Verified',
    subtitle:
      'This page explains how the statistical calculations on this site are verified, and where you can inspect the calculation source code itself.',
    sections: [
      {
        heading: '1. The source code is fully open',
        body: 'The calculation logic for every test is publicly available on GitHub. If you have a statistics background, you can inspect the exact formulas and algorithms used, at the code level.',
        link: { label: 'View the source code on GitHub', url: GITHUB },
      },
      {
        heading: '2. Automated cross-checking against known values',
        body: 'For all 23 tests, we maintain a verification script that runs data with known answers through the app and confirms that the results match the expected values. The expected values are ones confirmed to be identical in both the R statistical software (4.3.3) and the Python library SciPy (1.18.1), values calculated by hand from the defining formulas, and values from published tables.',
        detail:
          'Currently, more than 150 checks pass — covering test statistics, p-values, effect sizes, APA-style report strings, regression checks for previously fixed bugs, and consistency of the Japanese/English text.',
        link: {
          label: 'View the verification script (scripts/verify.ts)',
          url: `${GITHUB}/blob/main/scripts/verify.ts`,
        },
      },
      {
        heading: '3. Large-scale comparison on about 9,000 datasets',
        body: 'To find problems that a fixed set of examples cannot reveal, we also publish a script that runs about 9,000 randomly generated datasets (including decimal data, data with many ties, very large and very small values, and very small samples) through every test and compares each result with SciPy and statsmodels. As of December 2026, every test statistic and p-value matches.',
        link: {
          label: 'View the large-scale comparison scripts (scripts/crosscheck)',
          url: `${GITHUB}/tree/main/scripts/crosscheck`,
        },
      },
      {
        heading: '4. Continuous verification (CI)',
        body: 'Every code change automatically triggers the verification script via GitHub Actions. Whether all checks currently pass is visible via the badge on the repository, which helps prevent silent regressions when the code is modified in the future.',
      },
      {
        heading: '5. Implementation choices are documented for every test',
        body: 'Every test\'s explanation page (open any test from the test list) documents the implementation choices that can affect the result — whether a continuity correction is applied, how tied ranks are handled, and whether an exact or approximate method is used. For tests that rely on an approximation algorithm (such as the Shapiro-Wilk test), the underlying paper is cited as well.',
      },
      {
        heading: '6. Verify it yourself with sample data',
        body: 'Enter the data below into the site and you should see the results shown below. These have been confirmed to match values computed with standard R functions, so you can cross-check them against your own statistical software.',
        examples: [
          {
            title: 'Independent Samples t-Test',
            input: 'Group A = 1, 2, 3, 4, 5 / Group B = 2, 4, 6, 8, 10',
            expected: 't(8) = -1.8974, p = 0.0943 (matches R\'s t.test(A, B, var.equal = TRUE))',
          },
          {
            title: 'Welch\'s t-Test (same data)',
            input: 'Group A = 1, 2, 3, 4, 5 / Group B = 2, 4, 6, 8, 10',
            expected: 't(5.88) = -1.8974, p = 0.1075 (matches R\'s t.test(A, B); Welch\'s method is R\'s default)',
          },
          {
            title: 'Chi-Square Test of Independence',
            input: 'Contingency table = [[10, 20], [30, 40]]',
            expected: 'χ²(1) = 0.7937, p = 0.3730 (matches R\'s chisq.test(x, correct = FALSE))',
          },
        ],
      },
      {
        heading: '7. Known limitations, and why results may differ from other software',
        body: 'The points below are implementation choices and limitations of this site. If a result does not match another statistics package, check these settings first.',
        list: [
          'The repeated-measures ANOVA assumes sphericity and does not apply corrections such as Greenhouse-Geisser.',
          'The two-way ANOVA supports only balanced, between-subjects data in which every cell has the same number of observations.',
          'The chi-square test of independence and goodness-of-fit test do not apply the Yates continuity correction (equivalent to R\'s chisq.test(correct = FALSE); R applies the correction to 2×2 tables by default).',
          'The Mann-Whitney U test, Wilcoxon signed-rank test, and Kendall\'s tau compute p-values via a normal approximation regardless of sample size (with a tie correction; the first two also use a continuity correction). Spearman\'s rank correlation uses a t-distribution approximation. With small samples (roughly under 10), the approximation is less accurate and the p-value will differ from software that uses exact methods by default (such as R).',
          'The Kruskal-Wallis test, Friedman test, and Cochran\'s Q test compute p-values via a χ² approximation, which is less accurate for small samples.',
          'For the Wilcoxon signed-rank test, the reported statistic is the smaller of the positive and negative rank sums (R reports the positive rank sum V; the p-value is the same). Also, for decimal data such as values in steps of 0.1, this site computes the differences exactly in decimal before ranking them. R\'s wilcox.test can miss ties by default because of binary rounding error; specifying digits.rank = 7 makes it agree with this site.',
          'McNemar\'s test uses an exact binomial method when the number of changed pairs (b+c) is 25 or fewer, and a continuity-corrected χ² approximation otherwise.',
          'Levene\'s test is centered on the group mean. Results differ from the median-centered version (the Brown-Forsythe test, which is the default in R\'s car::leveneTest and in SciPy).',
          'The Shapiro-Wilk test supports sample sizes from 3 to 500 (using the approximation algorithm of Royston (1995)).',
          'Fisher\'s exact test only supports 2×2 contingency tables.',
          'Multiple comparisons for one-way ANOVA are limited to the Tukey-Kramer method. Its p-values are approximated by numerical integration; across about 8,400 comparisons, they differed from SciPy\'s tukey_hsd by less than 0.000001. Multiple comparisons for nonparametric tests are not implemented.',
          'There are limits on the amount of data that can be entered (500 values per group, up to 10 groups or conditions, contingency tables up to 10×10, and for two-way ANOVA up to 5 levels per factor and 100 values per cell).',
          'All calculations use JavaScript double-precision floating-point numbers (IEEE 754); extremely large or small values may be subject to rounding error.',
        ],
      },
      {
        heading: '8. History of fixes that affect results',
        body: 'Fixes that change calculation results are recorded here.',
        list: [
          'December 2026: Fixed a bug where, for data containing decimals, tied ranks in the Wilcoxon signed-rank test were not always detected, which could shift the p-value (the "zero difference" check in the paired t-test and sign test now uses the same method).',
          'December 2026: Fixed a bug where decimal data in which every value is identical (e.g., 0.1, 0.1, 0.1) could produce an extremely large test statistic instead of an error (t-tests, ANOVA, the F-test for equality of variance, Levene\'s test, and Pearson\'s correlation).',
          'December 2026: Fixed McNemar\'s test (χ² approximation) not returning χ² = 0 when b = c, and the repeated-measures ANOVA failing on data with very small magnitudes.',
          'December 2026: For contingency tables of 3×3 or larger, corrected the "size of effect" guideline shown for Cramér\'s V, which was too small (the value of V itself is unchanged).',
        ],
      },
      {
        heading: '9. What you should still do',
        body: 'This site is provided for learning and reference purposes, and accuracy is not guaranteed. For research publications, academic papers, or important medical or professional decisions, please always verify results with a qualified expert and dedicated statistical software such as R or SPSS.',
      },
    ],
  },
};

/** 計算結果の検証についてのページ */
export default function VerificationPage() {
  const { locale, t } = useLocale();
  const content = CONTENT[locale];

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-2 text-2xl font-bold text-textMain">{content.title}</h1>
      <p className="mb-6 text-sm text-textSub">{content.subtitle}</p>

      <div className="flex flex-col gap-4">
        {content.sections.map((section) => (
          <div key={section.heading} className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <h2 className="mb-2 font-bold text-textMain">{section.heading}</h2>
            <p className="text-sm leading-relaxed text-textSub">{section.body}</p>
            {'detail' in section && section.detail && (
              <p className="mt-2 text-sm font-bold leading-relaxed text-textMain">{section.detail}</p>
            )}
            {'link' in section && section.link && (
              <a
                href={section.link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block text-sm font-bold text-primary hover:underline"
              >
                {section.link.label} ↗
              </a>
            )}
            {'list' in section && section.list && (
              <ul className="mt-2 list-disc pl-5 text-sm leading-relaxed text-textSub">
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {'examples' in section && section.examples && (
              <div className="mt-3 flex flex-col gap-3">
                {section.examples.map((ex) => (
                  <div key={ex.title} className="rounded-lg bg-surface p-4 text-sm text-textMain">
                    <p className="font-bold">{ex.title}</p>
                    <p className="mt-1 text-textSub">{ex.input}</p>
                    <p className="mt-1 font-bold text-primary">{ex.expected}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <p className="mt-6 text-sm">
        <Link to="/faq" className="font-bold text-primary hover:underline">
          {t('footer.faq')} →
        </Link>
      </p>
    </div>
  );
}
