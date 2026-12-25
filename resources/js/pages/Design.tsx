import { Head } from '@inertiajs/react';

import Header from '../components/Header';
import NewTabLink from '../components/NewTabLink';
import Wiring from '../components/Wiring';
import { FIRST_LETTERS, INSTRUMENTS, SECOND_LETTERS, chipRows } from '../lib/design';

interface Props {
    user: { name: string } | null;
    device: string | null;
}

/** Stands in until there is a photo of the complete system. NXP refuses scripted downloads, so it is not kept here. */
const PICTURE = 'https://www.nxp.com/assets/images/en/dev-board-image/FRDM-RW612-FRONT.jpg?imwidth=600';
const EXAMPLE = [
    { part: 'V', meaning: 'What it measures: motion' },
    { part: 'T', meaning: 'What it does: transmits' },
    { part: '105', meaning: 'Which one it is' },
    { part: 'X', meaning: 'Which direction, if it has several' },
];

export default function Design({ user, device }: Props) {
    return (
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 p-4">
            <Head title="Design" />
            <Header user={user} device={device} current="design" />

            <main className="grid grid-cols-1 gap-12 pt-4 pb-8">
                <div>
                    <h1 className="text-3xl font-semibold text-balance sm:text-4xl">How the device is made</h1>
                    <p className="mt-3 max-w-2xl text-muted">
                        Six boards on one set of four wires. Between them they hold twelve instruments, and each has a
                        tag that is the same in the code, the log, the drawings and on these pages.
                    </p>
                </div>

                <section>
                    <h2 className="text-xl font-semibold">The complete system</h2>
                    <figure className="mt-4 max-w-2xl">
                        <img
                            src={PICTURE}
                            alt="The front of the main board, an NXP FRDM-RW612, by itself."
                            width={640}
                            height={360}
                            referrerPolicy="no-referrer"
                            className="h-auto w-full rounded-lg border border-line bg-white"
                        />
                        <figcaption className="mt-2 text-xs text-muted">
                            Placeholder: NXP’s stock photo of the main board, <code>A1</code>. A picture of the complete
                            system goes here once it is built.
                        </figcaption>
                    </figure>
                </section>

                <section>
                    <h2 className="text-xl font-semibold">Instruments</h2>
                    <p className="mt-1 max-w-2xl text-sm text-muted">
                        Tags follow ANSI/ISA-5.1, the standard for instrument drawings. A plain circle is a separate
                        instrument mounted in the field.
                    </p>
                    <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 text-center sm:grid-cols-4 lg:grid-cols-6">
                        {INSTRUMENTS.map(({ tag, name, unit }) => (
                            <li key={tag} className="flex flex-col items-center">
                                <Balloon tag={tag} />
                                <span className="mt-2 text-sm">{name}</span>
                                <span className="text-sm text-muted">{unit}</span>
                            </li>
                        ))}
                    </ul>
                </section>

                <section>
                    <h2 className="text-xl font-semibold">Reading a tag</h2>
                    <p className="mt-1 text-sm text-muted">
                        For example, <strong className="font-semibold text-ink">VT-105X</strong> is acceleration in the
                        X direction.
                    </p>
                    <dl className="card mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4" aria-label="The parts of VT-105X">
                        {EXAMPLE.map(({ part, meaning }) => (
                            <div key={part}>
                                <dt className="text-3xl font-semibold">{part}</dt>
                                <dd className="mt-1 text-sm text-muted">{meaning}</dd>
                            </div>
                        ))}
                    </dl>
                    <div className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-[2fr_1fr]">
                        <Letters title="First letter: what it measures" letters={FIRST_LETTERS} columns />
                        <div>
                            <Letters title="Second letter: what it does" letters={SECOND_LETTERS} />
                            <p className="mt-6 text-sm text-muted">
                                A tag belongs to the job, not the part, so a replacement part keeps it. Numbers are
                                never reused.
                            </p>
                        </div>
                    </div>
                </section>

                <section>
                    <h2 className="text-xl font-semibold">Wiring</h2>
                    <p className="mt-1 max-w-2xl text-sm text-muted">
                        The boards share one I2C bus: two wires for power, one for data (SDA) and one for timing (SCL).
                        Qwiic cables carry all four. <code>A</code> means an assembly, as in IEEE 315.
                    </p>
                    <figure className="card mt-4">
                        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Wiring drawing">
                            <Wiring />
                        </div>
                        <figcaption className="mt-3 text-xs text-muted">
                            A dot is a connection; wires that cross without one do not touch. <code>A6</code> is also
                            wired in place of jumper JP9 on <code>A1</code>, so that the main chip’s supply flows
                            through it.
                        </figcaption>
                    </figure>
                    <h3 className="mt-8 font-semibold">Addresses on the bus</h3>
                    <p className="mt-1 max-w-2xl text-sm text-muted">
                        Every chip answers to its own address, which is how the main board can talk to one at a time.
                    </p>
                    <div className="mt-3 overflow-x-auto">
                        <table className="w-full text-left text-sm whitespace-nowrap">
                            <thead className="text-xs text-muted">
                                <tr>
                                    {['Address', 'Chip', 'Instruments', 'Assembly', 'Board'].map((name) => (
                                        <th key={name} className="py-2 pr-6 font-medium">
                                            {name}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {chipRows().map(({ assembly, board, url, chip, address, tags }) => (
                                    <tr key={address} className="border-t border-line">
                                        <td className="py-2 pr-6 tabular-nums">{address}</td>
                                        <td className="py-2 pr-6">{chip}</td>
                                        <td className="py-2 pr-6">{tags.join(', ')}</td>
                                        <td className="py-2 pr-6">{assembly}</td>
                                        <td className="py-2 pr-6">
                                            <NewTabLink url={url}>{board}</NewTabLink>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </div>
    );
}

function Balloon({ tag }: { tag: string }) {
    const [letters, number] = tag.split('-');

    return (
        <span className="grid size-18 content-center rounded-full border-[1.5px] border-ink leading-tight">
            <span className="font-semibold">{letters}</span>
            <span className="text-sm">{number}</span>
        </span>
    );
}

interface LettersProps {
    title: string;
    letters: { letter: string; meaning: string }[];
    columns?: boolean;
}

function Letters({ title, letters, columns = false }: LettersProps) {
    return (
        <div>
            <h3 className="text-sm font-semibold">{title}</h3>
            <dl className={`mt-2 text-sm ${columns ? 'sm:columns-2 sm:gap-x-10' : ''}`}>
                {letters.map(({ letter, meaning }) => (
                    <div key={letter} className="flex break-inside-avoid gap-4 border-t border-line py-1.5">
                        <dt className="w-4 font-semibold">{letter}</dt>
                        <dd>{meaning}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}
