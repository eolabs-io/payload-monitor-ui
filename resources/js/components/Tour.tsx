import { useRef } from 'react';
import type { ReactNode } from 'react';

import {
    BOARD_PARTS,
    CHAPTERS,
    LENGTH,
    PARTS,
    SENSOR_BOARDS,
    SIGNALS,
    STEPS,
    frameAt,
    progressOf,
    signalPath,
} from '../lib/tour';
import { useTour } from '../lib/useTour';
import type { Picture } from '../tour/scene';
import TourLabels from './TourLabels';
import TourSteps from './TourSteps';

type Frame = ReturnType<typeof frameAt>;

/** A film of how the device is built, drawn as it plays. */
export default function Tour() {
    const stage = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const { time, playing, picture, failed, width, toggle, seek, pause, dragging } = useTour(stage, canvas);
    const frame = frameAt(time);
    const [heading, caption] = frame.caption;

    return (
        <section aria-labelledby="tour-title">
            <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
                <div>
                    <h1 id="tour-title" className="text-3xl font-semibold text-balance sm:text-4xl">
                        Inside the payload monitor
                    </h1>
                    <p className="mt-3 max-w-md text-muted">
                        It reads every sensor once a second and reports to our server every ten.
                    </p>
                </div>
                <dl className="w-full text-sm sm:w-72">
                    <Fact name="Main board">NXP FRDM-RW612</Fact>
                    <Fact name="Parts shown">{`${frame.partsShown} of ${BOARD_PARTS.length}`}</Fact>
                    <Fact name="Sensor boards">{`${frame.boardsShown} of ${SENSOR_BOARDS.length}`}</Fact>
                </dl>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-x-2.5 gap-y-1 sm:grid-cols-6" role="group" aria-label="Chapters">
                {CHAPTERS.map((chapter) => {
                    const current = chapter === frame.chapter;

                    return (
                        <button
                            key={chapter.name}
                            type="button"
                            aria-current={current ? 'step' : undefined}
                            onClick={() => seek(chapter.from)}
                            className={`cursor-pointer py-2 text-left text-sm ${current ? 'font-semibold' : 'text-muted hover:text-ink'}`}
                        >
                            <span className="mb-1.5 block h-1 overflow-hidden rounded-full bg-grid">
                                <span
                                    className="block h-full bg-ink"
                                    style={{ width: `${progressOf(chapter, time) * 100}%` }}
                                />
                            </span>
                            {chapter.name}
                        </button>
                    );
                })}
            </div>

            <div
                ref={stage}
                className="well relative mt-1 aspect-7/4 cursor-grab touch-pan-y overflow-hidden bg-group! p-0! select-none active:cursor-grabbing"
                {...dragging}
            >
                <canvas
                    ref={canvas}
                    role="img"
                    aria-label="A 3D model of the main board and the five sensor boards that plug into it."
                    className="absolute inset-0 size-full"
                />
                {picture ? (
                    <>
                        <TourLabels pointers={picture.pointers} width={width} />
                        <p className="absolute bottom-4 left-4 hidden rounded-lg bg-surface px-3 py-1.5 text-xl leading-tight font-semibold sm:block">
                            <span className="block text-xs font-normal text-muted">{heading}</span>
                            {caption}
                        </p>
                        <View view={picture.view} />
                    </>
                ) : (
                    <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-muted">
                        {failed ? 'This browser could not show the 3D model.' : 'Loading the 3D model…'}
                    </p>
                )}
            </div>

            <p className="mt-2 text-sm font-semibold sm:hidden">
                {caption} <span className="font-normal text-muted">{heading}</span>
            </p>
            <div className="mt-3 flex items-center gap-4">
                <button type="button" className="button w-24" onClick={toggle}>
                    {playing ? 'Pause' : 'Play'}
                </button>
                <input
                    type="range"
                    className="h-10 min-w-0 flex-1 accent-(--series-1)"
                    aria-label="Position in the tour"
                    aria-valuetext={frame.chapter.name}
                    min={0}
                    max={LENGTH}
                    step={0.01}
                    value={time}
                    onChange={(event) => {
                        pause();
                        seek(event.target.valueAsNumber);
                    }}
                />
            </div>

            <figure className="card mt-3">
                <PanelTitle note={frame.chapter.step === null ? 'The whole loop' : STEPS[frame.chapter.step].name}>
                    How a reading travels
                </PanelTitle>
                <div className="mt-3 overflow-x-auto" tabIndex={0} role="group" aria-label="Drawing of the steps">
                    <TourSteps current={frame.chapter.step} time={time} />
                </div>
            </figure>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[1fr_1.25fr_1fr]">
                <PartPanel part={frame.part} />
                <div className="h-56 rounded-lg border border-line bg-[#0d0d0d] p-4 text-[#e8e8e8]">
                    <p className="flex justify-between gap-2 text-sm text-[#a0a0a0]">
                        USB console <span className="font-semibold text-white">Sample output</span>
                    </p>
                    <pre className="mt-2 overflow-x-auto font-mono text-[13px] leading-5.5">{frame.console}</pre>
                </div>
                <div className="card h-56">
                    <PanelTitle note="Illustration">Signals</PanelTitle>
                    <Signals live={frame.chapter.signals} time={time} />
                </div>
            </div>

            <p className="mt-3 max-w-3xl text-xs text-muted">
                Drag the boards to turn them. All six are drawn to one scale, with their named parts placed from the
                makers’ photos and drawings. Heights, the smallest parts and the copper lines are approximate, and the
                order of the boards along the cable is only an example.
            </p>
        </section>
    );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
    return (
        <div className="flex justify-between gap-4 border-b border-line py-1">
            <dt className="text-muted">{name}</dt>
            <dd className="font-semibold tabular-nums">{children}</dd>
        </div>
    );
}

function PanelTitle({ note, children }: { note: string; children: ReactNode }) {
    return (
        <p className="flex justify-between gap-2 text-sm text-muted">
            {children} <span className="font-semibold text-ink">{note}</span>
        </p>
    );
}

function View({ view: { turn, tilt, zoom } }: Pick<Picture, 'view'>) {
    return (
        <p className="absolute right-4 bottom-4 hidden rounded-lg bg-surface px-3 py-1.5 font-mono text-xs whitespace-pre text-muted md:block">
            {`Turn ${String(Math.round((turn + 720) % 360)).padStart(3)}°  Tilt ${Math.round(tilt)}°  Zoom ${zoom.toFixed(1)}×`}
        </p>
    );
}

function PartPanel({ part }: Pick<Frame, 'part'>) {
    const { id, name, job } = part
        ? PARTS[part]
        : {
              id: 'A1–A6',
              name: 'The whole device',
              job: 'One main board and five sensor boards, reporting to our server.',
          };

    return (
        <div className="card min-h-36 md:h-56">
            <PanelTitle note={id}>Part</PanelTitle>
            <p className="mt-2 text-2xl font-semibold">{name}</p>
            <p className="mt-1.5 text-muted">{job}</p>
        </div>
    );
}

function Signals({ live, time }: { live: Frame['chapter']['signals']; time: number }) {
    return (
        <ul className="mt-3 grid gap-3 text-sm">
            {SIGNALS.map(({ name, kind }) => {
                const on = live.includes(kind);

                return (
                    <li key={name} className={`flex items-center gap-3 ${on ? '' : 'text-muted'}`}>
                        <span className="w-20 flex-none">{name}</span>
                        <svg
                            viewBox="0 0 176 20"
                            preserveAspectRatio="none"
                            className="h-5 min-w-0 flex-1"
                            aria-hidden="true"
                        >
                            <path
                                d={signalPath(kind, time, on)}
                                fill="none"
                                stroke={on ? 'var(--series-1)' : 'var(--axis)'}
                                strokeWidth={1.6}
                            />
                        </svg>
                    </li>
                );
            })}
        </ul>
    );
}
