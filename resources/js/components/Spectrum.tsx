import { useEffect, useId, useRef, useState } from 'react';

import { niceTicks, smoothPath, spaced } from '../lib/chart';
import type { Light, LightBand } from '../lib/instruments';
import { formatValue } from '../lib/readings';

const HEIGHT = 280;
const PLOT = { left: 48, right: 12, top: 12, bottom: HEIGHT - 28 };
const LABEL_WIDTH = 28;
const [FIRST_NM, LAST_NM] = [390, 870];
/** About how each band looks to people. The last is infrared, which they cannot see. */
const COLORS: Record<number, string> = {
    407: '#7a3cf0',
    424: '#5b48ff',
    450: '#2f6bff',
    473: '#14a0f0',
    516: '#1fc46a',
    546: '#7ccf2a',
    560: '#b4d21e',
    596: '#f5a81c',
    636: '#f4552a',
    687: '#d92b2b',
    748: '#8e2430',
    855: '#6b5a60',
};

export default function Spectrum({ light: { bands, clear } }: { light: Light }) {
    return (
        <figure className="card min-w-0">
            <figcaption className="flex flex-wrap items-start justify-between gap-x-8 gap-y-2">
                <div>
                    <h2 className="font-semibold">
                        Light <span className="font-normal text-muted">counts</span>
                    </h2>
                    <p className="text-xs text-muted">
                        Dots are measured; the line between them is a guide. Dashed: highest in the last 24 hours,
                        though short peaks may be missed.
                    </p>
                </div>
                <dl className="sm:text-right">
                    <dt className="text-xs text-muted">Clear, all visible light</dt>
                    <dd className="text-xl font-semibold tabular-nums">
                        {formatValue(clear.value, 1)}
                        {clear.share !== null && (
                            <span className="ml-1.5 text-xs font-normal text-muted">
                                {Math.round(clear.share * 100)}% of its 24 h high
                            </span>
                        )}
                    </dd>
                </dl>
            </figcaption>
            <SpectrumPlot bands={bands} />
            <p className="mt-2 text-xs text-muted">
                Wavelength in nm; beyond about 750 is infrared, which people cannot see. The sensor is more sensitive to
                some bands than others, so the shape is not the true color balance.
            </p>
        </figure>
    );
}

/** The curve alone, or a line that says there is none. */
export function SpectrumPlot({ bands }: { bands: LightBand[] }) {
    return bands.some(({ value }) => value !== null) ? (
        <Plot bands={bands} />
    ) : (
        <p className="grid h-40 place-items-center text-sm text-muted">No light in the latest reading</p>
    );
}

/** Drawn at its real width, so that the labels stay readable on a phone. */
function Plot({ bands }: { bands: LightBand[] }) {
    const [frame, width] = useWidth(1088);
    const gradient = useId();
    const ticks = niceTicks(0, Math.max(1, ...bands.flatMap(({ value, high }) => [value ?? 0, high ?? 0])));
    const top = ticks[ticks.length - 1];
    const x = (nm: number) => PLOT.left + ((nm - FIRST_NM) / (LAST_NM - FIRST_NM)) * (width - PLOT.left - PLOT.right);
    const y = (value: number) => PLOT.bottom - (value / top) * (PLOT.bottom - PLOT.top);
    const pointsOf = (key: 'value' | 'high') =>
        bands.flatMap(({ nm, [key]: value }) => (value === null ? [] : { nm, value, x: x(nm), y: y(value) }));
    const dots = pointsOf('value');
    const [first, last] = [dots[0], dots[dots.length - 1]];
    const line = smoothPath(dots);
    const labelled = spaced(
        bands.map(({ nm }) => x(nm)),
        LABEL_WIDTH,
    );

    return (
        <div ref={frame} className="mt-3">
            <svg
                viewBox={`0 0 ${width} ${HEIGHT}`}
                className="block w-full text-xs tabular-nums"
                role="img"
                aria-label={`Light by wavelength: ${dots.map(({ nm, value }) => `${nm} nm ${formatValue(value, 1)}`).join(', ')}.`}
            >
                <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1={x(FIRST_NM)} x2={x(LAST_NM)}>
                    {bands.map(({ nm }) => (
                        <stop key={nm} offset={(nm - FIRST_NM) / (LAST_NM - FIRST_NM)} stopColor={COLORS[nm]} />
                    ))}
                </linearGradient>
                {ticks.map((tick) => (
                    <g key={tick}>
                        <line
                            x1={PLOT.left}
                            x2={width - PLOT.right}
                            y1={y(tick)}
                            y2={y(tick)}
                            stroke={tick === 0 ? 'var(--axis)' : 'var(--grid)'}
                        />
                        <text x={PLOT.left - 8} y={y(tick) + 4} textAnchor="end" fill="var(--muted)">
                            {tick}
                        </text>
                    </g>
                ))}
                <path
                    d={`${line}L${last.x} ${PLOT.bottom}L${first.x} ${PLOT.bottom}Z`}
                    fill={`url(#${gradient})`}
                    fillOpacity={0.8}
                />
                <path
                    d={smoothPath(pointsOf('high'))}
                    fill="none"
                    stroke="var(--ink)"
                    strokeOpacity={0.75}
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                />
                <path d={line} fill="none" stroke="var(--ink)" strokeWidth={2} />
                {dots.map((dot) => (
                    <circle
                        key={dot.nm}
                        cx={dot.x}
                        cy={dot.y}
                        r={4}
                        fill="var(--ink)"
                        stroke="var(--surface)"
                        strokeWidth={2}
                    >
                        <title>{`${dot.nm} nm: ${formatValue(dot.value, 1)}`}</title>
                    </circle>
                ))}
                {bands
                    .filter(({ nm }) => labelled.includes(x(nm)))
                    .map(({ nm }) => (
                        <text key={nm} x={x(nm)} y={PLOT.bottom + 18} textAnchor="middle" fill="var(--muted)">
                            {nm}
                        </text>
                    ))}
            </svg>
        </div>
    );
}

/** The width of an element in pixels, or `initial` until it is on the page. */
function useWidth(initial: number) {
    const ref = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(initial);

    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        if (ref.current) {
            observer.observe(ref.current);
        }

        return () => observer.disconnect();
    }, []);

    return [ref, width] as const;
}
