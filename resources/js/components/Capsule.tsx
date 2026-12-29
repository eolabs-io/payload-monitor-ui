import { useRef, useState } from 'react';

import picture from '../../images/device.webp';
import { CENTRE, LIVE, STILL, boardsAt, cornerOf, volumeAt } from '../lib/capsule';
import type { Frame } from '../lib/capsule';
import { LEVEL, tiltText } from '../lib/tilt';
import type { Vector } from '../lib/tilt';
import { useDevice } from '../lib/useDevice';

const HEIGHT = 420;
const BOARDS_IN_ALL = boardsAt(LEVEL).length;

interface Props {
    /** Which direction in the device is up, or null if that is not known. Leave it out to draw the device level. */
    tilt?: Vector | null;
    /** The boards to mark because they have a problem. */
    troubled?: string[];
    /** Whether to name the parts of the capsule. */
    named?: boolean;
}

/** The device in the capsule. A board is named while it is pointed at, or has a problem. */
export default function Capsule({ tilt, troubled = [], named = true }: Props) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const { up, drawn } = useDevice(canvas, tilt ?? LEVEL);
    const tilted = tilt === undefined ? '' : ` ${tiltText(tilt)}.`;
    const marked = troubled.length === 0 ? '' : ` Marked because of a problem: ${troubled.join(', ')}.`;
    const width = named ? 500 : 390;
    const viewBox = `0 0 ${width} ${HEIGHT}`;

    return (
        <div className="relative text-[14px]">
            <svg
                viewBox={viewBox}
                className="block w-full"
                role="img"
                aria-label={`The capsule opened up. A thin round top plate is above, a wide bowl-shaped heat shield below, and the box-shaped payload volume between them. The device's ${BOARDS_IN_ALL} boards, joined by cables, sit in that box.${tilted}${marked}`}
            >
                <g stroke="var(--muted)" strokeWidth={1.2} strokeLinejoin="round">
                    <path d="M15 290L8 346C8 385 100 408 195 408S382 385 382 346L375 290Z" fill="var(--grid)" />
                    <ellipse cx={CENTRE} cy={290} rx={180} ry={54} fill="var(--surface)" />

                    <path d="M15 60V72A180 54 0 0 0 375 72V60Z" fill="var(--axis)" />
                    <ellipse cx={CENTRE} cy={60} rx={180} ry={54} fill="var(--grid)" />
                </g>
                {named && (
                    <g fill="var(--muted)">
                        <text x={392} y={70}>
                            Top plate
                        </text>
                        <text x={392} y={206}>
                            <tspan>Payload</tspan>
                            <tspan x={392} dy={18}>
                                volume
                            </tspan>
                        </text>
                        <text x={392} y={326}>
                            Heat shield
                        </text>
                    </g>
                )}
            </svg>
            <img src={picture} alt="" className={drawn ? 'invisible' : ''} style={placeOf(STILL, width)} />
            <canvas ref={canvas} className={drawn ? '' : 'invisible'} style={placeOf(LIVE, width)} aria-hidden="true" />
            <svg viewBox={viewBox} className="absolute inset-0 w-full" aria-hidden="true">
                <path
                    d={volumeAt(up)}
                    fill="none"
                    stroke="var(--ink)"
                    strokeOpacity={0.6}
                    strokeWidth={1}
                    strokeDasharray="3 4"
                />
                <Boards up={up} troubled={troubled} />
            </svg>
        </div>
    );
}

/** Areas to point at, and the names to show. */
function Boards({ up, troubled }: { up: Vector; troubled: string[] }) {
    const [pointedAt, setPointedAt] = useState<string | null>(null);
    const boards = boardsAt(up);
    const inkOf = (id: string, usual: string) => (troubled.includes(id) ? 'var(--critical)' : usual);

    return (
        <>
            {boards.map(({ id, area }) => (
                <path
                    key={id}
                    data-board={id}
                    d={area}
                    fill="transparent"
                    stroke="transparent"
                    strokeWidth={10}
                    onPointerEnter={() => setPointedAt(id)}
                    onPointerLeave={() => setPointedAt(null)}
                />
            ))}
            {boards
                .filter(({ id }) => id === pointedAt || troubled.includes(id))
                .map(({ id, x, y, line }) => (
                    <g key={id} className="pointer-events-none">
                        <path d={line} stroke={inkOf(id, 'var(--series-1)')} strokeWidth={1.3} />
                        <text x={x} y={y} textAnchor="middle" fill={inkOf(id, 'var(--ink)')} fontWeight={600}>
                            {id}
                        </text>
                    </g>
                ))}
        </>
    );
}

/** Puts a picture of the models where its frame is in the drawing. */
function placeOf(frame: Frame, width: number) {
    const [left, top] = cornerOf(frame);

    return {
        position: 'absolute',
        left: `${(left / width) * 100}%`,
        top: `${(top / HEIGHT) * 100}%`,
        width: `${(frame.width / width) * 100}%`,
        height: `${(frame.height / HEIGHT) * 100}%`,
        maxWidth: 'none',
    } as const;
}
