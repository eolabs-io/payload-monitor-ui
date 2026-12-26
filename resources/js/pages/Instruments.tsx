import { Head, Link, usePoll } from '@inertiajs/react';
import type { ReactNode } from 'react';

import AxesTable from '../components/AxesTable';
import Capsule from '../components/Capsule';
import Checks from '../components/Checks';
import Choices from '../components/Choices';
import DialCard from '../components/DialCard';
import Header from '../components/Header';
import LightBars from '../components/LightBars';
import { STATES, factsOf, problemName } from '../lib/device';
import type { Status } from '../lib/device';
import { checksFor, dialsFor, lightBands, troubledAssemblies } from '../lib/instruments';
import type { Dial } from '../lib/instruments';
import { formatValue, valueOf } from '../lib/readings';
import type { Reading } from '../lib/readings';
import { ago } from '../lib/time';

interface Props {
    user: { name: string } | null;
    devices: { name: string; last_seen_ms: number }[];
    device: string | null;
    now_ms: number;
    status: Status | null;
    latest: Reading | null;
    day_highs: Record<string, number>;
}

const POLL_MS = 5000;
/** These have a check of their own. */
const CHECKED = new Set(['Network', 'Clock synced']);

export default function Instruments({ user, devices, device, now_ms, status, latest, day_highs }: Props) {
    const checks = checksFor(status);
    const dials = dialsFor(latest);
    usePoll(POLL_MS);

    return (
        <div className="mx-auto grid max-w-[90rem] grid-cols-1 gap-5 p-4 lg:px-8">
            <Head title="Instruments" />
            <Header user={user} device={device} current="instruments" />

            <main className="grid grid-cols-1 gap-6">
                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
                    <h1 className="text-2xl font-semibold">Instruments</h1>
                    {device !== null && devices.length > 1 && (
                        <Choices
                            label="Board"
                            choices={devices.map(({ name }) => ({ value: name, label: name }))}
                            chosen={device}
                            address={(value) => `/instruments?device=${value}`}
                        />
                    )}
                </div>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] xl:grid-cols-[13rem_minmax(0,1fr)_15rem]">
                    <section>
                        <h2 className="mb-3.5 font-semibold">Checks</h2>
                        <Checks checks={checks} />
                    </section>

                    <div className="grid grid-cols-1 content-start gap-4">
                        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                            {dials.slice(0, 4).map((dial) => (
                                <DialCard key={dial.title} dial={dial} />
                            ))}
                        </div>
                        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-3">
                            <Side dials={dials.slice(4, 6)}>
                                <AxesTable latest={latest} />
                            </Side>
                            <div className="mx-auto w-full max-w-sm pt-3">
                                <Capsule troubled={troubledAssemblies(checks)} named={false} />
                            </div>
                            <Side dials={dials.slice(6)}>
                                <Facts status={status} latest={latest} />
                            </Side>
                        </div>
                    </div>

                    <section className="lg:col-span-2 xl:col-span-1">
                        <h2 className="font-semibold">
                            Light <span className="font-normal text-muted">counts</span>
                        </h2>
                        <p className="mt-0.5 mb-3 text-xs text-muted">
                            Each bar compares a band with its own highest value in the last 24 hours, not with other
                            bands. Short peaks may be missed.
                        </p>
                        <LightBars bands={lightBands(latest, day_highs)} />
                    </section>
                </div>

                {device === null ? (
                    <p className="card">No board has sent anything yet. Values appear here when one does.</p>
                ) : (
                    <Summary device={device} status={status} latest={latest} nowMs={now_ms} />
                )}
                <p className="text-xs text-muted">
                    Dials run over what each sensor can measure. They do not show limits for the payload.
                </p>
            </main>
        </div>
    );
}

function Side({ dials, children }: { dials: Dial[]; children: ReactNode }) {
    return (
        <div className="grid min-w-0 grid-cols-1 gap-5">
            <div className="grid grid-cols-2 gap-3">
                {dials.map((dial) => (
                    <DialCard key={dial.title} dial={dial} small />
                ))}
            </div>
            {children}
        </div>
    );
}

function Facts({ status, latest }: { status: Status | null; latest: Reading | null }) {
    const facts = [
        { name: 'Chip voltage', value: `${formatValue(valueOf(latest, 'ET-110_V'), 3)} V` },
        ...(status ? factsOf(status).filter(({ name }) => !CHECKED.has(name)) : []),
    ];

    return (
        <dl className="text-xs">
            {facts.map(({ name, value }) => (
                <div key={name} className="flex justify-between gap-2 border-t border-line py-1.5">
                    <dt className="text-muted">{name}</dt>
                    <dd className="text-right font-semibold">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

interface SummaryProps {
    device: string;
    status: Status | null;
    latest: Reading | null;
    nowMs: number;
}

function Summary({ device, status, latest, nowMs }: SummaryProps) {
    const facts = [
        { name: 'Status', value: status ? STATES[status.state] : '–', bad: status !== null && status.state !== 'ok' },
        { name: 'Problems', value: status?.problems.map(problemName).join(', ') || 'None reported' },
        { name: 'Board', value: device },
        { name: 'Latest reading', value: latest ? ago(nowMs - latest.utc_ms) : '–' },
    ];

    return (
        <div className="card flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
            <dl className="flex flex-wrap gap-x-10 gap-y-2">
                {facts.map(({ name, value, bad }) => (
                    <div key={name}>
                        <dt className="text-xs text-muted">{name}</dt>
                        <dd className={`font-semibold ${bad ? 'text-critical' : ''}`}>{value}</dd>
                    </div>
                ))}
            </dl>
            <div className="flex flex-wrap gap-3 text-sm">
                <Link
                    href={`/commands?device=${device}`}
                    className="rounded-md border border-axis px-4 py-2 font-medium"
                >
                    Send a command
                </Link>
                <Link href={`/readings?device=${device}`} className="button">
                    Charts for {device}
                </Link>
            </div>
        </div>
    );
}
