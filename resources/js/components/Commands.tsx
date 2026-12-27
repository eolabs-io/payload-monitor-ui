import { Form, Link, usePage } from '@inertiajs/react';

import { describe, firmwareInWords, outcome } from '../lib/commands';
import type { Command, Firmware } from '../lib/commands';

interface Props {
    device: string;
    commands: Command[];
    firmware: Firmware | null;
    /** Versions newer than that, newest first. */
    releases: string[];
    /** The server refuses commands from anyone who is not logged in. */
    canSend: boolean;
}

export default function Commands({ device, commands, firmware, releases, canSend }: Props) {
    const { toast } = usePage().flash;

    return (
        <section className="grid gap-4 md:grid-cols-2">
            <Form
                action={`/devices/${device}/commands`}
                method="post"
                resetOnSuccess
                options={{ preserveScroll: true }}
                className="card grid content-start gap-4"
            >
                {({ errors, processing }) => (
                    <>
                        <h2 className="font-semibold">Send a command to {device}</h2>
                        <Interval
                            name="set_sample_interval_s"
                            label="Sample every"
                            error={errors.set_sample_interval_s}
                        />
                        <Interval name="set_send_interval_s" label="Send every" error={errors.set_send_interval_s} />
                        <label className="flex items-center gap-2">
                            <input type="checkbox" name="sample_now" className="size-4" />
                            Take one extra sample now
                        </label>
                        <ErrorText text={errors.sample_now} />
                        <div>
                            <label className="flex items-center gap-2">
                                <span className="w-28">Update to</span>
                                <select
                                    name="update_firmware"
                                    className="field max-w-32"
                                    disabled={releases.length === 0}
                                    aria-describedby="firmware"
                                    aria-invalid={errors.update_firmware !== undefined}
                                >
                                    <option value="">no change</option>
                                    {releases.map((version) => (
                                        <option key={version}>{version}</option>
                                    ))}
                                </select>
                            </label>
                            <p id="firmware" className="mt-1 text-sm text-muted">
                                {firmwareInWords(firmware)}
                                {firmware !== null && releases.length === 0 && ' There is nothing newer.'}
                            </p>
                            <ErrorText text={errors.update_firmware} />
                        </div>
                        <div>
                            <button
                                className="button disabled:cursor-not-allowed"
                                disabled={processing || !canSend}
                                aria-describedby={canSend ? undefined : 'why-not'}
                            >
                                Send command
                            </button>
                            {!canSend && (
                                <p id="why-not" className="mt-2 text-sm text-muted">
                                    Authentication required.{' '}
                                    <Link href="/login" className="text-ink underline">
                                        Log in
                                    </Link>
                                </p>
                            )}
                        </div>
                        {typeof toast === 'string' && <p role="status">{toast}</p>}
                    </>
                )}
            </Form>

            <div className="card">
                <h2 className="mb-2 font-semibold">Latest commands</h2>
                {commands.length === 0 && <p className="text-sm text-muted">None yet</p>}
                <ul className="divide-y divide-grid">
                    {commands.map((command) => (
                        <li key={command.id} className="flex justify-between gap-4 py-2 text-sm">
                            <span className="first-letter:uppercase">{describe(command)}</span>
                            <span className="text-right text-muted">{outcome(command)}</span>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}

function Interval({ name, label, error }: { name: string; label: string; error?: string }) {
    return (
        <div>
            <label className="flex items-center gap-2">
                <span className="w-28">{label}</span>
                <input
                    type="number"
                    name={name}
                    min={1}
                    max={3600}
                    placeholder="no change"
                    className="field max-w-32"
                    aria-invalid={error !== undefined}
                />
                seconds
            </label>
            <ErrorText text={error} />
        </div>
    );
}

export function ErrorText({ text }: { text?: string }) {
    return text ? (
        <p role="alert" className="mt-1 text-sm text-critical">
            {text}
        </p>
    ) : null;
}
