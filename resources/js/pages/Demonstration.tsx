import { Head } from '@inertiajs/react';
import { useState } from 'react';

import BarButton from '../components/BarButton';
import DemonstrationStage from '../components/DemonstrationStage';
import Fact from '../components/Fact';
import Header from '../components/Header';
import NewTabLink from '../components/NewTabLink';
import { DEMONSTRATIONS, REQUIREMENTS_URL } from '../lib/demonstrations';

interface Props {
    user: { name: string } | null;
    device: string | null;
}

export default function Demonstration({ user, device }: Props) {
    const [shown, setShown] = useState(DEMONSTRATIONS[0]);
    const recorded = DEMONSTRATIONS.filter(({ recording }) => recording !== null).length;

    return (
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 p-4">
            <Head title="Demonstration" />
            <Header user={user} device={device} current="demonstration" />

            <main className="pt-4 pb-8">
                <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
                    <div>
                        <h1 className="text-3xl font-semibold text-balance sm:text-4xl">See the real board do it</h1>
                        <p className="mt-3 max-w-md text-muted">
                            Each recording shows the screen, with the board itself in the corner.
                        </p>
                    </div>
                    <dl className="w-full text-sm sm:w-72">
                        <Fact name="Recorded">{`${recorded} of ${DEMONSTRATIONS.length}`}</Fact>
                        <Fact name="Recorded on">{shown.recording?.date ?? 'Not yet'}</Fact>
                        <Fact name="Firmware">{shown.recording?.firmware ?? '–'}</Fact>
                    </dl>
                </div>

                <div
                    className="mt-6 grid grid-cols-3 gap-x-2.5 gap-y-1 sm:grid-cols-6"
                    role="group"
                    aria-label="Demonstrations"
                >
                    {DEMONSTRATIONS.map((demonstration) => {
                        const current = demonstration === shown;

                        return (
                            <BarButton
                                key={demonstration.name}
                                name={demonstration.name}
                                current={current ? 'true' : undefined}
                                filled={current ? 1 : 0}
                                onClick={() => setShown(demonstration)}
                            />
                        );
                    })}
                </div>

                <section className="mt-1" aria-label={shown.name}>
                    <DemonstrationStage demonstration={shown} />
                    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[1.25fr_1fr_1fr]">
                        <div className="card">
                            <p className="text-sm text-muted">What we say</p>
                            <h2 className="mt-2 text-2xl font-semibold text-balance">{shown.claim}</h2>
                            <p className="mt-2 text-sm text-muted">
                                Requirement {shown.requirement} in{' '}
                                <NewTabLink url={REQUIREMENTS_URL}>the firmware’s list</NewTabLink>
                            </p>
                        </div>
                        <Panel title="What we do">{shown.action}</Panel>
                        <Panel title="What should happen">{shown.expected}</Panel>
                    </div>
                </section>
            </main>
        </div>
    );
}

function Panel({ title, children }: { title: string; children: string }) {
    return (
        <div className="card">
            <h3 className="text-sm text-muted">{title}</h3>
            <p className="mt-2">{children}</p>
        </div>
    );
}
