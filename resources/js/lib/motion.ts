import { useEffect, useState } from 'react';

import type { Reading, Readings } from './readings';
import { listen } from './streams';
import { upOf } from './tilt';
import type { Vector } from './tilt';

/** Without a movement for this long, the board's usual readings are newer. */
const STALE_MS = 3000;

/** How a board moves at this moment. */
export interface Motion {
    readings: Readings;
    /** Which direction in the device is up, or null if that is not known. */
    up: Vector | null;
}

/** A jolt hides gravity for a moment. The device is then still tilted about as it was. */
export function moved(before: Motion | null, readings: Readings): Motion {
    return { readings, up: upOf(readings) ?? before?.up ?? null };
}

/** Calls `show` with each movement of a board, and with null when they stop. Returns how to stop. */
export function followMotion(device: string, show: (motion: Motion | null) => void): () => void {
    let motion: Motion | null = null;
    let stale: ReturnType<typeof setTimeout> | undefined;

    const stop = listen(`/motion?device=${encodeURIComponent(device)}`, {
        hear: ({ data }) => {
            motion = moved(motion, JSON.parse(data) as Readings);
            show(motion);
            clearTimeout(stale);
            stale = setTimeout(() => {
                motion = null;
                show(null);
            }, STALE_MS);
        },
    });

    return () => {
        clearTimeout(stale);
        stop();
    };
}

/** The latest reading with the movement in it, and the tilt. */
export function during(latest: Reading | null, motion: Motion | null) {
    return {
        latest: latest && { ...latest, ...motion?.readings },
        tilt: motion ? motion.up : upOf(latest),
    };
}

/** The latest reading and tilt of a board, kept up to date while it moves. */
export function useMotion(device: string | null, latest: Reading | null) {
    const [motion, setMotion] = useState<Motion | null>(null);
    useEffect(() => {
        if (device === null) {
            return;
        }
        const stop = followMotion(device, setMotion);

        return () => {
            stop();
            setMotion(null);
        };
    }, [device]);

    return during(latest, motion);
}
