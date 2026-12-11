/**
 * グラフの軸（表示範囲・目盛り・ラベル幅）に関する共通の計算。
 * 4種類のグラフ（箱ひげ図・スロープグラフ・散布図・棒グラフ）と DataChart から使う。
 */

/** 目盛りが多すぎて描画が破綻しないための上限（刻み幅が細かすぎる場合は自動計算にフォールバックする） */
const MAX_TICKS = 60;

/**
 * 数値の小数桁数を返す（例: 0.25 → 2, 1 → 0, 5e-7 → 7）。
 * 刻み幅から目盛りラベルの表示桁数を決めるために使う。
 */
export function decimalPlaces(step: number): number {
  if (!Number.isFinite(step)) return 0;
  const [mantissa, exponent] = String(Math.abs(step)).split('e');
  const fraction = mantissa.split('.')[1]?.length ?? 0;
  return Math.min(20, Math.max(0, fraction - (exponent ? Number(exponent) : 0)));
}

/**
 * 表示範囲の幅から「きりのよい」刻み幅（1・2・5 × 10のn乗）を選ぶ。目盛りは4〜8本程度になる。
 * integerOnly を指定すると1未満の刻みにはしない（度数など整数しかとらない軸用）。
 */
export function niceStep(range: number, integerOnly = false): number {
  if (!Number.isFinite(range) || range <= 0) return 1;
  const rough = range / 5;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const f = rough / pow;
  const nice = f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10;
  const step = nice * pow;
  return integerOnly ? Math.max(1, Math.round(step)) : step;
}

/**
 * 実際に使う刻み幅を決める。
 * - ユーザー指定があり、目盛りが2〜MAX_TICKS本に収まるならそれを使う
 * - それ以外（未指定・細かすぎる・粗すぎる）は自動で「きりのよい」刻み幅にする
 */
export function resolveTickStep(
  min: number,
  max: number,
  userStep?: number,
  integerOnly = false,
): number {
  if (userStep && userStep > 0) {
    const count = Math.floor(max / userStep + 1e-9) - Math.ceil(min / userStep - 1e-9) + 1;
    if (count >= 2 && count <= MAX_TICKS) return userStep;
  }
  return niceStep(max - min, integerOnly);
}

/** 目盛り位置を計算する。0を基準にstepの倍数の位置に打つ（例: step=0.5なら …,-0.5,0,0.5,1,…） */
export function computeTicks(min: number, max: number, step: number): number[] {
  if (!(step > 0) || !Number.isFinite(min) || !Number.isFinite(max) || !(min < max)) return [];
  const firstIndex = Math.ceil(min / step - 1e-9);
  const lastIndex = Math.floor(max / step + 1e-9);
  if (lastIndex - firstIndex + 1 > MAX_TICKS * 2) return [min, max];
  const ticks: number[] = [];
  for (let i = firstIndex; i <= lastIndex; i++) ticks.push(i * step);
  return ticks;
}

/** 目盛りの表示用文字列を整形する（刻み幅の小数桁数に合わせる） */
export function formatTick(v: number, step: number): string {
  const s = v.toFixed(decimalPlaces(step));
  // 「-0.0」のような負のゼロ表記を避ける
  return Number(s) === 0 ? s.replace('-', '') : s;
}

/** データの範囲に上下10%の余白を付けた自動表示範囲（すべて同じ値のときは±1） */
export function autoValueRange(values: number[]): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (lo > hi) return [0, 1];
  const pad = (hi - lo) * 0.1 || 1;
  return [lo - pad, hi + pad];
}

/** 度数などの棒グラフ用の自動表示範囲（0から最大値の少し上まで） */
export function autoCountRange(values: number[]): [number, number] {
  let hi = 0;
  for (const v of values) if (Number.isFinite(v) && v > hi) hi = v;
  return [0, hi * 1.15 || 1];
}

/**
 * ユーザーが指定した最小値・最大値を自動範囲に重ねる。
 * 片方だけの指定でも、結果が「最小値 ≧ 最大値」になる場合は不正な指定として自動範囲に戻す
 * （軸が上下反転したり、ゼロ除算で描画が壊れたりするのを防ぐ）。
 */
export function applyRangeOverride(
  auto: readonly [number, number],
  minOverride?: number,
  maxOverride?: number,
): { min: number; max: number; invalid: boolean } {
  const min = minOverride ?? auto[0];
  const max = maxOverride ?? auto[1];
  if (!(min < max)) {
    return {
      min: auto[0],
      max: auto[1],
      invalid: minOverride !== undefined || maxOverride !== undefined,
    };
  }
  return { min, max, invalid: false };
}

/** 文字列の描画幅（px）の概算。全角文字は fontSize、半角文字はその約0.6倍として見積もる */
export function estimateTextWidth(text: string, fontSize: number): number {
  let width = 0;
  for (const ch of text) {
    width += (ch.codePointAt(0) ?? 0) > 0xff ? fontSize : fontSize * 0.6;
  }
  return width;
}

/**
 * y軸の左余白を決める。目盛りラベルが長い（桁数の多い値・小数桁の多い値）ときは余白を広げ、
 * 目盛りラベルと軸ラベルが重ならないようにする。
 */
export function yAxisLeftMargin(tickLabels: string[], hasAxisLabel: boolean, base: number): number {
  const longest = Math.max(0, ...tickLabels.map((s) => estimateTextWidth(s, 11)));
  const needed = longest + 14 + (hasAxisLabel ? 26 : 0);
  return Math.min(160, Math.max(base, Math.ceil(needed)));
}
