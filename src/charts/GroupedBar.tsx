import { forwardRef, useId } from 'react';
import { CHART_COLORS, CHART_GRID, CHART_TEXT_MAIN, CHART_TEXT_SUB, colorFor } from './palette';
import {
  applyRangeOverride,
  autoCountRange,
  computeTicks,
  estimateTextWidth,
  formatTick,
  resolveTickStep,
  yAxisLeftMargin,
} from './ticks';

interface Series {
  label: string;
  values: number[];
}

interface GroupedBarProps {
  /** x軸のカテゴリラベル */
  categories: string[];
  /** 系列（凡例に表示。1系列のときは凡例を省略） */
  series: Series[];
  yAxisLabel?: string;
  title?: string;
  /** y軸の最小値・最大値（未指定なら自動計算、最小値は通常0） */
  yMin?: number;
  yMax?: number;
  /** y軸目盛りの刻み幅（未指定なら自動で「きりのよい」整数の間隔にする） */
  yTickStep?: number;
  /** 読み上げソフト向けのグラフの説明（未指定ならタイトルを使う） */
  ariaLabel?: string;
}

const WIDTH = 560;
const HEIGHT = 320;
const TITLE_H = 28;
const MARGIN = { top: 20, right: 20, bottom: 32, left: 56 };
const LEGEND_ROW_H = 18;

/**
 * 系列の塗り方。グレー4色を使い切ったら、同じ4色の斜線 → 格子の模様で塗り分ける
 * （分割表は最大10列あるため、色だけでは5系列目以降が区別できなくなる）。
 */
function fillStyle(index: number): 'solid' | 'hatch' | 'cross' {
  const cycle = Math.floor(index / CHART_COLORS.length) % 3;
  return cycle === 0 ? 'solid' : cycle === 1 ? 'hatch' : 'cross';
}

/** カテゴリ×系列の棒グラフ（分割表・適合度検定の度数表示に使用） */
const GroupedBar = forwardRef<SVGSVGElement, GroupedBarProps>(function GroupedBar(
  { categories, series, yAxisLabel, title, yMin: yMinOverride, yMax: yMaxOverride, yTickStep, ariaLabel },
  ref,
) {
  const uid = useId();
  const allValues = series.flatMap((s) => s.values);
  if (allValues.length === 0) return null;

  const { min: yMin, max: yMax } = applyRangeOverride(autoCountRange(allValues), yMinOverride, yMaxOverride);
  // 度数は整数しかとらないので、自動の目盛りは整数刻みにする
  const tickStep = resolveTickStep(yMin, yMax, yTickStep, true);
  const tickValues = computeTicks(yMin, yMax, tickStep);
  const tickLabels = tickValues.map((v) => formatTick(v, tickStep));

  const marginLeft = yAxisLeftMargin(tickLabels, !!yAxisLabel, MARGIN.left);
  const plotW = WIDTH - marginLeft - MARGIN.right;
  const plotH = HEIGHT - MARGIN.top - MARGIN.bottom - 24;
  const yScale = (v: number) => plotH - ((v - yMin) / (yMax - yMin)) * plotH;
  const groupWidth = plotW / categories.length;
  const barGap = series.length > 6 ? 1 : 4;
  const barWidth = Math.max(
    1,
    Math.min(48, (groupWidth - barGap * (series.length + 1)) / series.length),
  );

  // カテゴリが多くて横軸のラベルどうしが重なる場合は斜めに表示する
  const longestCategory = Math.max(0, ...categories.map((c) => estimateTextWidth(c, 11)));
  const rotateLabels = longestCategory + 6 > groupWidth;
  const categoryAreaH = rotateLabels ? Math.ceil(longestCategory * 0.72) + 14 : 24;

  // 凡例は横に並べ、グラフの幅を超えたら次の行に折り返す
  const showLegend = series.length > 1;
  const legendItems: { x: number; row: number }[] = [];
  let legendRows = 0;
  if (showLegend) {
    let x = 0;
    let row = 0;
    for (const s of series) {
      const w = 18 + estimateTextWidth(s.label, 11) + 16;
      if (x > 0 && x + w > plotW) {
        x = 0;
        row++;
      }
      legendItems.push({ x, row });
      x += w;
    }
    legendRows = row + 1;
  }

  const titleOffset = title ? TITLE_H : 0;
  const legendTop = plotH + categoryAreaH + 8;
  const svgHeight =
    titleOffset + MARGIN.top + legendTop + legendRows * LEGEND_ROW_H + (showLegend ? 8 : 0);

  const patternId = (si: number) => `${uid}-fill-${si}`;
  const fillFor = (si: number) => (fillStyle(si) === 'solid' ? colorFor(si) : `url(#${patternId(si)})`);

  return (
    <div className="overflow-x-auto">
      <svg
        ref={ref}
        viewBox={`0 0 ${WIDTH} ${svgHeight}`}
        role="img"
        aria-label={ariaLabel ?? title}
        className="mx-auto min-w-[420px]"
      >
        <defs>
          {/* 表示範囲を手動で狭めたとき、範囲外の棒がタイトルや軸ラベルに重ならないよう切り取る */}
          <clipPath id={`${uid}-clip`}>
            <rect x={0} y={0} width={plotW} height={plotH} />
          </clipPath>
          {series.map((_, si) => {
            const style = fillStyle(si);
            if (style === 'solid') return null;
            return (
              <pattern
                key={si}
                id={patternId(si)}
                width={6}
                height={6}
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width={6} height={6} fill="#FFFFFF" />
                <line x1={0} y1={0} x2={0} y2={6} stroke={colorFor(si)} strokeWidth={3.5} />
                {style === 'cross' && (
                  <line x1={0} y1={0} x2={6} y2={0} stroke={colorFor(si)} strokeWidth={3.5} />
                )}
              </pattern>
            );
          })}
        </defs>
        {title && (
          <text x={WIDTH / 2} y={20} textAnchor="middle" fontSize={14} fontWeight="bold" fill={CHART_TEXT_MAIN}>
            {title}
          </text>
        )}
        <g transform={`translate(${marginLeft},${MARGIN.top + titleOffset})`}>
          {tickValues.map((v, ti) => (
            <g key={v}>
              <line x1={0} x2={plotW} y1={yScale(v)} y2={yScale(v)} stroke={CHART_GRID} strokeWidth={1} />
              <text x={-8} y={yScale(v)} textAnchor="end" dominantBaseline="middle" fontSize={11} fill={CHART_TEXT_SUB}>
                {tickLabels[ti]}
              </text>
            </g>
          ))}

          {categories.map((cat, ci) => {
            const groupX = groupWidth * ci;
            const totalBarsWidth = barWidth * series.length + barGap * (series.length - 1);
            const startX = groupX + (groupWidth - totalBarsWidth) / 2;
            const labelX = groupX + groupWidth / 2;
            return (
              <g key={ci}>
                <g clipPath={`url(#${uid}-clip)`}>
                  {series.map((s, si) => {
                    const v = s.values[ci] ?? 0;
                    const x = startX + si * (barWidth + barGap);
                    const top = Math.min(yScale(v), plotH);
                    const h = Math.max(0, plotH - top);
                    return (
                      <rect
                        key={si}
                        x={x}
                        y={top}
                        width={barWidth}
                        height={h}
                        fill={fillFor(si)}
                        stroke={CHART_TEXT_MAIN}
                        strokeWidth={1}
                        rx={barWidth >= 8 ? 3 : 0}
                      >
                        <title>{`${cat} / ${s.label}: ${v}`}</title>
                      </rect>
                    );
                  })}
                </g>
                {rotateLabels ? (
                  <text
                    x={labelX}
                    y={plotH + 14}
                    textAnchor="end"
                    fontSize={11}
                    fill={CHART_TEXT_MAIN}
                    transform={`rotate(-45 ${labelX} ${plotH + 14})`}
                  >
                    {cat}
                  </text>
                ) : (
                  <text x={labelX} y={plotH + 18} textAnchor="middle" fontSize={11} fill={CHART_TEXT_MAIN}>
                    {cat}
                  </text>
                )}
              </g>
            );
          })}

          <line x1={0} x2={0} y1={0} y2={plotH} stroke={CHART_GRID} strokeWidth={1} />
          <line x1={0} x2={plotW} y1={plotH} y2={plotH} stroke={CHART_GRID} strokeWidth={1} />

          {yAxisLabel && (
            <text
              x={-plotH / 2}
              y={-(marginLeft - 16)}
              textAnchor="middle"
              fontSize={12}
              fontWeight="bold"
              fill={CHART_TEXT_MAIN}
              transform="rotate(-90)"
            >
              {yAxisLabel}
            </text>
          )}

          {showLegend && (
            <g transform={`translate(0, ${legendTop})`}>
              {series.map((s, si) => (
                <g
                  key={si}
                  transform={`translate(${legendItems[si].x}, ${legendItems[si].row * LEGEND_ROW_H})`}
                >
                  <rect
                    width={12}
                    height={12}
                    fill={fillFor(si)}
                    stroke={CHART_TEXT_MAIN}
                    strokeWidth={1}
                    rx={2}
                  />
                  <text x={18} y={10} fontSize={11} fill={CHART_TEXT_MAIN}>
                    {s.label}
                  </text>
                </g>
              ))}
            </g>
          )}
        </g>
      </svg>
    </div>
  );
});

export default GroupedBar;
