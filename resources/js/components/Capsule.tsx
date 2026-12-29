import picture from '../../images/device.webp';
import { CENTRE, LABELS, PICTURE, PICTURE_AT, VOLUME, project } from '../lib/capsule';

const CORNERS = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
];

/** The outline of the payload volume at a height in metres. */
function outline(height: number): string {
    return `M${CORNERS.map((corner) => cornerAt(corner, height)).join('L')}Z`;
}

function cornerAt([i, j]: number[], height: number): string {
    return project([(i * VOLUME.width) / 2, (j * VOLUME.depth) / 2, height], VOLUME.level)
        .map((value) => value.toFixed(1))
        .join(' ');
}

const EDGES = CORNERS.map((corner) => `M${cornerAt(corner, 0)}L${cornerAt(corner, VOLUME.height)}`);

interface Props {
    /** The boards to mark because they have a problem. */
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
            aria-label={`The capsule opened up. A thin round top plate is above, a wide bowl-shaped heat shield below, and the box-shaped payload volume between them. The device's ${LABELS.length} boards, joined by cables, sit in that box.${marked}`}
        >
            <g stroke="var(--muted)" strokeWidth={1.2} strokeLinejoin="round">
                <path d="M15 290L8 346C8 385 100 408 195 408S382 385 382 346L375 290Z" fill="var(--grid)" />
                <ellipse cx={CENTRE} cy={290} rx={180} ry={54} fill="var(--surface)" />

                <path d="M15 60V72A180 54 0 0 0 375 72V60Z" fill="var(--axis)" />
                <ellipse cx={CENTRE} cy={60} rx={180} ry={54} fill="var(--grid)" />
            </g>

            <g fill="none" stroke="var(--ink)" strokeOpacity={0.6} strokeDasharray="3 4">
                <path d={outline(0)} />
                <path d={outline(VOLUME.height)} />
                <path d={EDGES.join('')} />
            </g>

            <image href={picture} {...PICTURE_AT} width={PICTURE.width} height={PICTURE.height} />
            {LABELS.map(({ id, x, y, line }) => (
                <g key={id}>
                    <path d={line} stroke={inkOf(id, 'var(--series-1)')} strokeWidth={1.3} />
                    <text x={x} y={y} textAnchor="middle" fill={inkOf(id, 'var(--ink)')} fontWeight={600}>
                        {id}
                    </text>
                </g>
            ))}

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
