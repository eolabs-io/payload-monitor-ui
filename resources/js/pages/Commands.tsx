import { Head } from '@inertiajs/react';

import Choices from '../components/Choices';
import CommandPanel from '../components/Commands';
import Header from '../components/Header';
import type { Command, Firmware } from '../lib/commands';
import { ago } from '../lib/time';
import { useLiveUpdates } from '../lib/updates';

interface Props {
    user: { name: string } | null;
    devices: { name: string; last_seen_ms: number }[];
    device: string | null;
    now_ms: number;
    commands: Command[];
    firmware: Firmware | null;
    releases: string[];
}

export default function Commands({ user, devices, device, now_ms, commands, firmware, releases }: Props) {
    const lastSeen = devices.find((candidate) => candidate.name === device)?.last_seen_ms;
    useLiveUpdates(device);

    return (
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 p-4">
            <Head title="Commands" />
            <Header user={user} device={device} current="commands" />

            {device === null ? (
                <p className="card">
                    No board has sent anything yet. You can send commands to a board once it has been heard from.
                </p>
            ) : (
                <main className="grid grid-cols-1 gap-4">
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                        <Choices
                            label="Board"
                            choices={devices.map(({ name }) => ({ value: name, label: name }))}
                            chosen={device}
                            address={(value) => `/commands?device=${value}`}
                        />
                        <p className="text-muted">
                            A board collects its commands when it sends readings
                            {lastSeen !== undefined && ` · last heard from ${ago(now_ms - lastSeen)}`}
                        </p>
                    </div>
                    <CommandPanel
                        key={device}
                        device={device}
                        commands={commands}
                        firmware={firmware}
                        releases={releases}
                        canSend={user !== null}
                    />
                </main>
            )}
        </div>
    );
}
