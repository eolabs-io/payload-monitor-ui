import { LINE, PARTS, SENSOR_BOARDS } from './tour';

/** How the capsule and the device in it are drawn. The picture of the device is made with the same view. */

type Point = [x: number, y: number, z: number];

export const TURN = (25 * Math.PI) / 180;
/** How far the view looks down on the capsule: a flat circle appears this much squashed. */
export const TILT = 0.3;
export const CENTRE = 195;
const UNITS_PER_M = 120;

/** Metres to drawing units, for something whose own origin is at height `level` of the drawing. */
export function project([x, y, z]: Point, level: number): [x: number, y: number] {
    const across = x * Math.cos(TURN) - y * Math.sin(TURN);
    const towards = x * Math.sin(TURN) + y * Math.cos(TURN);
    const drop = towards * TILT - z * Math.sqrt(1 - TILT ** 2);

    return [CENTRE + across * UNITS_PER_M, level + drop * UNITS_PER_M];
}

/** The payload volume, in metres, and the height in the drawing of its floor. */
export const VOLUME = { width: 2.5, depth: 1.5, height: 0.5, level: 236 };

/** The picture's size in drawing units, how large the boards are in it, and what is in its middle. */
export const PICTURE = { width: 320, height: 130, unitsPerMm: 1.3, middleZ: -30 };
export const PICTURE_AT = { x: CENTRE - PICTURE.width / 2, y: VOLUME.level - PICTURE.height / 2 };

/** From the millimetres of the 3D models, whose Z axis points at the viewer, to the drawing. */
function onDevice(x: number, z: number) {
    const metres = PICTURE.unitsPerMm / UNITS_PER_M;

    return project([x * metres, (z - PICTURE.middleZ) * metres, 0], VOLUME.level);
}

/** Each board's name, and the line from it to the board. */
export const LABELS = [
    // Its front edge, left of the middle.
    { id: 'A1', from: onDevice(-20, 27), rise: -34 },
    ...SENSOR_BOARDS.map((name, index) => ({
        id: PARTS[name].id,
        from: onDevice((index - (SENSOR_BOARDS.length - 1) / 2) * LINE.step, LINE.z),
        rise: 30,
    })),
].map(({ id, from: [x, y], rise }) => ({ id, x, y: y - rise, line: `M${x} ${y}V${y - rise + (rise > 0 ? 4 : -12)}` }));
