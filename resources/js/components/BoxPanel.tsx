import { Link } from '@inertiajs/react';
import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

import { alertFor } from '../lib/boxes';
import type { Box } from '../lib/boxes';
import { factsOf } from '../lib/device';
import type { Assembly, Measurement, Status } from '../lib/device';
import { lightOf } from '../lib/instruments';
import { formatValue, valueOf } from '../lib/readings';
import type { Reading } from '../lib/readings';
import NewTabLink from './NewTabLink';
import { SpectrumPlot } from './Spectrum';

interface Props {
    box: Box;
    device: string | null;
    status: Status | null;
    latest: Reading | null;
    onClose: () => void;
}

/** Everything about one of the device's boards, at the side of the page. It keeps up with new readings. */
export default function BoxPanel({ box: { assembly, title, about }, device, status, latest, onClose }: Props) {
    const dialog = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const close = () => dialog.current?.close();

    // A modal dialog closes on Escape, keeps the focus inside and gives it back by itself.
    useEffect(() => {
        if (!dialog.current?.open) {
            dialog.current?.showModal();
        }
    }, []);

    return (
        <dialog
            ref={dialog}
            aria-labelledby={titleId}
            onClose={onClose}
            onClick={(event) => event.target === event.currentTarget && close()}
            className="fixed inset-y-3 right-3 left-auto m-0 h-auto max-h-none w-[min(540px,calc(100%-24px))] max-w-none overflow-hidden rounded-[14px] border border-line bg-surface dark:border-axis text-ink shadow-2xl backdrop:bg-black/30"
        >
            <div className="flex h-full flex-col">
                <header className="flex items-start gap-4 border-b border-grid p-6 pb-5">
                    <div className="min-w-0 flex-1">
                        <h2 id={titleId} className="text-xl leading-tight font-semibold">
                            {title}
                        </h2>
                        <p className="mt-1 text-sm text-muted">{about}</p>
                    </div>
                    <button
                        type="button"
                        aria-label="Close"
                        onClick={close}
                        className="-mt-2 -mr-3 grid size-11 shrink-0 cursor-pointer place-items-center"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            className="size-5"
                            stroke="currentColor"
                            strokeWidth={1.75}
                            aria-hidden
                        >
                            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                        </svg>
                    </button>
                </header>

                <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-6 overflow-y-auto overscroll-contain p-6">
                    <Detail assembly={assembly} status={status} latest={latest} />
                </div>

                <footer className="flex justify-end gap-3 border-t border-grid bg-page px-6 py-4 dark:border-axis dark:bg-group text-sm">
                    <button
                        type="button"
                        onClick={close}
                        className="min-h-11 cursor-pointer rounded-md border border-axis bg-surface px-4 font-medium"
                    >
                        Close
                    </button>
                    {device !== null && (
                        <Link href={`/readings?device=${device}`} className="button flex min-h-11 items-center">
                            Charts for {device}
                        </Link>
                    )}
                </footer>
            </div>
        </dialog>
    );
}

interface DetailProps {
    assembly: Assembly;
    status: Status | null;
    latest: Reading | null;
}

function Detail({ assembly, status, latest }: DetailProps) {
    const { id, note, chips } = assembly;
    const alert = alertFor(assembly, status);

    return (
        <>
            {alert && <p className="rounded-lg border border-critical px-4 py-3 text-sm text-critical">{alert}</p>}
            {id === 'A5' ? <LightDetail latest={latest} /> : <Measurements assembly={assembly} latest={latest} />}
            {id === 'A1' && status && <Facts title="Board health" facts={factsOf(status)} />}
            {note && <p className="text-sm text-muted">{note}</p>}
            {chips.length > 0 && <Part assembly={assembly} />}
        </>
    );
}

function Measurements({ assembly: { measurements }, latest }: { assembly: Assembly; latest: Reading | null }) {
    const titles = [...new Set(measurements.map(({ title }) => title))];

    return titles.map((title) => (
        <Values key={title} title={title} parts={measurements.filter((one) => one.title === title)} latest={latest} />
    ));
}

function Values({ title, parts, latest }: { title: string; parts: Measurement[]; latest: Reading | null }) {
    const [{ tag, unit }] = parts;
    const several = parts.length > 1;

    return (
        <Value title={title} tag={several ? tag.replace(/X$/, '') : tag} unit={unit}>
            {parts.map(({ name, label, decimals }) => (
                <span key={name} className={several ? 'mr-3' : undefined}>
                    {several && <span className="mr-1.5 text-xs font-normal text-muted">{label}</span>}
                    {formatValue(valueOf(latest, name), decimals)}
                </span>
            ))}
        </Value>
    );
}

function Value({ title, tag, unit, children }: { title: string; tag: string; unit: string; children: ReactNode }) {
    return (
        <div>
            <h3 className="flex justify-between gap-3 text-xs text-muted">
                <span>{title}</span>
                <span>{tag}</span>
            </h3>
            <p className="flex flex-wrap items-baseline gap-x-2 text-2xl font-semibold tabular-nums">
                {children}
                <span className="text-sm font-normal text-muted">{unit}</span>
            </p>
        </div>
    );
}

function LightDetail({ latest }: { latest: Reading | null }) {
    const { bands, clear } = lightOf(latest, {});

    return (
        <>
            <div>
                <h3 className="text-sm font-semibold">
                    Light by wavelength <span className="font-normal text-muted">counts, by nm</span>
                </h3>
                <SpectrumPlot bands={bands} />
            </div>
            <Value title="All visible light" tag="AT-109" unit="counts">
                {formatValue(clear.value, 1)}
            </Value>
            <Facts
                title="Each band, in counts"
                facts={bands.map(({ nm, value }) => ({ name: `${nm} nm`, value: formatValue(value, 1) }))}
            />
        </>
    );
}

function Facts({ title, facts }: { title: string; facts: { name: string; value: string }[] }) {
    return (
        <div>
            <h3 className="mb-2 text-sm font-semibold">{title}</h3>
            <dl className="grid grid-cols-1 gap-x-6 text-sm sm:grid-cols-2">
                {facts.map(({ name, value }) => (
                    <div key={name} className="flex justify-between gap-3 border-t border-grid py-2">
                        <dt className="text-muted">{name}</dt>
                        <dd className="text-right tabular-nums">{value}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

function Part({ assembly: { id, board, url, chips } }: { assembly: Assembly }) {
    return (
        <div className="rounded-[10px] border border-grid bg-page p-4 text-sm">
            <h3 className="mb-2 font-semibold">The part</h3>
            <dl>
                <div className="flex justify-between gap-4 py-1">
                    <dt className="text-muted">Board {id}</dt>
                    <dd>
                        <NewTabLink url={url}>{board}</NewTabLink>
                    </dd>
                </div>
                {chips.map(({ name, address }) => (
                    <div key={address} className="flex justify-between gap-4 py-1">
                        <dt className="text-muted">Chip and address</dt>
                        <dd>
                            {name} · {address}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}
