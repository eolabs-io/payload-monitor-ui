/** Drawn to scale at 180 units a metre, except for the device, which is enlarged. */
const DEVICE = ['A1', 'A2', 'A3', 'A4'];

export default function Capsule() {
    return (
        <div className="overflow-x-auto">
            <svg
                viewBox="0 0 700 226"
                className="block w-full min-w-[34rem] text-[13px]"
                role="img"
                aria-label="Side view of the capsule, 3.1 metres wide and 0.75 metres high. The device sits in the payload space, between the top plate and the heat shield."
            >
                <path
                    d="M41 66H599V100Q590 175 480 175H160Q50 175 41 100Z"
                    fill="var(--grid)"
                    stroke="var(--axis)"
                    strokeWidth={1.5}
                />
                <path d="M61 40H579Q599 40 599 60V66H41V60Q41 40 61 40Z" fill="var(--axis)" />
                <rect
                    x={95}
                    y={64}
                    width={450}
                    height={90}
                    rx={4}
                    fill="var(--surface)"
                    stroke="var(--muted)"
                    strokeDasharray="4 4"
                />
                <text x={320} y={58} textAnchor="middle" fill="var(--ink)">
                    Top plate
                </text>
                <text x={320} y={169} textAnchor="middle" fill="var(--ink)">
                    Heat shield
                </text>
                <text x={107} y={83} fill="var(--muted)">
                    Payload space
                </text>

                <line x1={222} x2={418} y1={116} y2={116} stroke="var(--series-1)" strokeWidth={2} />
                {DEVICE.map((id, index) => (
                    <g key={id}>
                        <rect
                            x={201 + index * 62}
                            y={98}
                            width={52}
                            height={36}
                            rx={4}
                            fill="var(--surface)"
                            stroke="var(--series-1)"
                            strokeWidth={2}
                        />
                        <text x={227 + index * 62} y={121} textAnchor="middle" fill="var(--ink)" fontWeight={600}>
                            {id}
                        </text>
                    </g>
                ))}

                <path d="M41 190V206M41 198H599M599 190V206" stroke="var(--axis)" fill="none" />
                <text x={320} y={219} textAnchor="middle" fill="var(--muted)">
                    3.1 m
                </text>
                <path d="M612 40H628M620 40V175M612 175H628" stroke="var(--axis)" fill="none" />
                <text x={634} y={112} fill="var(--muted)">
                    0.75 m
                </text>
            </svg>
        </div>
    );
}
