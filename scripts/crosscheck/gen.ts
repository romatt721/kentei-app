/**
 * 照合用データの生成スクリプト。
 * 乱数（シード固定）で作った約9,000件のデータに対して本アプリの計算関数を実行し、
 * 入力と結果をJSONファイルに書き出す。check.py がこれを SciPy / statsmodels の結果と照合する。
 * 実行方法は scripts/crosscheck/README.md を参照。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { tTestIndependent } from '../../src/stats/tTestIndependent';
import { tTestPaired } from '../../src/stats/tTestPaired';
import { tTestOneSample } from '../../src/stats/tTestOneSample';
import { welchTTest } from '../../src/stats/welchTTest';
import { fTestVariance } from '../../src/stats/fTestVariance';
import { leveneTest } from '../../src/stats/leveneTest';
import { oneWayAnova } from '../../src/stats/oneWayAnova';
import { twoWayAnova } from '../../src/stats/twoWayAnova';
import { repeatedMeasuresAnova } from '../../src/stats/repeatedMeasuresAnova';
import { pearsonCorrelation } from '../../src/stats/pearsonCorrelation';
import { spearmanCorrelation } from '../../src/stats/spearmanCorrelation';
import { kendallTau } from '../../src/stats/kendallTau';
import { shapiroWilk } from '../../src/stats/shapiroWilk';
import { mannWhitneyU } from '../../src/stats/mannWhitneyU';
import { wilcoxonSigned } from '../../src/stats/wilcoxonSigned';
import { kruskalWallis } from '../../src/stats/kruskalWallis';
import { signTest } from '../../src/stats/signTest';
import { friedmanTest } from '../../src/stats/friedmanTest';
import { cochranQ } from '../../src/stats/cochranQ';
import { mcnemarTest } from '../../src/stats/mcnemarTest';
import { chiSquareIndependence } from '../../src/stats/chiSquareIndependence';
import { chiSquareGoodness } from '../../src/stats/chiSquareGoodness';
import { fisherExact } from '../../src/stats/fisherExact';

// seeded RNG (mulberry32)
let seed = 20261211;
function rnd(): number {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function norm(): number {
  let u = 0; while (u === 0) u = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd());
}
function ri(lo: number, hi: number): number { return lo + Math.floor(rnd() * (hi - lo + 1)); }

type Style = 'cont' | 'dec1' | 'int' | 'big' | 'tiny' | 'skew';
const STYLES: Style[] = ['cont', 'dec1', 'int', 'big', 'tiny', 'skew'];
function sample(n: number, mu: number, sd: number, style: Style): number[] {
  return Array.from({ length: n }, () => {
    const v = mu + sd * norm();
    switch (style) {
      case 'cont': return v;
      case 'dec1': return Math.round(v * 10) / 10;
      case 'int': return Math.round(v);
      case 'big': return 1e6 + Math.round(v * 100) / 100;
      case 'tiny': return v * 1e-6;
      case 'skew': return Math.round(Math.exp(v / 4) * 100) / 100;
    }
  });
}

const out: unknown[] = [];
function run(test: string, input: unknown, fn: () => any) {
  try {
    const r = fn();
    delete r.summaries; delete r.rawData;
    out.push({ test, input, result: r });
  } catch (e) {
    out.push({ test, input, error: (e as Error).message, errType: (e as Error).constructor.name });
  }
}
const NS = [2, 3, 4, 5, 8, 12, 20, 40, 100, 500];
const SHIFTS = [0, 0.3, 1, 3, 10];

for (let rep = 0; rep < 400; rep++) {
  const style = STYLES[rep % STYLES.length];
  const n1 = NS[ri(0, NS.length - 1)];
  const n2 = NS[ri(0, NS.length - 1)];
  const shift = SHIFTS[ri(0, SHIFTS.length - 1)];
  const sd2 = [1, 1, 2, 5][ri(0, 3)];
  const a = sample(n1, 10, 2, style);
  const b = sample(n2, 10 + shift, 2 * sd2, style);
  const bp = sample(n1, 10 + shift, 2, style); // paired with a
  run('t-indep', { a, b }, () => tTestIndependent(a, b));
  run('welch', { a, b }, () => welchTTest(a, b));
  run('f-var', { a, b }, () => fTestVariance(a, b));
  run('mwu', { a, b }, () => mannWhitneyU(a, b));
  run('t-paired', { a, b: bp }, () => tTestPaired(a, bp));
  run('wilcoxon', { a, b: bp }, () => wilcoxonSigned(a, bp));
  run('sign', { a, b: bp }, () => signTest(a, bp));
  const mu0 = 10 + [0, 0.5, 2][ri(0, 2)];
  run('t-one', { a, mu0 }, () => tTestOneSample(a, mu0));
  if (n1 >= 3) {
    run('shapiro', { a }, () => shapiroWilk(a));
    const y = a.map((v, i) => (style === 'int' ? Math.round(v * [0, 0.5, 1][rep % 3] + bp[i]) : v * [0, 0.5, 1, -1][rep % 4] + (bp[i] - 10)));
    run('pearson', { a, b: y }, () => pearsonCorrelation(a, y));
    run('spearman', { a, b: y }, () => spearmanCorrelation(a, y));
    run('kendall', { a, b: y }, () => kendallTau(a, y));
  }
  // multi groups
  const k = ri(3, 10);
  const groups = Array.from({ length: k }, (_, i) => sample(NS[ri(0, 8)], 10 + (i % 3) * shift * 0.5, 2 * (i === 0 ? sd2 : 1), style));
  run('anova', { groups }, () => oneWayAnova(groups));
  run('kw', { groups }, () => kruskalWallis(groups));
  const lg = groups.slice(0, ri(2, k));
  run('levene', { groups: lg }, () => leveneTest(lg));
  // conditions
  const kc = ri(3, 8); const nc = NS[ri(0, 7)];
  const subj = sample(nc, 0, 3, 'cont');
  const conds = Array.from({ length: kc }, (_, j) => sample(nc, 10 + j * shift * 0.2, 2, style).map((v, i) => (style === 'int' ? Math.round(v + subj[i]) : style === 'dec1' ? Math.round((v + subj[i]) * 10) / 10 : v + (style === 'tiny' ? subj[i] * 1e-6 : subj[i]))));
  run('rm', { conds }, () => repeatedMeasuresAnova(conds));
  run('friedman', { conds }, () => friedmanTest(conds));
  const pBase = rnd();
  const bin = Array.from({ length: kc }, (_, j) => Array.from({ length: nc }, () => (rnd() < Math.min(0.95, pBase + j * 0.05 * shift) ? 1 : 0)));
  run('cochran', { conds: bin }, () => cochranQ(bin));
  // two-way
  const ta = ri(2, 5), tb = ri(2, 5), tn = [2, 3, 5, 10, 30][ri(0, 4)];
  const cells = Array.from({ length: ta * tb }, (_, idx) => sample(tn, 10 + Math.floor(idx / tb) * shift * 0.3 + (idx % tb) * 0.2 + (idx % 2) * shift * 0.1, 2, style));
  run('two-way', { cells, a: ta, b: tb }, () => twoWayAnova(cells, ta, tb));
  // tables
  const R = ri(2, 6), C = ri(2, 6); const scale = [3, 10, 50, 500, 5000][ri(0, 4)];
  const table = Array.from({ length: R }, (_, i) => Array.from({ length: C }, (_, j) => Math.floor(rnd() * scale * (1 + (i === j ? shift * 0.3 : 0)))));
  run('chi2', { table }, () => chiSquareIndependence(table));
  const t22 = [[ri(0, scale), ri(0, scale)], [ri(0, scale), ri(0, Math.max(1, Math.floor(scale * (1 + shift))))]];
  run('fisher', { table: t22 }, () => fisherExact(t22));
  run('mcnemar', { table: t22 }, () => mcnemarTest(t22));
  const kk = ri(2, 10);
  const obs = Array.from({ length: kk }, () => ri(0, scale));
  const ratios = Array.from({ length: kk }, () => (rep % 2 ? ri(1, 5) : Math.round((0.05 + rnd()) * 100) / 100));
  run('gof', { obs, ratios }, () => chiSquareGoodness(obs, ratios));
}
const outFile = process.argv[2];
if (!outFile) {
  console.error('出力先のファイル名を指定してください（例: npx tsx scripts/crosscheck/gen.ts .crosscheck/cases.json）');
  process.exit(1);
}
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(out));
console.log('cases', out.length);
