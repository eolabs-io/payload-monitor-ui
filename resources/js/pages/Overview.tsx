import { Head, Link, usePoll } from '@inertiajs/react';

import AssemblyCard from '../components/AssemblyCard';
import BoardStatus from '../components/BoardStatus';
import Capsule from '../components/Capsule';
import Choices from '../components/Choices';
import Header from '../components/Header';
import NewTabLink from '../components/NewTabLink';
import { assembliesFor } from '../lib/device';
import type { Status } from '../lib/device';
import type { Reading } from '../lib/readings';
import { ago } from '../lib/time';

interface Props {
    user: { name: string } | null;
    devices: { name: string; last_seen_ms: number }[];
    device: string | null;
    now_ms: number;
    status: Status | null;
    latest: Reading | null;
}

const POLL_MS = 5000;
const OFFERS = [
    { name: 'Sampling', value: 'Configurable, every 1 s by default' },
    { name: 'Storage', value: 'HTTPS API, with microSD as backup' },
    { name: 'Time', value: 'UTC, within 50 ms at each sync' },
    { name: 'Network', value: 'Ethernet, with Wi-Fi as backup' },
    { name: 'Health', value: 'Names each sensor that fails' },
    { name: 'If a sensor fails', value: 'The others carry on; it is retried' },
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
                            <NewTabLink url="https://www.spacex.com/starfall">Starfall</NewTabLink>, SpaceX’s capsule
                            for research and manufacturing in orbit. It measures temperature, pressure, humidity,
                            motion, magnetic field, light and its main chip’s power use.
                        </p>
                        <h2 className="mt-8 font-semibold">What the device offers</h2>
                        <dl className="mt-3 grid gap-x-8 sm:grid-cols-2">
                            {OFFERS.map(({ name, value }) => (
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
                    The capsule drawing uses the payload volume given by{' '}
                    <NewTabLink url="https://gizmodo.com/how-to-watch-spacex-launch-its-secretive-starfall-capsule-2000775319">
                        Gizmodo
                    </NewTabLink>
                    , about 2.5 × 1.5 × 0.5 m, read in December 2026.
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
