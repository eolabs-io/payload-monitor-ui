import { Head, Link, usePoll } from '@inertiajs/react';

import AssemblyCard from '../components/AssemblyCard';
import Capsule from '../components/Capsule';
import Choices from '../components/Choices';
import Header from '../components/Header';
import { assembliesFor, isLive } from '../lib/device';
import type { Reading } from '../lib/readings';
import { ago } from '../lib/time';

interface Props {
    user: { name: string };
    devices: { name: string; last_seen_ms: number }[];
    device: string | null;
    now_ms: number;
    latest: Reading | null;
}

const POLL_MS = 5000;
const CAPSULE = [
    { name: 'Size', value: '3.1 m wide, 0.75 m high' },
    { name: 'Payload space', value: 'About 2.5 × 1.5 × 0.5 m' },
    { name: 'Payload mass', value: 'Up to 1,000 kg' },
    { name: 'Return', value: 'Parachutes, then splashdown in the Pacific' },
];
const SOURCES = [
    {
        name: 'Spaceflight Now',
        url: 'https://spaceflightnow.com/2026/06/23/live-coverage-spacex-to-launch-reentry-capsule-demo-mission-called-starfall/',
    },
    {
        name: 'Gizmodo',
        url: 'https://gizmodo.com/how-to-watch-spacex-launch-its-secretive-starfall-capsule-2000775319',
    },
];

export default function Overview({ user, devices, device, now_ms, latest }: Props) {
    const lastSeen = devices.find((candidate) => candidate.name === device)?.last_seen_ms;
    usePoll(POLL_MS);

    return (
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 p-4">
            <Head title="Overview" />
            <Header user={user} device={device} current="overview" />

            <main className="grid grid-cols-1 gap-10">
                <section className="grid grid-cols-1 gap-4 pt-4">
                    <div className="max-w-2xl">
                        <h1 className="text-3xl font-semibold text-balance sm:text-4xl">
                            Sensors that ride inside the payload
                        </h1>
                        <p className="mt-3 text-muted">
                            This device goes in the payload of{' '}
                            <a
                                href="https://www.spacex.com/starfall"
                                className="underline"
                                target="_blank"
                                rel="noreferrer"
                            >
                                Starfall
                            </a>
                            , SpaceX’s capsule for bringing cargo back from space. It measures the air, motion and
                            magnetic field around it.
                        </p>
                    </div>
                    <figure className="max-w-2xl">
                        <Capsule />
                        <figcaption className="mt-2 text-xs text-muted">
                            A simplified side view, with the capsule to scale. The size and place of the device in the
                            payload are only illustrative.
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
                                address={(value) => `/overview?device=${value}`}
                            />
                        )}
                        <Status device={device} elapsedMs={lastSeen === undefined ? null : now_ms - lastSeen} />
                        {device !== null && (
                            <Link href={`/?device=${device}`} className="button text-sm sm:ml-auto">
                                Charts and commands for {device}
                            </Link>
                        )}
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                        {assembliesFor(latest).map((assembly) => (
                            <AssemblyCard key={assembly.id} assembly={assembly} latest={latest} />
                        ))}
                    </div>
                </section>

                <section className="max-w-3xl pb-8">
                    <h2 className="text-xl font-semibold">The capsule around it</h2>
                    <dl className="mt-3 text-sm">
                        {CAPSULE.map(({ name, value }) => (
                            <div key={name} className="grid gap-x-4 border-t border-line py-2 sm:grid-cols-[10rem_1fr]">
                                <dt className="text-muted">{name}</dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                    </dl>
                    <p className="mt-3 text-sm text-muted">
                        Press reports from June 2026, mostly based on FAA documents. They do not say whether the payload
                        space is pressurised, heated or powered. Sources:{' '}
                        {SOURCES.map(({ name, url }, index) => (
                            <span key={url}>
                                {index > 0 && ', '}
                                <a href={url} className="underline" target="_blank" rel="noreferrer">
                                    {name}
                                </a>
                            </span>
                        ))}
                        .
                    </p>
                </section>
            </main>
        </div>
    );
}

function Status({ device, elapsedMs }: { device: string | null; elapsedMs: number | null }) {
    if (elapsedMs === null) {
        return <p className="text-sm text-muted">No board has sent anything yet. Values appear here when one does.</p>;
    }
    const live = isLive(elapsedMs);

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
