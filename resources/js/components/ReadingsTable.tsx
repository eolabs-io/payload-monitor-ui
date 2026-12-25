import { columnsOf } from '../lib/readings';
import type { Reading } from '../lib/readings';

export default function ReadingsTable({ readings }: { readings: Reading[] }) {
    const columns = columnsOf(readings);

    return (
        <details className="card">
            <summary className="cursor-pointer font-semibold">Readings as a table</summary>
            <div className="mt-3 max-h-96 overflow-auto">
                <table className="w-full text-right text-xs whitespace-nowrap tabular-nums">
                    <thead className="sticky top-0 bg-surface text-muted">
                        <tr>
                            <th className="py-1 pr-4 text-left font-medium">Time</th>
                            {columns.map((name) => (
                                <th key={name} className="py-1 pl-4 font-medium">
                                    {name.replaceAll('_', ' ')}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {readings.toReversed().map((reading) => (
                            <tr key={reading.id} className="border-t border-grid">
                                <td className="py-1 pr-4 text-left">{new Date(reading.utc_ms).toLocaleString()}</td>
                                {columns.map((name) => (
                                    <td key={name} className="py-1 pl-4">
                                        {reading[name] ?? '–'}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </details>
    );
}
