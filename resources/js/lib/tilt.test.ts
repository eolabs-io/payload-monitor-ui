import { expect, it } from 'vite-plus/test';

import { LEVEL, approach, degreesOf, isLevel, rotate, tiltText, upOf } from './tilt';
import type { Vector } from './tilt';

const reading = (x: number | null, y: number | null, z: number | null) => ({
    id: 'SF1-1',
    utc_ms: 0,
    'VT-105X_m/s2': x,
    'VT-105Y_m/s2': y,
    'VT-105Z_m/s2': z,
});
const close = (seen: Vector | null, wanted: Vector) => {
    expect(seen).not.toBeNull();
    wanted.forEach((value, index) => expect(seen?.[index]).toBeCloseTo(value, 6));
};

it('takes up from gravity, with the drawing’s second axis towards the viewer', () => {
    close(upOf(reading(0, 0, 9.81)), [0, 0, 1]);
    close(upOf(reading(9.81, 0, 0)), [1, 0, 0]);
    close(upOf(reading(0, 9.81, 0)), [0, -1, 0]);
    close(upOf(reading(0, 0, -9.81)), [0, 0, -1]);
});

it('does not know up without a whole reading, or when more or less than gravity pulls', () => {
    expect(upOf(null)).toBeNull();
    expect(upOf(reading(0, null, 9.81))).toBeNull();
    expect(upOf(reading(0, 0, 0))).toBeNull();
    expect(upOf(reading(0, 0, 7.7))).toBeNull();
    expect(upOf(reading(0, 0, 11.9))).toBeNull();
    expect(upOf(reading(0, 0, 8))).not.toBeNull();
    expect(upOf(reading(0, 0, 11.6))).not.toBeNull();
});

it('turns the device so that its own up points up', () => {
    const ups: Vector[] = [
        [0, 0, 1],
        [1, 0, 0],
        [0, -1, 0],
        [0.6, 0, 0.8],
        [0.48, 0.6, 0.64],
        [0, 0, -1],
    ];

    for (const up of ups) {
        close(rotate(up, up), [0, 0, 1]);
        expect(Math.hypot(...rotate([1, 2, 3], up))).toBeCloseTo(Math.hypot(1, 2, 3), 6);
    }
    close(rotate([1, 2, 3], LEVEL), [1, 2, 3]);
    close(rotate([1, 2, 3], [0, 0, -1]), [1, -2, -3]);
    // On its right side: what was right is up, and what was up is left.
    close(rotate([0, 0, 1], [1, 0, 0]), [-1, 0, 0]);
    close(rotate([0, 1, 0], [1, 0, 0]), [0, 1, 0]);
});

it('counts small tilts as level', () => {
    const at = (degrees: number): Vector => {
        const angle = (degrees * Math.PI) / 180;

        return [Math.sin(angle), 0, Math.cos(angle)];
    };

    expect(degreesOf(at(30))).toBeCloseTo(30, 6);
    expect(isLevel(at(1.9))).toBe(true);
    expect(isLevel(at(2.1))).toBe(false);
    expect(tiltText(at(1))).toBe('Level');
    expect(tiltText(at(29.7))).toBe('Tilted 30°');
    expect(tiltText(null)).toBe('Tilt not known');
});

it('moves smoothly along the arc to a new tilt', () => {
    // A thousandth of the way is left after a second, so half is left after a tenth.
    const half = approach(LEVEL, [1, 0, 0], 0.1);
    expect(degreesOf(half)).toBeCloseTo(90 * (1 - 0.001 ** 0.1), 6);
    expect(Math.hypot(...half)).toBeCloseTo(1, 6);
    close(approach([0.6, 0, 0.8], [0.6, 0, -0.8], 1000), [0.6, 0, -0.8]);
    close(approach([0, 0.6, 0.8], [0, -0.6, 0.8], 1000), [0, -0.6, 0.8]);
    close(approach([0.48, 0.6, 0.64], [0.6, -0.48, 0.64], 1000), [0.6, -0.48, 0.64]);
});

it.each<[Vector, Vector]>([
    [LEVEL, [1, 0, 0]],
    [LEVEL, [0, 0, -1]],
    [
        [1, 0, 0],
        [-1, 0, 0],
    ],
])('arrives from %j at %j', (from, target) => {
    let up = from;
    for (let step = 0; step < 200; step += 1) {
        up = approach(up, target, 1 / 60);
        expect(Math.hypot(...up)).toBeCloseTo(1, 6);
    }
    expect(up).toBe(target);
});
