import { ASSEMBLIES } from '../lib/design';
import type { Assembly } from '../lib/device';

const [MAIN, ...OTHERS] = ASSEMBLIES;
const BOX = { first: 250, step: 190, width: 170, top: 10, bottom: 180 };
const MAIN_WIDTH = 190;
/** Each wire leaves the main board at `pin`, turns down at `turn` and runs along `bus`. */
const WIRES = [
    { name: '3.3 V', pin: 70, turn: 238, bus: 212 },
    { name: 'GND', pin: 94, turn: 226, bus: 236 },
    { name: 'SDA', on: 'GPIO_16', pin: 118, turn: 214, bus: 260 },
    { name: 'SCL', on: 'GPIO_17', pin: 142, turn: 202, bus: 284 },
];

const boxLeft = (index: number) => BOX.first + index * BOX.step;
const tapX = (box: number, wire: number) => boxLeft(box) + 49 + wire * 24;

export default function Wiring() {
    return (
        <svg
            viewBox="0 0 1250 296"
            className="block w-full min-w-[960px] text-[13px]"
            role="img"
            aria-label={`Wiring. The main board, A1, feeds four shared wires: 3.3 volts, ground, SDA and SCL. Each of the other ${OTHERS.length} boards connects to all four.`}
        >
            <g fill="none" stroke="var(--ink)" strokeWidth={1.5}>
                {WIRES.map(({ name, pin, turn, bus }, wire) => (
                    <path key={name} d={`M${MAIN_WIDTH} ${pin}H${turn}V${bus}H${tapX(OTHERS.length - 1, wire)}`} />
                ))}
                {OTHERS.map((_, box) =>
                    WIRES.map(({ name, bus }, wire) => (
                        <path key={`${box} ${name}`} d={`M${tapX(box, wire)} ${BOX.bottom}V${bus}`} />
                    )),
                )}
            </g>
            <g fill="var(--ink)">
                {OTHERS.map((_, box) =>
                    WIRES.map(({ name, bus }, wire) => (
                        <circle key={`${box} ${name}`} cx={tapX(box, wire)} cy={bus} r={3.5} />
                    )),
                )}
                {WIRES.map(({ name, bus }) => (
                    <text key={name} x={1194} y={bus + 4}>
                        {name}
                    </text>
                ))}
            </g>

            <Box assembly={MAIN} left={1} width={MAIN_WIDTH - 1} bottom={250}>
                {WIRES.map(({ name, on, pin }) => (
                    <text key={name} x={MAIN_WIDTH - 10} y={pin + 4} textAnchor="end">
                        {on && <tspan fill="var(--muted)">{on} </tspan>}
                        {name}
                    </text>
                ))}
                <ChipLabels assembly={MAIN} left={1} top={190} />
            </Box>
            {OTHERS.map((assembly, index) => (
                <Box key={assembly.id} assembly={assembly} left={boxLeft(index)} width={BOX.width} bottom={BOX.bottom}>
                    <ChipLabels assembly={assembly} left={boxLeft(index)} top={78} />
                    {assembly.id === 'A6' && (
                        <text x={boxLeft(index) + 12} y={128}>
                            VIN+, VIN−: JP9 on A1
                        </text>
                    )}
                </Box>
            ))}
        </svg>
    );
}

interface BoxProps {
    assembly: Assembly;
    left: number;
    width: number;
    bottom: number;
    children: React.ReactNode;
}

function Box({ assembly, left, width, bottom, children }: BoxProps) {
    return (
        <g fill="var(--ink)">
            <rect
                x={left}
                y={BOX.top}
                width={width}
                height={bottom - BOX.top}
                rx={4}
                fill="var(--surface)"
                stroke="var(--ink)"
                strokeWidth={1.5}
            />
            <text x={left + 12} y={34} fontSize={16} fontWeight={600}>
                {assembly.id}
            </text>
            <text x={left + 12} y={54} fill="var(--muted)">
                {assembly.board}
            </text>
            {children}
        </g>
    );
}

function ChipLabels({ assembly, left, top }: { assembly: Assembly; left: number; top: number }) {
    return assembly.chips.map(({ address, tags }, index) => (
        <text key={address} x={left + 12} y={top + index * 44}>
            {tags.join(', ')}
            <tspan x={left + 12} dy={18} fill="var(--muted)">
                {address}
            </tspan>
        </text>
    ));
}
