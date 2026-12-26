import type { LightBand } from '../lib/instruments';

export default function LightBars({ bands }: { bands: LightBand[] }) {
    return (
        <dl className="grid gap-x-10 gap-y-2.5 text-sm md:grid-cols-2 xl:grid-cols-1">
            {bands.map(({ name, label, value, share }) => (
                <div key={name} className="grid grid-cols-[3.25rem_minmax(0,1fr)_4rem] items-center gap-2.5">
                    <dt className="text-muted">{label}</dt>
                    <dd className="col-start-3 row-start-1 text-right font-semibold tabular-nums">{value}</dd>
                    <dd className="col-start-2 row-start-1 h-1.5 rounded-full bg-grid" aria-hidden="true">
                        <div
                            className="h-full rounded-full bg-[var(--series-1)]"
                            style={{ width: `${(share ?? 0) * 100}%` }}
                        />
                    </dd>
                </div>
            ))}
        </dl>
    );
}
