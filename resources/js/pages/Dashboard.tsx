import { Head, usePoll } from '@inertiajs/react';
import { useState } from 'react';

import Choices from '../components/Choices';
import Commands from '../components/Commands';
import type { Command } from '../components/Commands';
import Header from '../components/Header';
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
            <Header user={user} device={device} current="readings" />

            {device === null ? (
                <p className="card">No board has sent anything yet. This page updates by itself when one does.</p>
            ) : (
                <>
                    <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm" aria-label="What to show">
                        <Choices
                            label="Period"
                            choices={RANGES}
                            chosen={range}
                            address={(value) => `/readings?device=${device}&range=${value}`}
                        />
                        <Choices
                            label="Board"
                            choices={devices.map(({ name }) => ({ value: name, label: name }))}
                            chosen={device}
                            address={(value) => `/readings?device=${value}&range=${range}`}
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
                                key={chart.series[0].name}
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
                        between them may be missing in longer periods. Light is in counts, which are not a unit of
                        light: compare a band with itself over time, not with other bands.
                    </p>
                    <ReadingsTable readings={readings} />
                    <Commands key={device} device={device} commands={commands} />
                </>
            )}
        </div>
    );
}
