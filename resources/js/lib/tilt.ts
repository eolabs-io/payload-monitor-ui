import { valueOf } from './readings';
import type { Readings } from './readings';

/**
 * How the device is tilted, from the pull of gravity on its accelerometer (VT-105). That cannot tell which way it
 * faces: for that the magnetometer (XT-107) must first be lined up with it, on the real board.
 */

/** In the drawing's directions: to the right, towards the viewer, up. */
export type Vector = [x: number, y: number, z: number];

export const LEVEL: Vector = [0, 0, 1];

const GRAVITY = 9.81;
/** With more or less than this part of gravity too much or too little, the device is being moved, or falls freely. */
const TOLERANCE = 0.2;
/** Less than this may be the table, or the sensor. */
const LEVEL_DEGREES = 2;
/** How fast the drawing follows: the part of the way left after a second. */
const LEFT_AFTER_1_S = 0.001;
/** In radians. */
const ARRIVED = 0.002;

/**
 * Which direction in the device is up, or null if that is not known. We take the sensor's X to be the device's right,
 * its Y the way from the viewer and its Z up. No maker's page says so: check it when the board is here.
 */
export function upOf(readings: Readings | null): Vector | null {
    const [x, y, z] = ['X', 'Y', 'Z'].map((axis) => valueOf(readings, `VT-105${axis}_m/s2`));
    if (x === null || y === null || z === null) {
        return null;
    }
    const pull = Math.hypot(x, y, z);

    return Math.abs(pull / GRAVITY - 1) > TOLERANCE ? null : [x / pull, -y / pull, z / pull];
}

export const degreesOf = ([x, y, z]: Vector) => (Math.atan2(Math.hypot(x, y), z) * 180) / Math.PI;

export const isLevel = (up: Vector) => degreesOf(up) < LEVEL_DEGREES;

export function tiltText(up: Vector | null): string {
    if (up === null) {
        return 'Tilt not known';
    }

    return isLevel(up) ? 'Level' : `Tilted ${Math.round(degreesOf(up))}°`;
}

/** Turns a point of the level device the shortest way that brings `up` upright. */
export function rotate([x, y, z]: Vector, [ux, uy, uz]: Vector): Vector {
    if (uz < -0.999999) {
        return [x, -y, -z];
    }
    // Rodrigues' formula around the axis (uy, -ux, 0), whose length is the sine of the angle.
    const along = (uy * x - ux * y) / (1 + uz);

    return [x * uz - ux * z + uy * along, y * uz - uy * z - ux * along, z * uz + uy * y + ux * x];
}

/** The part of `vector` at right angles to `to`, which has length 1. */
function beside(vector: Vector, to: Vector): Vector {
    const shared = vector[0] * to[0] + vector[1] * to[1] + vector[2] * to[2];

    return [vector[0] - shared * to[0], vector[1] - shared * to[1], vector[2] - shared * to[2]];
}

/** A step of `seconds` along the arc from one tilt to another. */
export function approach(from: Vector, to: Vector, seconds: number): Vector {
    let way = beside(to, from);
    const angle = Math.atan2(Math.hypot(...way), from[0] * to[0] + from[1] * to[1] + from[2] * to[2]);
    if (angle < ARRIVED) {
        return to;
    }
    if (Math.PI - angle < ARRIVED) {
        // To the opposite, every way is as short.
        way = beside(Math.abs(from[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], from);
    }
    const step = angle * (1 - LEFT_AFTER_1_S ** seconds);
    const [ahead, across] = [Math.cos(step), Math.sin(step) / Math.hypot(...way)];

    return [from[0] * ahead + way[0] * across, from[1] * ahead + way[1] * across, from[2] * ahead + way[2] * across];
}
