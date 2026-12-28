import * as THREE from 'three';

import { LINE, SENSOR_BOARDS } from '../lib/tour';
import type { PartName } from '../lib/tour';
import type { Model } from './mainBoard';
import {
    FONT,
    box,
    chip,
    contacts,
    disc,
    drawing,
    legs,
    place,
    plate,
    printed,
    roundedRectangle,
    slab,
} from './shapes';
import type { Paint, Paints } from './shapes';

/**
 * The five sensor boards. Positions are those of the drawings in docs/boards, where the board's corner is at
 * 10, 28 and 930 units are 130 mm.
 */
const MM_PER_UNIT = 130 / 930;
const CORNER = { x: 10, y: 28 };

type Point = [x: number, y: number];
type Small = [x: number, y: number, kind: 'resistor' | 'capacitor'];
type Word = [text: string, x: number, y: number, size: number, turn?: number];
type Extra = (
    group: THREE.Group,
    paints: Paints,
    at: (x: number, y: number, height?: number) => [number, number, number],
) => void;

interface Maker {
    face: number;
    copper: string;
    /** The metal round the mounting holes. */
    ring: string;
    pad: string;
    corner: number;
    plug: (paints: Paints) => Paint;
    cable: (paints: Paints) => Paint;
}

const SPARKFUN: Maker = {
    face: 0xb3202a,
    copper: '#981620',
    ring: '#b3202a',
    pad: '#d9dadb',
    corner: 0.8,
    plug: (paints) => paints.plastic,
    cable: (paints) => paints.white,
};
const ADAFRUIT: Maker = {
    face: 0x15181c,
    copper: '#1f252c',
    ring: '#d8ab55',
    pad: '#d8ab55',
    corner: 2.4,
    plug: (paints) => paints.cream,
    cable: (paints) => paints.cream,
};

interface Layout {
    maker: Maker;
    size: [width: number, depth: number];
    /** How far down the board its two cable sockets are. */
    sockets: number;
    holes: Point[];
    pads: Point[];
    chips: Point[];
    words: Word[];
    small: Small[];
    extra: Extra;
    /** Whether it lies the other way round, so that its terminals face the main board. */
    turned?: boolean;
}

const rowOf = (y: number, ...xs: number[]): Point[] => xs.map((x) => [x, y]);
const pinNames = (names: string[], y: number, size: number, step = 18, turn = 0, first = 56): Word[] =>
    names.map((name, index) => [name, first + index * step, y, size, turn]);
const UPRIGHT = -Math.PI / 2;

const LAYOUTS: Partial<Record<PartName, Layout>> = {
    environment: {
        maker: SPARKFUN,
        size: [25.4, 25.4],
        sockets: 120,
        holes: [
            [29, 47],
            [172, 47],
            [172, 190],
        ],
        pads: rowOf(199, 56, 74, 92, 110, 128, 146),
        chips: [[101, 118]],
        words: [
            ['BME280', 101, 50, 17],
            ['Temperature, humidity', 101, 68, 8.5],
            ['and pressure', 101, 79, 8.5],
            ...pinNames(['GND', '3V3', 'SDA', 'SCL', 'CS', 'ADR'], 181, 8, 18, UPRIGHT),
        ],
        small: [
            [74, 97, 'resistor'],
            [66, 140, 'resistor'],
            [76, 140, 'resistor'],
            [128, 108, 'capacitor'],
            [128, 122, 'capacitor'],
            [128, 135, 'capacitor'],
            [146, 157, 'resistor'],
        ],
        extra: (group, paints, at) => {
            slab(group, [2.6, 0.95, 2.6], paints.steel, at(101, 118), { radius: 0.15, bevel: 0.08 });
            disc(group, 0.2, 0.03, paints.hole, at(97, 114, 0.97)).castShadow = false;
        },
    },
    motion: {
        maker: SPARKFUN,
        size: [25.4, 25.4],
        sockets: 118.5,
        holes: [
            [29, 46],
            [173, 46],
            [29, 190],
            [173, 190],
        ],
        pads: [...rowOf(38, 56, 74, 92, 110, 128, 146), ...rowOf(199, 56, 74, 92, 110, 128, 146)],
        chips: [
            [101, 90],
            [101, 138],
        ],
        words: [
            ['ISM330DHCX', 55, 157, 9],
            ['MMC5983MA', 55, 168, 9],
            ...pinNames(['GND', '3V3', 'SDA', 'SCL', 'ACS', 'POCI'], 183, 7, 18, UPRIGHT),
            ...pinNames(['INT1', 'INT2', 'MINT', 'MCS', 'SDX', 'SCX'], 55, 7, 18, UPRIGHT),
        ],
        small: [
            [120, 88, 'capacitor'],
            [98, 112, 'capacitor'],
            [70, 138, 'resistor'],
            [80, 138, 'resistor'],
            [101, 162, 'resistor'],
            [150, 144, 'capacitor'],
            [160, 80, 'resistor'],
        ],
        extra: (group, paints, at) => {
            place(chip(paints, [3, 1, 3], { gap: 0.05 }), at(101, 90), group);
            place(chip(paints, [2.6, 0.9, 2.6], { gap: 0.05 }), at(101, 138), group);
        },
    },
    power: {
        maker: ADAFRUIT,
        size: [25.8, 20.2],
        sockets: 109.2,
        turned: true,
        holes: [
            [29.5, 45.5],
            [176.8, 45.5],
        ],
        pads: rowOf(155, 37.7, 56, 74.6, 93, 111.5, 130, 148.4, 167),
        chips: [[100, 128]],
        words: [
            ['VIN−', 52, 38, 8],
            ['VIN+', 150, 38, 8],
            ['INA228', 70, 118, 8],
            ...pinNames(['VIN', 'GND', 'SCL', 'SDA', 'VBUS', 'VIN−', 'VIN+', 'ALRT'], 143, 6.5, 18.45, 0, 37.7),
        ],
        small: [
            [56, 100, 'capacitor'],
            [66, 128, 'capacitor'],
            [136, 122, 'resistor'],
            [136, 134, 'resistor'],
        ],
        extra: (group, paints, at) => {
            box(group, [11.3, 8.6, 6.8], paints.terminal, at(101, 55));
            for (const x of [73.5, 99.4, 125]) {
                disc(group, 1.25, 0.3, paints.steel, at(x, 53.3, 8.7));
                box(group, [1.9, 0.1, 0.35], paints.black, at(x, 53.3, 8.84));
                box(group, [2.5, 2.8, 0.1], paints.hole, at(x, 30.5, 1.4));
            }
            place(chip(paints, [6, 0.7, 3.1], { gap: 0, text: ['R015'], size: 0.22 }), at(102.5, 93), group);
            box(group, [0.9, 0.72, 3.2], paints.tin, at(78.5, 93));
            box(group, [0.9, 0.72, 3.2], paints.tin, at(126.5, 93));
            const sensor = place(chip(paints, [3, 1, 3], { gap: 0.1 }), at(100, 128), group);
            legs(sensor, paints, { count: 5, span: 3, pitch: 0.5, facing: 'x', width: 0.25 });
        },
    },
    recorder: {
        maker: SPARKFUN,
        size: [25.4, 26.7],
        sockets: 119.6,
        holes: [
            [29, 48],
            [173, 48],
        ],
        pads: [...rowOf(173, 55, 73, 91, 109, 127, 145), ...rowOf(209, 73, 91, 109.5, 127.6)],
        chips: [[101, 118]],
        words: [
            ['OpenLog', 101, 60, 14],
            ['microSD card underneath', 101, 76, 7.5],
            ...pinNames(['GND', '3V3', 'SDA', 'SCL'], 191, 8, 18, 0, 73),
        ],
        small: [
            [60, 110, 'capacitor'],
            [60, 128, 'capacitor'],
            [141, 110, 'capacitor'],
            [141, 128, 'resistor'],
            [150, 60, 'resistor'],
            [52, 60, 'resistor'],
        ],
        extra: (group, paints, at) => {
            const controller = place(
                chip(paints, [7, 1.1, 7], { text: ['ATMEGA', '328P'], size: 0.16 }),
                at(100.6, 118),
                group,
            );
            contacts(controller, paints, { count: 8, pitch: 0.8, out: 4, length: 1 });
            box(group, [14, 1.6, 14.5], paints.steel, at(101, 94, -3.3));
            box(group, [11, 0.8, 15], paints.plastic, at(101, 72.5, -2.9));
        },
    },
    light: {
        maker: ADAFRUIT,
        size: [25.3, 17.7],
        sockets: 90.7,
        holes: [
            [28.5, 45.7],
            [174.3, 45.7],
            [28.5, 136.6],
            [174.3, 136.6],
        ],
        pads: rowOf(136, 55, 73, 91.5, 110, 128, 146),
        chips: [[101, 94]],
        words: [
            ['TCS3448', 62, 41, 11],
            ['Light sensor', 142, 41, 9],
            ...pinNames(['VIN', 'GND', 'SCL', 'SDA', 'GPIO', 'INT'], 124, 7, 18.2, 0, 55),
        ],
        small: [
            [62, 62, 'capacitor'],
            [76, 62, 'capacitor'],
            [62, 112, 'capacitor'],
            [130, 68, 'resistor'],
            [142, 68, 'resistor'],
            [138, 110, 'resistor'],
        ],
        extra: (group, paints, at) => {
            place(chip(paints, [3.4, 1.1, 3.2], { gap: 0.1 }), at(68, 88), group);
            place(chip(paints, [2.2, 0.9, 2], { gap: 0.1 }), at(134, 90), group);
            slab(group, [2.4, 1, 3.2], paints.white, at(101, 94), { bevel: 0.06 });
            disc(group, 0.6, 0.03, paints.hole, at(101, 97, 1.02)).castShadow = false;
            box(group, [4.4, 0.7, 2.7], paints.white, at(101, 40.4));
            box(group, [2.8, 0.06, 2], paints.lamp, at(101, 40.4, 0.7));
        },
    },
};

function drawFace({ maker, size: [width, depth], holes, pads, chips, words }: Layout): HTMLCanvasElement {
    const { canvas, pen } = drawing(1024, Math.round((1024 * depth) / width));
    const scale = 1024 / (width / MM_PER_UNIT);
    const X = (x: number) => (x - CORNER.x) * scale;
    const Y = (y: number) => (y - CORNER.y) * scale;
    const circle = ([x, y]: Point, radius: number, color: string) => {
        pen.fillStyle = color;
        pen.beginPath();
        pen.arc(X(x), Y(y), radius * scale, 0, 2 * Math.PI);
        pen.fill();
    };
    pen.fillStyle = `#${maker.face.toString(16).padStart(6, '0')}`;
    pen.fillRect(0, 0, canvas.width, canvas.height);

    pen.strokeStyle = maker.copper;
    pen.lineWidth = 1.4 * scale;
    pen.lineJoin = 'round';
    for (const [x, y] of chips) {
        for (let line = -3; line < 4; line++) {
            for (const end of [30, 172]) {
                pen.beginPath();
                pen.moveTo(X(x + line * 3), Y(y));
                pen.lineTo(X((x + end) / 2 + line * 3), Y(y + 16 + line * 4));
                pen.lineTo(X(end), Y(120 + line * 4));
                pen.stroke();
            }
        }
    }
    holes.forEach((hole) => circle(hole, 14.5, maker.ring));
    pads.forEach((pad) => {
        circle(pad, 6.4, maker.pad);
        circle(pad, 3.4, '#151515');
    });
    pen.fillStyle = '#fff';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    for (const [text, x, y, letters, turn = 0] of words) {
        pen.save();
        pen.translate(X(x), Y(y));
        pen.rotate(turn);
        pen.font = `700 ${letters * scale}px ${FONT}`;
        pen.fillText(text, 0, 0);
        pen.restore();
    }

    return canvas;
}

function addSocket(group: THREE.Group, paints: Paints, maker: Maker, side: number, width: number, z: number) {
    const x = side * (width / 2 - 2.5);
    slab(group, [4.6, 2.9, 6.3], maker.plug(paints), [x, 0, z], { radius: 0.2 });
    box(group, [0.1, 1.9, 4.9], paints.hole, [side * (width / 2 - 0.17), 0.5, z]);
    for (let pin = 0; pin < 4; pin++) {
        box(group, [1.4, 0.2, 0.35], paints.tin, [x - side * 2.9, 0.02, z + pin - 1.5]);
    }
    box(group, [3.4, 1.7, 4.7], maker.cable(paints), [side * (width / 2 + 0.9), 0.6, z]);
}

function buildSensorBoard(paints: Paints, layout: Layout): THREE.Group {
    const { maker, size, holes, small } = layout;
    const [width, depth] = size;
    const group = new THREE.Group();
    const at = (x: number, y: number, height = 0): [number, number, number] => [
        (x - CORNER.x) * MM_PER_UNIT - width / 2,
        height,
        (y - CORNER.y) * MM_PER_UNIT - depth / 2,
    ];
    const shape = roundedRectangle(width, depth, maker.corner);
    for (const [x, y] of holes) {
        const [across, , down] = at(x, y);
        const hole = new THREE.Path();
        hole.absarc(across, -down, 1.55, 0, 2 * Math.PI);
        shape.holes.push(hole);
    }
    plate(group, shape, paints.coating(maker.face), paints.glassFibre);

    const face = new THREE.ShapeGeometry(shape, 14);
    const { position, uv } = face.attributes;
    for (let index = 0; index < position.count; index++) {
        uv.setXY(index, position.getX(index) / width + 0.5, position.getY(index) / depth + 0.5);
    }
    printed(group, drawFace(layout), face, [0, 0.01, 0], { roughness: 0.45, envMapIntensity: 0.7 });

    const z = at(0, layout.sockets)[2];
    [-1, 1].forEach((side) => addSocket(group, paints, maker, side, width, z));
    for (const [x, y, kind] of small) {
        const [left, , down] = at(x, y);
        box(group, [1.02, 0.5, 0.82], kind === 'resistor' ? paints.black : paints.ceramic, [left, 0, down]);
        [-1, 1].forEach((side) => box(group, [0.37, 0.54, 0.87], paints.tin, [left + side * 0.66, 0, down]));
    }
    layout.extra(group, paints, at);

    return group;
}

/** A sensor board, and where a cable meets each of its ends when it is in its place. */
export interface SensorBoard extends Model {
    x: number;
    left: number;
    right: number;
    socketZ: number;
}

export function buildSensorBoards(paints: Paints): SensorBoard[] {
    return SENSOR_BOARDS.flatMap((name, index) => {
        const layout = LAYOUTS[name];
        if (!layout) {
            return [];
        }
        const group = buildSensorBoard(paints, layout);
        group.rotation.y = layout.turned ? Math.PI : 0;
        const x = (index - (SENSOR_BOARDS.length - 1) / 2) * LINE.step;
        const reach = layout.size[0] / 2 + 2.4;
        const socket = (layout.sockets - CORNER.y) * MM_PER_UNIT - layout.size[1] / 2;

        return {
            group,
            lift: 0,
            label: new THREE.Vector3(0, 3, 0),
            x,
            left: x - reach,
            right: x + reach,
            socketZ: LINE.z + (layout.turned ? -socket : socket),
        };
    });
}
