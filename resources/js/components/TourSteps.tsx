import { RETURN, STEPS, commandAt } from '../lib/tour';

const BOX = { step: 258, width: 196, top: 10, bottom: RETURN.top };
const LINE_Y = (BOX.top + BOX.bottom) / 2;

interface Props {
    /** Index in STEPS, or null for all of them. */
    current: number | null;
    time: number;
}

/** What happens to a reading, with the step that the tour is showing marked. */
export default function TourSteps({ current, time }: Props) {
    const reached = current ?? STEPS.length;
    const returns = reached >= STEPS.length - 1;
    const back = returns ? 'var(--series-2)' : 'var(--axis)';
    const command = commandAt(time);

    return (
        <svg
            viewBox="0 0 972 164"
            className="block w-full min-w-[700px]"
            role="img"
            aria-label="Power, sense, compute, network. Readings go to our server, and commands come back with each reply."
        >
            {STEPS.map(({ name, does }, index) => {
                const x = index * BOX.step + 1;
                const live = current === null || current === index;
                const border = live ? 'var(--series-1)' : index < reached ? 'var(--ink)' : 'var(--axis)';

                return (
                    <g key={name}>
                        <rect
                            x={x}
                            y={BOX.top}
                            width={BOX.width}
                            height={BOX.bottom - BOX.top}
                            rx={8}
                            fill={live ? 'color-mix(in srgb, var(--series-1) 14%, var(--surface))' : 'var(--surface)'}
                            stroke={border}
                            strokeWidth={1.5}
                        />
                        <text x={x + 15} y={37} fontSize={18} fontWeight={600} fill="var(--ink)">
                            {name}
                        </text>
                        <text x={x + 15} y={62} fontSize={15} fill="var(--muted)">
                            {does[0]}
                            <tspan x={x + 15} dy={20}>
                                {does[1]}
                            </tspan>
                        </text>
                        {index > 0 && <Link to={x} live={reached >= index} time={time + index * 0.3} />}
                    </g>
                );
            })}
            <g fill="none" stroke={back} strokeWidth={2}>
                <path d={`M${RETURN.right} ${RETURN.top}V${RETURN.bottom}H${RETURN.left}V${RETURN.top}`} />
                <path d={`M${RETURN.left - 7} ${RETURN.top + 11}l7 -11l7 11`} />
            </g>
            {returns && <circle cx={command.x} cy={command.y} r={5.5} fill={back} />}
            <rect
                x={682}
                y={127}
                width={122}
                height={34}
                rx={17}
                fill="var(--surface)"
                stroke="var(--axis)"
                strokeWidth={1.5}
            />
            <text x={743} y={150} fontSize={16} fontWeight={600} textAnchor="middle" fill="var(--ink)">
                Our server
            </text>
            <text x={600} y={149} fontSize={15} textAnchor="end" fill="var(--muted)">
                Commands come back with each reply
            </text>
        </svg>
    );
}

/** The line into a step's box, with a dot travelling along it. */
function Link({ to, live, time }: { to: number; live: boolean; time: number }) {
    const length = BOX.step - BOX.width;

    return (
        <>
            <path
                d={`M${to - length} ${LINE_Y}H${to}`}
                stroke={live ? 'var(--series-1)' : 'var(--axis)'}
                strokeWidth={2}
            />
            {live && <circle cx={to - length + ((time * 1.4) % 1) * length} cy={LINE_Y} r={5} fill="var(--series-1)" />}
        </>
    );
}
