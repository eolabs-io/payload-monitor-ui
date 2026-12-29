import { STILL } from '../lib/capsule';
import { LEVEL } from '../lib/tilt';
import { createDevice } from './device';

/** The level device as it lies in the drawing of the capsule. `scripts/draw-device.mjs` saves it. */
export function drawStill(): string {
    const canvas = document.createElement('canvas');
    createDevice(canvas, STILL).draw(LEVEL);

    return canvas.toDataURL('image/webp', 0.9);
}
