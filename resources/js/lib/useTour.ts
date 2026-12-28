import { useEffect, useRef, useState } from 'react';
import type { PointerEvent, RefObject } from 'react';

import type { Picture, Scene } from '../tour/scene';
import type { Drag } from '../tour/staging';
import { LENGTH, SPEED, wrap } from './tour';

/** Shown instead of movement to people who asked their system for less of it: the whole device. */
const STILL = 10.5;
/** The longest step between two pictures, so that the story does not jump after a pause of the browser. */
const LONGEST_STEP_MS = 100;

const wantsStillness = () =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Whether an element is on the screen. */
function useOnScreen(element: RefObject<HTMLElement | null>): boolean {
    const [onScreen, setOnScreen] = useState(false);
    useEffect(() => {
        if (!element.current) {
            return;
        }
        const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
        observer.observe(element.current);

        return () => observer.disconnect();
    }, [element]);

    return onScreen;
}

/** The 3D code is large, so it loads after the page. */
async function loadScene(canvas: HTMLCanvasElement): Promise<Scene> {
    const { createScene } = await import('../tour/scene');

    return createScene(canvas);
}

function useScene(canvas: RefObject<HTMLCanvasElement | null>) {
    const [scene, setScene] = useState<Scene | null>(null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        if (!canvas.current) {
            return;
        }
        const loading = loadScene(canvas.current);
        loading.then(setScene, (error: unknown) => {
            console.error(error);
            setFailed(true);
        });

        return () => {
            loading.then(
                (loaded) => loaded.dispose(),
                () => undefined,
            );
        };
    }, [canvas]);

    return { scene, failed };
}

function useWidth(element: RefObject<HTMLElement | null>): number {
    const [width, setWidth] = useState(0);
    useEffect(() => {
        if (!element.current) {
            return;
        }
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(element.current);

        return () => observer.disconnect();
    }, [element]);

    return width;
}

/** What the scene looks like at a time. */
function usePicture(scene: Scene | null, width: number, time: number, drag: Drag): Picture | null {
    const [picture, setPicture] = useState<Picture | null>(null);
    useEffect(() => {
        if (scene) {
            setPicture(scene.draw(width, time, drag));
        }
    }, [scene, width, time, drag]);

    return picture;
}

/** Moves the story on while `running`. */
function useClock(running: boolean, advance: (seconds: number) => void) {
    const latest = useRef(advance);
    useEffect(() => {
        latest.current = advance;
    });
    useEffect(() => {
        if (!running) {
            return;
        }
        let last = performance.now();
        let request = requestAnimationFrame(function step(now) {
            latest.current(Math.min(LONGEST_STEP_MS, Math.max(0, now - last)) / 1000);
            last = now;
            request = requestAnimationFrame(step);
        });

        return () => cancelAnimationFrame(request);
    }, [running]);
}

const UNTURNED: Drag = { turn: 0, tilt: 0 };

/** Dragging turns the boards. */
function useDrag(onStart: () => void) {
    const [drag, setDrag] = useState(UNTURNED);
    const grabbed = useRef<(Drag & { x: number; y: number }) | null>(null);
    const release = () => {
        grabbed.current = null;
    };

    return {
        drag,
        straighten: () => setDrag(UNTURNED),
        dragging: {
            onPointerDown: (event: PointerEvent<HTMLElement>) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                grabbed.current = { x: event.clientX, y: event.clientY, ...drag };
                onStart();
            },
            onPointerMove: ({ clientX, clientY }: PointerEvent<HTMLElement>) => {
                if (grabbed.current) {
                    const { x, y, turn, tilt } = grabbed.current;
                    setDrag({ turn: turn - (clientX - x) * 0.4, tilt: tilt + (clientY - y) * 0.25 });
                }
            },
            onPointerUp: release,
            onPointerCancel: release,
        },
    };
}

/** Plays the tour on a canvas that fills `stage`. */
export function useTour(stage: RefObject<HTMLElement | null>, canvas: RefObject<HTMLCanvasElement | null>) {
    const [still] = useState(wantsStillness);
    const [time, setTime] = useState(still ? STILL : 0);
    const [playing, setPlaying] = useState(!still);
    const { scene, failed } = useScene(canvas);
    const width = useWidth(stage);
    const pause = () => setPlaying(false);
    const { drag, straighten, dragging } = useDrag(pause);
    const onScreen = useOnScreen(stage);

    useClock(playing && onScreen && scene !== null, (seconds) => setTime(wrap(time + seconds * SPEED)));
    const picture = usePicture(scene, width, time, drag);

    return {
        time,
        playing,
        picture,
        failed,
        width,
        pause,
        dragging,
        toggle: () => {
            straighten();
            setPlaying(!playing);
        },
        seek: (to: number) => setTime(Math.min(to, LENGTH - 0.01)),
    };
}
