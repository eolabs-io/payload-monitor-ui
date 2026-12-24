import type { Assembly, Measurement } from '../lib/device';
import { formatValue, valueOf } from '../lib/readings';
import type { Reading } from '../lib/readings';

interface Props {
    assembly: Assembly;
    latest: Reading | null;
}

export default function AssemblyCard({ assembly, latest }: Props) {
    const { id, title, part, measurements } = assembly;
    const titles = [...new Set(measurements.map((measurement) => measurement.title))];

    return (
        <section className="card">
            <h3 className="flex items-baseline justify-between gap-3 font-semibold">
                {title}
                <span className="text-xs font-normal text-muted">{id}</span>
            </h3>
            <p className="text-xs text-muted">{part}</p>
            {measurements.length === 0 && (
                <p className="mt-3 text-sm">
                    Saves every reading to a microSD card on the device. It measures nothing itself, so it has no live
                    value.
                </p>
            )}
            {titles.map((name) => (
                <Values
                    key={name}
                    title={name}
                    parts={measurements.filter((one) => one.title === name)}
                    latest={latest}
                />
            ))}
        </section>
    );
}

function Values({ title, parts, latest }: { title: string; parts: Measurement[]; latest: Reading | null }) {
    return (
        <div className="mt-3">
            <h4 className="flex justify-between gap-3 text-xs text-muted">
                <span>{title}</span>
                <span>{parts.length === 1 ? parts[0].tag : parts[0].tag.replace(/X$/, '')}</span>
            </h4>
            <p className="flex flex-wrap items-baseline gap-x-2 text-xl font-semibold tabular-nums">
                {parts.map(({ name, label, decimals }) => (
                    <span key={name} className={parts.length > 1 ? 'mr-3' : undefined}>
                        {parts.length > 1 && <span className="mr-1.5 text-xs font-normal text-muted">{label}</span>}
                        {formatValue(valueOf(latest, name), decimals)}
                    </span>
                ))}
                <span className="text-sm font-normal text-muted">{parts[0].unit}</span>
            </p>
        </div>
    );
}
