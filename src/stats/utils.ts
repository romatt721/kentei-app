import { mean, median, sampleStandardDeviation } from 'simple-statistics';
import type { GroupSummary } from '../types';

/** 平均順位を割り当てる（同順位は平均順位）。返り値は元の並び順に対応する順位配列 */
export function rankWithTies(values: number[]): number[] {
  const indexed = values.map((v, i) => ({ v, i }));
  indexed.sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length);
  let pos = 0;
  while (pos < indexed.length) {
    let end = pos;
    while (end + 1 < indexed.length && indexed[end + 1].v === indexed[pos].v) {
      end++;
    }
    const avgRank = (pos + end) / 2 + 1; // 順位は1始まり
    for (let k = pos; k <= end; k++) {
      ranks[indexed[k].i] = avgRank;
    }
    pos = end + 1;
  }
  return ranks;
}

/** 同順位補正項 Σ(t³ - t) を計算する（tは各同順位グループのサイズ） */
export function tieCorrectionSum(values: number[]): number {
  const counts = new Map<number, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  let sum = 0;
  for (const t of counts.values()) {
    if (t > 1) sum += t ** 3 - t;
  }
  return sum;
}

/** 群ごとのサマリー統計を計算する */
export function summarize(groups: number[][], labels: string[]): GroupSummary[] {
  return groups.map((g, i) => ({
    label: labels[i] ?? `群${i + 1}`,
    n: g.length,
    mean: mean(g),
    median: median(g),
    sd: g.length >= 2 ? sampleStandardDeviation(g) : null,
  }));
}

/**
 * 配列の値がすべて同一かどうか。
 *
 * 「ばらつきが0」の判定を、平均との差の二乗和が 0 かどうかで行ってはいけない。
 * 0.1 のような小数は2進数で正確に表せないため、[0.1, 0.1, 0.1] の平均が
 * 0.10000000000000002 になり、二乗和が 1e-34 程度の「0ではない値」になる。
 * その結果、本来エラーにすべきデータで t = 1e16・p = 0 のような無意味な結果が出てしまう。
 * 入力値そのものを比較すれば、同じ文字列から変換された数値は必ず一致する。
 */
export function isConstant(values: number[]): boolean {
  return values.every((v) => v === values[0]);
}

/** 偏差平方和 Σ(x − x̄)²。値がすべて同一のときは丸め誤差を残さず厳密に 0 を返す */
export function sumSquaredDeviations(values: number[]): number {
  if (values.length === 0 || isConstant(values)) return 0;
  const m = mean(values);
  return values.reduce((s, v) => s + (v - m) ** 2, 0);
}

/** 標本分散（不偏分散）。値がすべて同一のときは厳密に 0 を返す */
export function sampleVariance(values: number[]): number {
  return sumSquaredDeviations(values) / (values.length - 1);
}

/** 数値の小数点以下の桁数（例: 1.25 → 2、3 → 0、1.5e-7 → 8） */
function decimalPlaces(v: number): number {
  const s = String(Math.abs(v));
  const [mantissa, exponent] = s.split('e');
  const fraction = mantissa.split('.')[1]?.length ?? 0;
  return Math.max(0, fraction - (exponent ? Number(exponent) : 0));
}

/**
 * 対応のある2値の差 a − b を、入力の小数桁数に丸めて返す。
 *
 * 浮動小数点数では 1.3 − 1.0 = 0.30000000000000004、2.3 − 2.0 = 0.2999999999999998 と
 * なり、本来等しい差が別の値になる。差の大きさに順位をつける検定（ウィルコクソン符号順位検定）
 * では、これが同順位の見落としとなって統計量そのものを変えてしまう。
 * 入力が小数第d位までなら真の差も小数第d位までに収まるので、そこで丸めれば誤差が消える。
 */
export function exactDiff(a: number, b: number): number {
  const d = Math.max(decimalPlaces(a), decimalPlaces(b));
  const diff = a - b;
  // toFixed は100桁まで。それを超える極端に小さい値は丸めずそのまま返す
  if (!Number.isFinite(diff) || d > 100) return diff;
  return Number(diff.toFixed(d));
}

/** 計算続行不能なデータのときに投げるエラー */
export class StatError extends Error {}
