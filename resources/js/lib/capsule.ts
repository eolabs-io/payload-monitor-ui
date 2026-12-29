import { rotate } from './tilt';
import type { Vector } from './tilt';
import { LINE, PARTS, SENSOR_BOARDS } from './tour';

/** How the capsule and the device in it are drawn. The 3D models are looked at in the same way. */

export type Spot = [x: number, y: number];

export const TURN = (25 * Math.PI) / 180;
/** How far the view looks down on the capsule: a flat circle appears this much squashed. */
export const TILT = 0.3;
export const CENTRE = 195;
const UNITS_PER_M = 120;
/** The height in the drawing of the payload volume's floor. */
const FLOOR = 236;

/** From metres to the drawing: to the right, towards the viewer and up from the middle of the volume's floor. */
export function project([x, y, z]: Vector): Spot {
    const across = x * Math.cos(TURN) - y * Math.sin(TURN);
    const towards = x * Math.sin(TURN) + y * Math.cos(TURN);
    const drop = towards * TILT - z * Math.sqrt(1 - TILT ** 2);

    return [CENTRE + across * UNITS_PER_M, FLOOR + drop * UNITS_PER_M];
}

/** The payload volume, in metres. It turns with the device around its middle. */
export const VOLUME = { width: 2.5, depth: 1.5, height: 0.5 };

function turned([x, y, z]: Vector, up: Vector): Vector {
    const middle = VOLUME.height / 2;
    const [right, near, high] = rotate([x, y, z - middle], up);

    return [right, near, high + middle];
}

const CORNERS: Spot[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
];

const pathOf = (spots: Spot[]) => `M${spots.map((spot) => spot.map((value) => value.toFixed(1)).join(' ')).join('L')}`;

/** The edges of the payload volume. */
export function volumeAt(up: Vector): string {
    const [floor, top] = [0, VOLUME.height].map((z) =>
        CORNERS.map(([i, j]) => project(turned([(i * VOLUME.width) / 2, (j * VOLUME.depth) / 2, z], up))),
    );

    return `${pathOf(floor)}Z${pathOf(top)}Z${floor.map((spot, index) => pathOf([spot, top[index]])).join('')}`;
}

/** How large the 3D models are in the drawing. They are in millimetres: to the right, up and towards the viewer. */
export const UNITS_PER_MM = 1.3;
const M_PER_MM = UNITS_PER_MM / UNITS_PER_M;
const MIDDLE_Z = -30;
/** What the device turns around, in the models' millimetres. */
export const PIVOT: Vector = [0, VOLUME.height / 2 / M_PER_MM, MIDDLE_Z];

const fromModel = ([x, y, z]: Vector): Vector => [x * M_PER_MM, (z - MIDDLE_Z) * M_PER_MM, y * M_PER_MM];

/** Where a point of the models is in the drawing. */
export const modelAt = (point: Vector, up: Vector): Spot => project(turned(fromModel(point), up));

/** A picture of the models: its size in the drawing, and the point in its middle. */
export interface Frame {
    width: number;
    height: number;
    middle: Vector;
}

/** The saved picture of the level device, and the live one, with room for it to turn. */
export const STILL: Frame = { width: 320, height: 130, middle: [0, 0, MIDDLE_Z] };
export const LIVE: Frame = { width: 300, height: 300, middle: PIVOT };

/** The left top corner of a frame in the drawing. */
export function cornerOf({ width, height, middle }: Frame): Spot {
    const [x, y] = project(fromModel(middle));

    return [x - width / 2, y - height / 2];
}

interface Board {
    id: string;
    middle: Vector;
    size: [width: number, depth: number];
    /** The point its name's line starts from, and how far up the name is. */
    from: Vector;
    rise: number;
}

const BOARDS: Board[] = [
    ...SENSOR_BOARDS.map((name, index): Board => {
        const middle: Vector = [(index - (SENSOR_BOARDS.length - 1) / 2) * LINE.step, 0, LINE.z];

        return { id: PARTS[name].id, middle, size: [26, 26], from: middle, rise: 30 };
    }),
    // Its name is below it, clear of the others.
    { id: 'A1', middle: [0, 0, 0], size: [130, 54.8], from: [-20, 0, 27], rise: -34 },
];

/** Where each board is, and its name with a line to it. */
export function boardsAt(up: Vector) {
    return BOARDS.map(({ id, middle: [x, y, z], size: [width, depth], from, rise }) => {
        const corners = CORNERS.map(([i, j]) => modelAt([x + (i * width) / 2, y, z + (j * depth) / 2], up));
        const [nameX, start] = modelAt(from, up);
        const nameY = start - rise;

        return {
            id,
            area: `${pathOf(corners)}Z`,
            x: nameX,
            y: nameY,
            line: `M${nameX} ${start}V${nameY + (rise > 0 ? 4 : -12)}`,
        };
    });
}
