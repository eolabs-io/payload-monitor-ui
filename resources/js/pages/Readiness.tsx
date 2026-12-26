import { Head } from '@inertiajs/react';

import Checks from '../components/Checks';
import Choices from '../components/Choices';
import Header from '../components/Header';
import { restartCause } from '../lib/device';
import type { Status } from '../lib/device';
import { basicChecks, blockers, eventText, rangeText, valueText } from '../lib/readiness';
import type { Limit, LoggedEvent, Readiness as Judgement } from '../lib/readiness';
import type { Reading } from '../lib/readings';
import { ago, duration } from '../lib/time';
import { useLiveUpdates } from '../lib/updates';

interface Props {
    user: { name: string } | null;
    devices: { name: string; last_seen_ms: number }[];
    device: string | null;
    now_ms: number;
    status: Status | null;
    latest: Reading | null;
    readiness: Judgement;
    events: LoggedEvent[];
}

const STATES = { within: '✓ Within', outside: '✕ Outside', missing: '? Not known' };

export default function Readiness(props: Props) {
    const { user, devices, device, readiness, events } = props;
    const { limits } = readiness;
    useLiveUpdates(device);

    return (
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 p-4">
            <Head title="Go / no-go" />
            <Header user={user} device={device} current="readiness" />

            <main className="grid grid-cols-1 gap-6">
                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
                    <h1 className="text-2xl font-semibold">Go / no-go</h1>
                    {device !== null && devices.length > 1 && (
                        <Choices
                            label="Board"
                            choices={devices.map(({ name }) => ({ value: name, label: name }))}
                            chosen={device}
                            address={(value) => `/readiness?device=${value}`}
                        />
                    )}
                </div>

                <Verdict readiness={readiness} />

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
                    <section>
                        <h2 className="mb-3.5 font-semibold">Checks</h2>
                        <Checks checks={basicChecks(readiness)} />
                        <Facts {...props} />
                    </section>
                    <Limits limits={limits} />
                </div>

                <Log events={events} limits={limits} />
            </main>
        </div>
    );
}

function Facts({ devices, device, now_ms, status, latest }: Props) {
    const lastSeen = devices.find((candidate) => candidate.name === device)?.last_seen_ms;
    const facts = [
        { name: 'Board', value: device ?? 'None yet' },
        { name: 'Last heard from', value: lastSeen === undefined ? '–' : ago(now_ms - lastSeen) },
        { name: 'Latest reading', value: latest ? ago(now_ms - latest.utc_ms) : '–' },
        { name: 'Running for', value: typeof status?.uptime_s === 'number' ? duration(status.uptime_s * 1000) : '–' },
        { name: 'Cause of last restart', value: restartCause(status?.reset_causes) },
    ];

    return (
        <dl className="mt-6 text-xs">
            {facts.map(({ name, value }) => (
                <div key={name} className="flex justify-between gap-2 border-t border-line py-1.5">
                    <dt className="text-muted">{name}</dt>
                    <dd className="text-right font-semibold">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

function Verdict({ readiness }: { readiness: Judgement }) {
    const { go } = readiness;

    return (
        <section
            className={`card border-l-8 ${go ? 'border-l-[var(--series-3)]' : 'border-l-critical'}`}
            aria-label="Verdict"
        >
            <p className={`text-5xl font-semibold ${go ? 'text-[var(--series-3)]' : 'text-critical'}`}>
                {go ? 'GO' : 'NO-GO'}
            </p>
            <p className="mt-2">
                {go
                    ? 'Every check passes and every value is within its limits.'
                    : `In the way: ${blockers(readiness).join(', ')}.`}
            </p>
        </section>
    );
}

function Limits({ limits }: { limits: Limit[] }) {
    return (
        <section className="min-w-0">
            <h2 className="mb-2 font-semibold">Limits</h2>
            <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted">
                    <tr>
                        <th className="py-1.5 pr-3 font-normal">Value</th>
                        <th className="py-1.5 pr-3 font-normal">Now</th>
                        <th className="hidden py-1.5 pr-3 font-normal sm:table-cell">Limits</th>
                        <th className="py-1.5 font-normal">Result</th>
                    </tr>
                </thead>
                <tbody>
                    {limits.map((limit) => (
                        <tr key={limit.subject} className="border-t border-line align-top">
                            <th className="py-2 pr-3 font-semibold">
                                {limit.title}
                                <span className="block text-xs font-normal text-muted sm:hidden">
                                    {rangeText(limit)}
                                </span>
                            </th>
                            <td className="py-2 pr-3 tabular-nums">{valueText(limit)}</td>
                            <td className="hidden py-2 pr-3 text-muted sm:table-cell">{rangeText(limit)}</td>
                            <td
                                className={`py-2 whitespace-nowrap ${limit.state === 'within' ? '' : 'font-semibold text-critical'}`}
                            >
                                {STATES[limit.state]}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <p className="mt-3 text-xs text-muted">
                These limits are examples. Nobody has set any for a real payload yet.
            </p>
        </section>
    );
}

function Log({ events, limits }: { events: LoggedEvent[]; limits: Limit[] }) {
    return (
        <section className="card">
            <h2 className="font-semibold">Event log</h2>
            <p className="text-xs text-muted">
                Each time a value left its limits or came back, and each restart. The latest 20, in UTC.
            </p>
            {events.length === 0 ? (
                <p className="mt-3 text-sm">Nothing has happened yet.</p>
            ) : (
                <ol className="mt-3 text-sm">
                    {events.map((event) => (
                        <li key={event.id} className="flex flex-wrap gap-x-4 border-t border-line py-1.5">
                            <time className="text-muted tabular-nums" dateTime={new Date(event.utc_ms).toISOString()}>
                                {utcText(event.utc_ms)}
                            </time>
                            <span className={event.kind === 'within' ? '' : 'text-critical'}>
                                {eventText(event, limits)}
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}

const utcText = (utcMs: number) => new Date(utcMs).toISOString().slice(0, 19).replace('T', ' ');
