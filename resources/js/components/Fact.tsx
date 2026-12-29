import type { ReactNode } from 'react';

export default function Fact({ name, children }: { name: string; children: ReactNode }) {
    return (
        <div className="flex justify-between gap-4 border-b border-line py-1">
            <dt className="text-muted">{name}</dt>
            <dd className="font-semibold tabular-nums">{children}</dd>
        </div>
    );
}
