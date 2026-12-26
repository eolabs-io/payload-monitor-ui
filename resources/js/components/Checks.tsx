import type { Check } from '../lib/instruments';

const MARKS = {
    ok: { color: 'var(--series-3)', sign: 'M6.3 10.3L8.9 12.8L13.7 7.6' },
    problem: { color: 'var(--critical)', sign: 'M10 5.5V11M10 14V14.1' },
    unknown: { color: 'var(--muted)', sign: 'M6.5 10H13.5' },
};

export default function Checks({ checks }: { checks: Check[] }) {
    return (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            {checks.map(({ id, name, result, detail }) => (
                <li key={name} className="flex gap-3">
                    <svg
                        viewBox="0 0 20 20"
                        className="mt-px size-5 shrink-0"
                        fill="none"
                        stroke={MARKS[result].color}
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <circle cx={10} cy={10} r={8.5} />
                        <path d={MARKS[result].sign} />
                    </svg>
                    <div className="min-w-0 text-sm">
                        <h3 className="font-semibold">
                            {name} {id && <span className="text-xs font-normal text-muted">{id}</span>}
                        </h3>
                        <p className={result === 'problem' ? 'text-critical' : 'text-muted'}>{detail}</p>
                    </div>
                </li>
            ))}
        </ul>
    );
}
