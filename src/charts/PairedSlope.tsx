import { forwardRef, useId } from 'react';
import { CHART_GRID, CHART_TEXT_MAIN, CHART_TEXT_SUB } from './palette';
import {
  applyRangeOverride,
  autoValueRange,
  computeTicks,
  formatTick,
  resolveTickStep,
  yAxisLeftMargin,
} from './ticks';

interface PairedSlopeProps {
  a: number[];
  b: number[];
  labelA: string;
  labelB: string;
  title?: string;
  yAxisLabel?: string;
  yMin?: number;
  yMax?: number;
  /** y軸目盛りの刻み幅（未指定なら自動で「きりのよい」間隔にする） */
  yTickStep?: number;
  /** 読み上げソフト向けのグラフの説明（未指定ならタイトルを使う） */
  ariaLabel?: string;
}

const WIDTH = 480;
const HEIGHT = 340;
const TITLE_H = 28;
const MARGIN = { top: 20, right: 24, bottom: 40, left: 64 };
const LINE_COLOR = '#334155';
const POINT_COLOR = '#1E293B';

/** 対応のある2条件のデータを、対象ごとに線で結んだスロープグラフ */
const PairedSlope = forwardRef<SVGSVGElement, PairedSlopeProps>(function PairedSlope(
  { a, b, labelA, labelB, title, yAxisLabel, yMin: yMinOverride, yMax: yMaxOverride, yTickStep, ariaLabel },
  ref,
) {
  const clipId = useId();
  const all = [...a, ...b];
  if (all.length === 0) return null;

  const { min: vMin, max: vMax } = applyRangeOverride(autoValueRange(all), yMinOverride, yMaxOverride);
  const tickStep = resolveTickStep(vMin, vMax, yTickStep);
  const yTicks = computeTicks(vMin, vMax, tickStep);
  const tickLabels = yTicks.map((v) => formatTick(v, tickStep));

  const marginLeft = yAxisLeftMargin(tickLabels, !!yAxisLabel, MARGIN.left);
  const plotW = WIDTH - marginLeft - MARGIN.right;
  const plotH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const yScale = (v: number) => plotH - ((v - vMin) / (vMax - vMin)) * plotH;
  const xA = 0;
  const xB = plotW;
  const titleOffset = title ? TITLE_H : 0;
  const svgHeight = HEIGHT + titleOffset;

  return (
    <div className="overflow-x-auto">
      <svg
        ref={ref}
        viewBox={`0 0 ${WIDTH} ${svgHeight}`}
        role="img"
        aria-label={ariaLabel ?? title}
        className="mx-auto min-w-[360px]"
      >
        {title && (
          <text x={WIDTH / 2} y={20} textAnchor="middle" fontSize={14} fontWeight="bold" fill={CHART_TEXT_MAIN}>
            {title}
          </text>
        )}
        <defs>
          {/* 表示範囲を手動で狭めたとき、範囲外のデータがタイトルや軸ラベルに重ならないよう切り取る */}
          <clipPath id={clipId}>
            <rect x={-6} y={-6} width={plotW + 12} height={plotH + 12} />
          </clipPath>
        </defs>
        <g transform={`translate(${marginLeft},${MARGIN.top + titleOffset})`}>
          {yTicks.map((v, ti) => (
            <g key={v}>
              <line x1={0} x2={plotW} y1={yScale(v)} y2={yScale(v)} stroke={CHART_GRID} strokeWidth={1} />
              <text x={-8} y={yScale(v)} textAnchor="end" dominantBaseline="middle" fontSize={11} fill={CHART_TEXT_SUB}>
                {tickLabels[ti]}
              </text>
            </g>
          ))}

          {a.map((av, i) => {
            const bv = b[i];
            return (
              <g key={i} clipPath={`url(#${clipId})`}>
                <line
                  x1={xA}
                  x2={xB}
                  y1={yScale(av)}
                  y2={yScale(bv)}
                  stroke={LINE_COLOR}
                  strokeWidth={1.5}
                  strokeOpacity={0.55}
                />
                <circle cx={xA} cy={yScale(av)} r={3.5} fill={POINT_COLOR}>
                  <title>{`${labelA}: ${av}`}</title>
                </circle>
                <circle cx={xB} cy={yScale(bv)} r={3.5} fill={POINT_COLOR}>
                  <title>{`${labelB}: ${bv}`}</title>
                </circle>
              </g>
            );
          })}

          <line x1={xA} x2={xA} y1={0} y2={plotH} stroke={CHART_GRID} strokeWidth={1} />
          <line x1={xB} x2={xB} y1={0} y2={plotH} stroke={CHART_GRID} strokeWidth={1} />

          <text x={xA} y={plotH + 20} textAnchor="middle" fontSize={12} fontWeight="bold" fill={CHART_TEXT_MAIN}>
            {labelA}
          </text>
          <text x={xB} y={plotH + 20} textAnchor="middle" fontSize={12} fontWeight="bold" fill={CHART_TEXT_MAIN}>
            {labelB}
          </text>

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
        </g>
      </svg>
    </div>
  );
});

export default PairedSlope;
