import { useState } from 'react';

import { groupsFor } from '../lib/boxes';
import type { Box, Row } from '../lib/boxes';
import type { Status } from '../lib/device';
import type { Reading } from '../lib/readings';
import BoxPanel from './BoxPanel';
import Icon from './Icon';

interface Props {
    device: string | null;
    status: Status | null;
    latest: Reading | null;
}

/** How many groups fit side by side when there is room, and so where a line of wires starts again. */
const COLUMNS = 3;
const MOODS = { good: 'text-good', bad: 'text-critical' };

/** The device's boards in brief. Each opens a panel with its full detail. */
export default function BoardMap({ device, status, latest }: Props) {
    const [openId, setOpenId] = useState<string | null>(null);
    const groups = groupsFor(latest, status);
    const open = groups.flatMap(({ boxes }) => boxes).find(({ assembly }) => assembly.id === openId);

    return (
        <div>
            <div className="well grid grid-cols-[minmax(0,28rem)] justify-center gap-4 lg:grid-cols-3 lg:gap-6">
                {groups.map(({ name, boxes }, index) => (
                    <section key={name} className="relative rounded-2xl bg-group p-4">
                        {index % COLUMNS > 0 && <Wires />}
                        <h3 className="mb-3 text-sm leading-6 text-muted">{name}</h3>
                        <div className="relative grid grid-cols-1 gap-4">
                            {boxes.map((box) => (
                                <BoxCard key={box.assembly.id} box={box} onOpen={() => setOpenId(box.assembly.id)} />
                            ))}
                        </div>
                    </section>
                ))}
            </div>
            <p className="mt-3 text-xs text-muted">
                Select a part for its full detail. The lines are the I2C bus that all the boards share.
            </p>
            {open && (
                <BoxPanel box={open} device={device} status={status} latest={latest} onClose={() => setOpenId(null)} />
            )}
        </div>
    );
}

/** From the headers of the two boxes on the left to those on the right, which all have the same height. */
function Wires() {
    return (
        <div className="hidden lg:block" aria-hidden="true">
            <span className="absolute top-[78px] -left-10 h-px w-14 bg-axis" />
            <span className="absolute top-[78px] -left-3 h-[190px] w-px bg-axis" />
            <span className="absolute top-[268px] -left-10 h-px w-14 bg-axis" />
        </div>
    );
}

function BoxCard({ box: { title, icon, rows }, onOpen }: { box: Box; onOpen: () => void }) {
    return (
        <section className="relative h-[174px] rounded-[10px] border border-axis bg-surface hover:border-muted hover:shadow-md">
            <h4 className="flex h-13 items-center gap-3 border-b border-grid px-4 text-[15px] font-semibold">
                <Icon name={icon} className="size-5" />
                {/* Covers the whole box, so that a click anywhere opens it. */}
                <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={onOpen}
                    className="cursor-pointer after:absolute after:inset-0 after:rounded-[10px] focus-visible:outline-none! focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-[var(--series-1)]"
                >
                    {title}
                </button>
            </h4>
            <dl className="px-4 py-3 text-sm">
                {rows.map((row) => (
                    <Line key={row.label} row={row} />
                ))}
            </dl>
        </section>
    );
}

function Line({ row: { icon, label, value, unit, mood } }: { row: Row }) {
    return (
        <div className="flex h-8 items-center gap-3 whitespace-nowrap">
            <Icon name={icon} className="ml-px size-[18px] text-muted" />
            <dt className="truncate text-muted">{label}</dt>
            <dd className={`ml-auto flex items-center gap-1.5 tabular-nums ${mood ? MOODS[mood] : ''}`}>
                {mood && <span className="size-[7px] rounded-full bg-current" aria-hidden="true" />}
                {value}
                {unit && <span className="text-muted">{unit}</span>}
            </dd>
        </div>
    );
}
