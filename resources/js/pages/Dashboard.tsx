import { Head, Link, usePoll } from '@inertiajs/react';
import { useState } from 'react';

import Commands from '../components/Commands';
import type { Command } from '../components/Commands';
import LineChart from '../components/LineChart';
import ReadingsTable from '../components/ReadingsTable';
import { chartsFor } from '../lib/readings';
import type { Reading } from '../lib/readings';
import { ago } from '../lib/time';

interface Props {
    user: { name: string };
    devices: { name: string; last_seen_ms: number }[];
    device: string | null;
    range: string;
    now_ms: number;
    from_ms: number;
    latest: Reading | null;
    readings: Reading[];
    commands: Command[];
}

const POLL_MS = 5000;
const RANGES = [
    { value: 'five_minutes', label: '5 min' },
    { value: 'hour', label: '1 hour' },
    { value: 'day', label: '24 hours' },
    { value: 'week', label: '7 days' },
];

export default function Dashboard(props: Props) {
    const { user, devices, device, range, now_ms, from_ms, latest, readings, commands } = props;
    const [pointedId, setPointedId] = useState<string>();
    const pointed = readings.find((reading) => reading.id === pointedId);
    const lastSeen = devices.find((candidate) => candidate.name === device)?.last_seen_ms;
    usePoll(POLL_MS);

    return (
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 p-4">
            <Head title="Readings" />
            <header className="flex items-center justify-between gap-4">
                <h1 className="text-xl font-semibold">Starfall</h1>
                <div className="flex items-center gap-4 text-sm">
                    <span className="text-muted">{user.name}</span>
                    <Link href="/logout" method="post" as="button" className="cursor-pointer underline">
                        Log out
                    </Link>
                </div>
            </header>

            {device === null ? (
                <p className="card">No board has sent anything yet. This page updates by itself when one does.</p>
            ) : (
                <>
                    <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm" aria-label="What to show">
                        <Choices
                            label="Period"
                            choices={RANGES}
                            chosen={range}
                            address={(value) => `/?device=${device}&range=${value}`}
                        />
                        <Choices
                            label="Board"
                            choices={devices.map(({ name }) => ({ value: name, label: name }))}
                            chosen={device}
                            address={(value) => `/?device=${value}&range=${range}`}
                        />
                        <p className="text-muted">
                            {pointed
                                ? `Values at ${new Date(pointed.utc_ms).toLocaleString()}`
                                : `Latest values${latest ? `, taken ${ago(now_ms - latest.utc_ms)}` : ''}`}
                            {lastSeen !== undefined && ` · board last heard from ${ago(now_ms - lastSeen)}`}
                        </p>
                    </nav>

                    <main className="grid gap-4 md:grid-cols-2">
                        {chartsFor(readings).map((chart) => (
                            <LineChart
                                key={chart.tag}
                                chart={chart}
                                readings={readings}
                                latest={latest}
                                fromMs={from_ms}
                                toMs={now_ms}
                                pointed={pointed}
                                onPoint={(reading) => setPointedId(reading?.id)}
                            />
                        ))}
                    </main>
                    <p className="text-xs text-muted">
                        Charts and table show at most about 300 readings, spread evenly over the period. Short peaks
                        between them may be missing in longer periods.
                    </p>
                    <ReadingsTable readings={readings} />
                    <Commands key={device} device={device} commands={commands} />
                </>
            )}
        </div>
    );
}

interface ChoicesProps {
    label: string;
    choices: { value: string; label: string }[];
    chosen: string;
    address: (value: string) => string;
}

function Choices({ label, choices, chosen, address }: ChoicesProps) {
    return (
        <div role="group" aria-label={label} className="flex rounded-md border border-line bg-surface p-0.5">
            {choices.map((choice) => (
                <Link
                    key={choice.value}
                    href={address(choice.value)}
                    preserveScroll
                    preserveState
                    aria-current={choice.value === chosen ? 'true' : undefined}
                    className="rounded px-3 py-1 text-muted aria-[current]:bg-ink aria-[current]:text-page"
                >
                    {choice.label}
                </Link>
            ))}
        </div>
    );
}
