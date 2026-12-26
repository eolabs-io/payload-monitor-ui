import { assembliesFor } from '../lib/device';

type Point = [x: number, y: number, z: number];

const CENTRE = 195;
const UNITS_PER_M = 120;
const TURN = (25 * Math.PI) / 180;
/** How far the view looks down on the capsule: a flat circle appears this much squashed. */
const TILT = 0.3;

const CORNERS = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
];

/** Metres to drawing units, for something whose own origin is at height `level` of the drawing. */
function project([x, y, z]: Point, level: number): string {
    const across = x * Math.cos(TURN) - y * Math.sin(TURN);
    const towards = x * Math.sin(TURN) + y * Math.cos(TURN);
    const drop = towards * TILT - z * Math.sqrt(1 - TILT ** 2);

    return `${(CENTRE + across * UNITS_PER_M).toFixed(1)} ${(level + drop * UNITS_PER_M).toFixed(1)}`;
}

/** A level rectangle around a point. */
function slab([x, y, z]: Point, width: number, depth: number, level: number): string {
    const corners = CORNERS.map(([i, j]) => project([x + (i * width) / 2, y + (j * depth) / 2, z], level));

    return `M${corners.join('L')}Z`;
}

const VOLUME = { width: 2.5, depth: 1.5, height: 0.5, level: 236 };
const EDGES = CORNERS.map(([i, j]) => {
    const [x, y] = [(i * VOLUME.width) / 2, (j * VOLUME.depth) / 2];

    return `M${project([x, y, 0], VOLUME.level)}L${project([x, y, VOLUME.height], VOLUME.level)}`;
});
const SPACING = 0.4;
const DEVICE = assembliesFor(null).map(({ id }, index, { length }) => ({
    id,
    x: (index - (length - 1) / 2) * SPACING,
}));
const [FIRST, LAST] = [DEVICE[0], DEVICE[DEVICE.length - 1]];

interface Props {
    /** The assemblies to mark because they have a problem. */
    troubled?: string[];
    /** Whether to name the parts of the capsule. */
    named?: boolean;
}

export default function Capsule({ troubled = [], named = true }: Props) {
    const inkOf = (id: string, usual: string) => (troubled.includes(id) ? 'var(--critical)' : usual);
    const marked = troubled.length === 0 ? '' : ` Marked because of a problem: ${troubled.join(', ')}.`;

    return (
        <svg
            viewBox={named ? '0 0 500 420' : '0 0 390 420'}
            className="block w-full text-[14px]"
            role="img"
            aria-label={`The capsule opened up. A thin round top plate is above, a wide bowl-shaped heat shield below, and the box-shaped payload volume between them. The device's ${DEVICE.length} parts sit in that box.${marked}`}
        >
            <g stroke="var(--muted)" strokeWidth={1.2} strokeLinejoin="round">
                <path d="M15 290L8 346C8 385 100 408 195 408S382 385 382 346L375 290Z" fill="var(--grid)" />
                <ellipse cx={CENTRE} cy={290} rx={180} ry={54} fill="var(--surface)" />

                <path d="M15 60V72A180 54 0 0 0 375 72V60Z" fill="var(--axis)" />
                <ellipse cx={CENTRE} cy={60} rx={180} ry={54} fill="var(--grid)" />
            </g>

            <g fill="none" stroke="var(--ink)" strokeOpacity={0.6} strokeDasharray="3 4">
                <path d={slab([0, 0, 0], VOLUME.width, VOLUME.depth, VOLUME.level)} />
                <path d={slab([0, 0, VOLUME.height], VOLUME.width, VOLUME.depth, VOLUME.level)} />
                <path d={EDGES.join('')} />
            </g>

            <g stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round">
                <path d={`M${project([FIRST.x, 0, 0], VOLUME.level)}L${project([LAST.x, 0, 0], VOLUME.level)}`} />
                {DEVICE.map(({ id, x }) => (
                    <path
                        key={id}
                        d={slab([x, 0, 0], 0.32, 0.62, VOLUME.level)}
                        fill="var(--surface)"
                        stroke={inkOf(id, 'var(--series-1)')}
                    />
                ))}
            </g>
            {DEVICE.map(({ id, x }) => {
                const [left, top] = project([x, 0, 0], VOLUME.level).split(' ').map(Number);

                return (
                    <text
                        key={id}
                        x={left}
                        y={top + 5}
                        textAnchor="middle"
                        fill={inkOf(id, 'var(--ink)')}
                        fontWeight={600}
                    >
                        {id}
                    </text>
                );
            })}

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
    );
}
