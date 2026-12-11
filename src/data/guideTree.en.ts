import type { Locale } from '../i18n/LocaleContext';
import { GUIDE_NODES } from './guideTree';
import type { GuideNode } from './guideTree';

/**
 * 英語版オーバーレイ。optionsは元のGUIDE_NODESと同じ順序の配列（位置で対応させる）。
 * next（遷移先）は翻訳不要なので元のGUIDE_NODESから引き継ぐ。
 * 日本語版と選択肢の数・並びがずれていないかは scripts/verify.ts で検査している。
 */
export const GUIDE_NODES_EN: Record<string, { question: string; options: string[] }> = {
  root: {
    question: 'What would you like to investigate?',
    options: [
      'Compare a measure of center (mean/median) across multiple groups',
      'Compare the mean of a single group to a reference value (data close to normal)',
      'Examine the association/correlation between two variables',
      'Analyze categorical data (counts/proportions)',
      'Check whether the data follow a normal distribution',
      'Check whether the variance (spread) is equal across multiple groups',
    ],
  },
  compareGoal: {
    question: 'How many factors (grouping variables) do you want to examine?',
    options: [
      '1 (e.g., drug vs. no drug)',
      '2 (e.g., drug vs. no drug × sex; different subjects in each combination, the same number per combination, data close to normal)',
    ],
  },
  factorCountOne: {
    question: 'How many groups (conditions) are you comparing?',
    options: ['2', '3 or more'],
  },
  twoGroupPaired: {
    question: 'Is the data paired — for example, the same subjects measured twice?',
    options: [
      'Paired (the same subjects measured under 2 conditions)',
      'Not paired (2 separate groups of subjects)',
    ],
  },
  pairedDataType: {
    question: 'What kind of data is it, and how are the paired differences (Condition A − Condition B) distributed?',
    options: [
      'Numeric data, and the paired differences are close to normal',
      'Numeric data, but the paired differences are not normal (or include outliers); the sizes of the differences can still be compared',
      'Only the direction (increased or decreased) is known, or only the direction matters',
      'Binary data such as success/failure',
    ],
  },
  indepDataType: {
    question: 'Is the data in both groups close to normally distributed, with equal variance?',
    options: [
      'Yes (close to normal, and variances are equal)',
      'Close to normal, but the variances are not known to be equal',
      'Normality is doubtful, or the data are ordinal',
    ],
  },
  multiGroupPaired: {
    question: 'Are the same subjects measured repeatedly (paired/within-subjects)?',
    options: [
      'Yes (the same subjects were measured under every condition)',
      'No (separate, independent groups)',
    ],
  },
  repeatedDataType: {
    question: 'What kind of data is it?',
    options: [
      'Numeric data, close to normally distributed',
      'Ordinal, or normality is doubtful',
      'Binary data such as success/failure',
    ],
  },
  indepMultiDataType: {
    question: 'Is the data in each group close to normally distributed, with equal variance?',
    options: ['Yes', 'No (ordinal, or normality is doubtful)'],
  },
  varianceGoal: {
    question: 'How many groups are you comparing, and how is the data distributed?',
    options: [
      '2 groups, both close to normally distributed',
      '3 or more groups, or normality is uncertain',
    ],
  },
  corrGoal: {
    question: 'Are both variables numeric (interval/ratio scale) with an expected linear relationship?',
    options: [
      'Yes, and both are close to normally distributed',
      'No (ordinal, non-normal, or there are outliers)',
    ],
  },
  corrNonParam: {
    question: 'Does the data contain many tied values? (e.g., the association between two 5-point ratings)',
    options: ['Yes (many ties)', 'No (few ties)'],
  },
  categoricalGoal: {
    question: 'What form does the data take?',
    options: [
      'A 2×2 category table between two independent groups',
      'A larger contingency table (e.g. 3×3) for independent groups',
      'A paired 2×2 category change, such as the same subjects "before vs. after"',
      'Compare proportions of binary data (e.g., success/failure) measured on the same subjects under 3 or more conditions',
      'Whether observed counts match a theoretical ratio',
    ],
  },
  fisherOrChi2: {
    question: 'Is any cell likely to have an expected count below 5 (e.g., due to a small sample)?',
    options: [
      'Yes (small expected counts / small sample)',
      'No (the sample is large enough)',
    ],
  },
};

/** ロケールに応じて質問ノードを返す。英語版が未定義の場合は日本語版にフォールバックする */
export function getLocalizedNode(nodeId: string, locale: Locale): GuideNode {
  const base = GUIDE_NODES[nodeId];
  if (locale !== 'en') return base;
  const tr = GUIDE_NODES_EN[nodeId];
  if (!tr) return base;
  return {
    id: base.id,
    question: tr.question,
    options: base.options.map((opt, i) => ({
      label: tr.options[i] ?? opt.label,
      next: opt.next,
    })),
  };
}
