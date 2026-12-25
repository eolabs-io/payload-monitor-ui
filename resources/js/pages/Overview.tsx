import { Head, Link, usePoll } from '@inertiajs/react';

import AssemblyCard from '../components/AssemblyCard';
import BoardStatus from '../components/BoardStatus';
import Capsule from '../components/Capsule';
import Choices from '../components/Choices';
import Header from '../components/Header';
import { assembliesFor } from '../lib/device';
import type { Status } from '../lib/device';
import type { Reading } from '../lib/readings';
import { ago } from '../lib/time';

interface Props {
    user: { name: string };
    devices: { name: string; last_seen_ms: number }[];
    device: string | null;
    now_ms: number;
    status: Status | null;
    latest: Reading | null;
}

const POLL_MS = 5000;
const PAYLOAD = [
    { name: 'Mass', value: 'Up to 1,000 kg' },
    { name: 'Power', value: '1 kW' },
    { name: 'Data', value: 'Ethernet' },
    { name: 'Connection', value: 'Continuous, over Starlink' },
    { name: 'Volume', value: 'About 2.5 × 1.5 × 0.5 m' },
    { name: 'Time in orbit', value: 'Weeks, set by the payload’s needs' },
];

export default function Overview({ user, devices, device, now_ms, status, latest }: Props) {
    const lastSeen = devices.find((candidate) => candidate.name === device)?.last_seen_ms;
    usePoll(POLL_MS);

    return (
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 p-4">
            <Head title="Overview" />
            <Header user={user} device={device} current="overview" />

            <main className="grid grid-cols-1 gap-10">
                <section className="grid grid-cols-1 items-center gap-8 pt-4 lg:grid-cols-[3fr_2fr]">
                    <div>
                        <h1 className="text-3xl font-semibold text-balance sm:text-4xl">
                            Sensors that ride inside the payload
                        </h1>
                        <p className="mt-3 max-w-xl text-muted">
                            This device goes in the payload of{' '}
                            <Source url="https://www.spacex.com/starfall">Starfall</Source>, SpaceX’s capsule for
                            research and manufacturing in orbit. It measures the air, motion, magnetic field and light
                            around it, and the power its main chip uses.
                        </p>
                        <h2 className="mt-8 font-semibold">What the capsule gives a payload</h2>
                        <dl className="mt-3 grid gap-x-8 sm:grid-cols-2">
                            {PAYLOAD.map(({ name, value }) => (
                                <div key={name} className="border-t border-line py-2">
                                    <dt className="text-xs text-muted">{name}</dt>
                                    <dd>{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                    <figure>
                        <Capsule />
                        <figcaption className="mt-2 text-xs text-muted">
                            The capsule opened up, simplified. The size and place of the device in the payload are only
                            illustrative.
                        </figcaption>
                    </figure>
                </section>

                <section className="grid grid-cols-1 gap-4">
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                        <h2 className="text-xl font-semibold">What it measures now</h2>
                        {device !== null && devices.length > 1 && (
                            <Choices
                                label="Board"
                                choices={devices.map(({ name }) => ({ value: name, label: name }))}
                                chosen={device}
                                address={(value) => `/?device=${value}`}
                            />
                        )}
                        <LastHeard
                            device={device}
                            elapsedMs={lastSeen === undefined ? null : now_ms - lastSeen}
                            live={status !== null && status.state !== 'offline'}
                        />
                        {device !== null && (
                            <Link href={`/readings?device=${device}`} className="button text-sm sm:ml-auto">
                                Charts for {device}
                            </Link>
                        )}
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        {assembliesFor(latest).map((assembly) => (
                            <AssemblyCard key={assembly.id} assembly={assembly} latest={latest}>
                                {assembly.id === 'A1' && status && <BoardStatus status={status} />}
                            </AssemblyCard>
                        ))}
                    </div>
                </section>

                <p className="max-w-3xl pb-8 text-xs text-muted">
                    Capsule facts are from <Source url="https://www.spacex.com/starfall">SpaceX</Source>, read in
                    December 2026, except the volume, which is from{' '}
                    <Source url="https://gizmodo.com/how-to-watch-spacex-launch-its-secretive-starfall-capsule-2000775319">
                        Gizmodo
                    </Source>
                    . SpaceX offers vacuum and radiation to payloads that want them, but neither source says whether the
                    payload volume itself is kept warm or under pressure.
                </p>
            </main>
        </div>
    );
}

function LastHeard({ device, elapsedMs, live }: { device: string | null; elapsedMs: number | null; live: boolean }) {
    if (elapsedMs === null) {
        return <p className="text-sm text-muted">No board has sent anything yet. Values appear here when one does.</p>;
    }

    return (
        <p className="flex items-center gap-2 text-sm text-muted">
            <span
                className={`size-2 rounded-full ${live ? 'bg-[var(--series-3)]' : 'border border-muted'}`}
                aria-hidden="true"
            />
            {live ? 'Live' : 'Not live'} · {device} last heard from {ago(elapsedMs)}
        </p>
    );
}

function Source({ url, children }: { url: string; children: string }) {
    return (
        <a href={url} className="underline" target="_blank" rel="noreferrer">
            {children}
        </a>
    );
}
