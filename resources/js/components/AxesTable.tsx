import { assembliesFor } from '../lib/device';
import { formatValue, valueOf } from '../lib/readings';
import type { Reading } from '../lib/readings';

const MOTION = assembliesFor(null).find(({ id }) => id === 'A3')?.measurements ?? [];
const TITLES = [...new Set(MOTION.map(({ title }) => title))];
const AXES = ['X', 'Y', 'Z'];

export default function AxesTable({ latest }: { latest: Reading | null }) {
    return (
        <table className="w-full text-right text-xs tabular-nums">
            <thead className="text-muted">
                <tr>
                    <th scope="col" className="pb-1.5 text-left font-normal">
                        By direction
                    </th>
                    {AXES.map((axis) => (
                        <th key={axis} scope="col" className="pb-1.5 pl-2 font-normal">
                            {axis}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {TITLES.map((title) => {
                    const parts = MOTION.filter((measurement) => measurement.title === title);

                    return (
                        <tr key={title} className="border-t border-line">
                            <th scope="row" className="py-1.5 text-left font-normal">
                                {title} <span className="text-muted">{parts[0].unit}</span>
                            </th>
                            {parts.map(({ name, decimals }) => (
                                <td key={name} className="py-1.5 pl-2 font-semibold">
                                    {formatValue(valueOf(latest, name), decimals)}
                                </td>
                            ))}
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}
