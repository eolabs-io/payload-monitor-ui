import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

import type { Device } from '../tour/device';
import { LIVE } from './capsule';
import { LEVEL, approach, isLevel } from './tilt';
import type { Vector } from './tilt';

/** The longest step between two pictures, so that nothing jumps after a pause of the browser. */
const LONGEST_STEP_S = 0.1;

async function loadDevice(canvas: HTMLCanvasElement): Promise<Device> {
    const { createDevice } = await import('../tour/device');

    return createDevice(canvas, LIVE);
}

/** The 3D code is large, so it loads only once a device is tilted. */
function useLoaded(canvas: RefObject<HTMLCanvasElement | null>, wanted: boolean): Device | null {
    const [device, setDevice] = useState<Device | null>(null);
    const [needed, setNeeded] = useState(wanted);
    if (wanted && !needed) {
        setNeeded(true);
    }
    useEffect(() => {
        if (!needed || !canvas.current) {
            return;
        }
        const loading = loadDevice(canvas.current);
        loading.then(setDevice, console.error);

        return () => {
            loading.then(
                (loaded) => loaded.dispose(),
                () => undefined,
            );
        };
    }, [canvas, needed]);

    return device;
}

/** Calls `show` with every tilt on the way from `from` to `goal`. Returns how to stop. */
function move(from: Vector, goal: Vector, show: (up: Vector) => void): () => void {
    const jump = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let up = from;
    let last = performance.now();
    let request = requestAnimationFrame(function step(now) {
        up = jump ? goal : approach(up, goal, Math.min(LONGEST_STEP_S, Math.max(0, now - last) / 1000));
        last = now;
        show(up);
        if (up !== goal) {
            request = requestAnimationFrame(step);
        }
    });

    return () => cancelAnimationFrame(request);
}

/** Draws the device on a canvas and tilts it towards `target`. It stays level until it can be drawn. */
export function useDevice(canvas: RefObject<HTMLCanvasElement | null>, target: Vector) {
    const goal = isLevel(target) ? LEVEL : target;
    const device = useLoaded(canvas, goal !== LEVEL);
    const [up, setUp] = useState(LEVEL);
    const shown = useRef(LEVEL);
    const [x, y, z] = goal;
    useEffect(() => {
        if (!device) {
            return;
        }

        return move(shown.current, [x, y, z], (next) => {
            shown.current = next;
            device.draw(next);
            setUp(next);
        });
    }, [device, x, y, z]);

    return { up, drawn: device !== null && !isLevel(up) };
}
