import type { KeyboardEvent, PointerEvent } from 'react';

import { decimalsOf, linePath, nearest, niceTicks } from '../lib/chart';
import { formatValue, valueOf } from '../lib/readings';
import type { Chart, Reading } from '../lib/readings';

interface Props {
    chart: Chart;
    readings: Reading[];
    latest: Reading | null;
    fromMs: number;
    toMs: number;
    /** The reading under the pointer in any of the charts. */
    pointed: Reading | undefined;
    onPoint: (reading: Reading | undefined) => void;
}

const WIDTH = 480;
const HEIGHT = 190;
const PLOT = { left: 52, right: WIDTH - 10, top: 10, bottom: HEIGHT - 24 };
const TIME_TICKS = 3;
const DAY_MS = 86_400_000;
const TEN_MINUTES_MS = 600_000;

const colorOf = (index: number) => `var(--series-${index + 1})`;

export default function LineChart({ chart, readings, latest, fromMs, toMs, pointed, onPoint }: Props) {
    const values = readings.flatMap((reading) => chart.series.flatMap((series) => valueOf(reading, series.name) ?? []));
    const ticks = values.length > 0 ? niceTicks(Math.min(...values), Math.max(...values)) : [];
    const low = ticks[0];
    const high = ticks[ticks.length - 1];
    const x = (ms: number) => PLOT.left + ((ms - fromMs) / (toMs - fromMs)) * (PLOT.right - PLOT.left);
    const y = (value: number) => PLOT.bottom - ((value - low) / (high - low)) * (PLOT.bottom - PLOT.top);

    function pointAt(event: PointerEvent<SVGSVGElement>) {
        const box = event.currentTarget.getBoundingClientRect();
        const viewX = ((event.clientX - box.left) / box.width) * WIDTH;
        onPoint(nearest(readings, fromMs + ((viewX - PLOT.left) / (PLOT.right - PLOT.left)) * (toMs - fromMs)));
    }

    function step(event: KeyboardEvent) {
        const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (move === undefined || readings.length === 0) {
            return;
        }
        event.preventDefault();
        const current = pointed ? readings.indexOf(pointed) : readings.length;
        onPoint(readings[Math.min(Math.max(current + move, 0), readings.length - 1)]);
    }

    return (
        <figure className="card">
            <figcaption>
                <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-semibold">
                        {chart.title} <span className="font-normal text-muted">{chart.unit}</span>
                    </h2>
                    <span className="text-xs text-muted">{chart.tag}</span>
                </div>
                <dl className="mt-1 mb-2 flex flex-wrap gap-x-6">
                    {chart.series.map((series, index) => (
                        <div key={series.name} className="min-w-20">
                            <dt className="flex items-center gap-1.5 text-xs text-muted">
                                <span className="h-0.5 w-3 rounded" style={{ background: colorOf(index) }} />
                                {series.label}
                            </dt>
                            <dd className="text-xl font-semibold">
                                {formatValue(valueOf(pointed ?? latest, series.name), chart.decimals)}
                            </dd>
                        </div>
                    ))}
                </dl>
            </figcaption>

            {ticks.length === 0 ? (
                <p className="grid aspect-[480/190] place-items-center text-sm text-muted">
                    No readings in this period
                </p>
            ) : (
                <svg
                    viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                    className="block w-full touch-pan-y text-[11px] tabular-nums"
                    role="img"
                    aria-label={`${chart.title} over time. Use the left and right arrow keys to read values.`}
                    tabIndex={0}
                    onPointerMove={pointAt}
                    onPointerLeave={() => onPoint(undefined)}
                    onKeyDown={step}
                    onBlur={() => onPoint(undefined)}
                >
                    {ticks.map((tick, index) => (
                        <g key={tick}>
                            <line
                                x1={PLOT.left}
                                x2={PLOT.right}
                                y1={y(tick)}
                                y2={y(tick)}
                                stroke={index === 0 ? 'var(--axis)' : 'var(--grid)'}
                            />
                            <text x={PLOT.left - 6} y={y(tick) + 4} textAnchor="end" fill="var(--muted)">
                                {formatValue(tick, decimalsOf(ticks[1] - ticks[0]))}
                            </text>
                        </g>
                    ))}
                    <TimeAxis fromMs={fromMs} toMs={toMs} x={x} />
                    {chart.series.map((series, index) => (
                        <path
                            key={series.name}
                            d={linePath(
                                readings.map((reading) => {
                                    const value = valueOf(reading, series.name);
                                    return { x: x(reading.utc_ms), y: value === null ? null : y(value) };
                                }),
                            )}
                            fill="none"
                            stroke={colorOf(index)}
                            strokeWidth={2}
                            strokeLinejoin="round"
                            strokeLinecap="round"
                        />
                    ))}
                    {pointed && <Crosshair chart={chart} reading={pointed} x={x(pointed.utc_ms)} y={y} />}
                </svg>
            )}
        </figure>
    );
}

function timeFormat(lengthMs: number): Intl.DateTimeFormatOptions {
    if (lengthMs > DAY_MS) {
        return { weekday: 'short', day: 'numeric' };
    }
    const second = lengthMs < TEN_MINUTES_MS ? '2-digit' : undefined;

    return { hour: '2-digit', minute: '2-digit', second };
}

function TimeAxis({ fromMs, toMs, x }: { fromMs: number; toMs: number; x: (ms: number) => number }) {
    const format = timeFormat(toMs - fromMs);

    return Array.from({ length: TIME_TICKS + 1 }, (_, index) => {
        const ms = fromMs + ((toMs - fromMs) * index) / TIME_TICKS;
        const anchor = index === 0 ? 'start' : index === TIME_TICKS ? 'end' : 'middle';

        return (
            <text key={index} x={x(ms)} y={HEIGHT - 6} textAnchor={anchor} fill="var(--muted)">
                {new Date(ms).toLocaleString(undefined, format)}
            </text>
        );
    });
}

interface CrosshairProps {
    chart: Chart;
    reading: Reading;
    x: number;
    y: (value: number) => number;
}

function Crosshair({ chart, reading, x, y }: CrosshairProps) {
    return (
        <g>
            <line x1={x} x2={x} y1={PLOT.top} y2={PLOT.bottom} stroke="var(--axis)" />
            {chart.series.map((series, index) => {
                const value = valueOf(reading, series.name);
                return (
                    value !== null && (
                        <circle
                            key={series.name}
                            cx={x}
                            cy={y(value)}
                            r={4}
                            fill={colorOf(index)}
                            stroke="var(--surface)"
                            strokeWidth={2}
                        />
                    )
                );
            })}
        </g>
    );
}
