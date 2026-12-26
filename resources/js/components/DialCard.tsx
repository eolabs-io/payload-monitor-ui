import type { Dial } from '../lib/instruments';
import { formatValue } from '../lib/readings';

/** Three quarters of a circle, open at the bottom. */
const ARC = 'M30.5 129.5A70 70 0 1 1 129.5 129.5';

export default function DialCard({ dial, small = false }: { dial: Dial; small?: boolean }) {
    const { title, tag, unit, decimals, low, high, value, share } = dial;

    return (
        <section className={`card min-w-0 text-center ${small ? 'px-1.5 py-2.5' : 'px-3 py-3.5'}`}>
            <h3 className={`font-semibold ${small ? 'text-[13px]' : 'text-sm'}`}>{title}</h3>
            <p className="text-xs text-muted">{tag}</p>
            <div className={`relative mx-auto mt-1.5 ${small ? 'max-w-28' : 'max-w-38'}`}>
                <svg viewBox="0 0 160 142" className="block w-full" fill="none" aria-hidden="true">
                    <path d={ARC} stroke="var(--grid)" strokeWidth={3} />
                    {share !== null && (
                        <path
                            d={ARC}
                            stroke="var(--series-1)"
                            strokeWidth={8}
                            strokeLinecap="round"
                            pathLength={1}
                            strokeDasharray={`${share} 2`}
                        />
                    )}
                </svg>
                <p className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className={`leading-tight font-semibold tabular-nums ${small ? 'text-xl' : 'text-[26px]'}`}>
                        {formatValue(value, decimals)}
                    </span>
                    <span className={`text-muted ${small ? 'text-xs' : 'text-sm'}`}>{unit}</span>
                </p>
            </div>
            <p className="mt-1 text-xs whitespace-nowrap text-muted">
                {String(low).replace('-', '−')} to {high} {unit}
            </p>
        </section>
    );
}
