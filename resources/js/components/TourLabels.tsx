import { useRef } from 'react';

import { PARTS, placeLabels } from '../lib/tour';
import type { Pointer } from '../tour/staging';

/** Below this width the labels show only the parts' numbers. */
const ROOMY = 720;
const LARGE = { guess: 150, bottom: 70, drop: 20, dot: 5.5 };
const SMALL = { guess: 40, bottom: 38, drop: 8, dot: 3.5 };

interface Props {
    pointers: Pointer[];
    /** The width of the picture, which is 7 to 4. */
    width: number;
}

/** Names the parts along the top of the picture, each with a line to its part. */
export default function TourLabels({ pointers, width }: Props) {
    const measured = useRef(new Map<string, number>());
    const roomy = width >= ROOMY;
    const size = roomy ? LARGE : SMALL;
    const labels = pointers.map(({ part, opacity, x, y }) => {
        const key = `${part} ${roomy}`;

        return {
            part,
            opacity,
            key,
            x: x * width,
            y: (y * width * 4) / 7,
            width: measured.current.get(key) ?? size.guess,
        };
    });
    const lefts = placeLabels(labels, width);

    return (
        <>
            <svg className="absolute inset-0 size-full" aria-hidden="true">
                {labels.map((label, index) => {
                    const { x, y } = label;
                    const start = Math.min(Math.max(x, lefts[index] + 14), lefts[index] + label.width - 14);

                    return (
                        <g key={label.key} opacity={label.opacity}>
                            <path
                                d={`M${start} ${size.bottom}v${size.drop}L${x} ${y}`}
                                fill="none"
                                stroke="var(--ink)"
                                strokeWidth={1.5}
                            />
                            <circle
                                cx={x}
                                cy={y}
                                r={size.dot}
                                fill="var(--surface)"
                                stroke="var(--series-1)"
                                strokeWidth={3}
                            />
                        </g>
                    );
                })}
            </svg>
            {labels.map(({ part, opacity, key }, index) => (
                <span
                    key={key}
                    ref={(element) => {
                        if (element) {
                            measured.current.set(key, element.offsetWidth);
                        }
                    }}
                    style={{ opacity, left: lefts[index] }}
                    className="pointer-events-none absolute top-2 flex items-center gap-2 rounded-lg border border-line bg-surface p-1 text-left leading-tight whitespace-nowrap shadow-md md:top-4 md:p-1.5 md:pr-3"
                >
                    <b className="rounded-md bg-[#1f6fca] px-1.5 py-1 text-xs font-semibold text-white md:py-2.5">
                        {PARTS[part].id}
                    </b>
                    {roomy && (
                        <span>
                            {PARTS[part].name}
                            <span className="block text-xs text-muted">{PARTS[part].label}</span>
                        </span>
                    )}
                </span>
            ))}
        </>
    );
}
