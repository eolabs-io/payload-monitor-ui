import * as THREE from 'three';

import { MM_PER_PIXEL, across, along } from '../lib/tour';
import type { PartName } from '../lib/tour';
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
    solid,
} from './shapes';
import type { Paint, Paints } from './shapes';

/**
 * The main board, an NXP FRDM-RW612. Every position is in pixels of NXP's photo of its front, where the
 * board's corner is at 212, 180 and it is 980 by 413 pixels.
 */
const PHOTO = { left: 212, top: 180, width: 980, height: 413 };
const MM = 1 / MM_PER_PIXEL;

/** Something that can be lifted off a board or pointed at. */
export interface Model {
    group: THREE.Group;
    /** How far it lifts, in millimetres. */
    lift: number;
    /** The point a label points at, from the group's origin. */
    label: THREE.Vector3;
}

function header(paints: Paints, columns: number, rows: number, width: number, depth: number) {
    const group = new THREE.Group();
    slab(group, [width, 8.5, depth], paints.connector, [0, 0, 0], { radius: 0.3, bevel: 0.12 });
    for (let column = 0; column < columns; column++) {
        for (let row = 0; row < rows; row++) {
            const x = ((column - (columns - 1) / 2) * width) / columns;
            const z = ((row - (rows - 1) / 2) * depth) / rows;
            box(group, [1.25, 0.06, 1.25], paints.hole, [x, 8.5, z]).castShadow = false;
            box(group, [0.6, 1.2, 0.6], paints.gold, [x, -1.2, z]);
        }
    }

    return group;
}

function usbPort(paints: Paints) {
    const group = new THREE.Group();
    const shell = roundedRectangle(9, 3.2, 1.5);
    shell.holes.push(roundedRectangle(8.2, 2.4, 1.15));
    const geometry = new THREE.ExtrudeGeometry(shell, { depth: 9.4, bevelEnabled: false, curveSegments: 10 });
    geometry.rotateY(-Math.PI / 2);
    solid(group, geometry, paints.steel, [4.7, 1.7, 0]);
    box(group, [0.3, 2.4, 8.2], paints.black, [2, 0.5, 0]);
    box(group, [5.6, 0.65, 6.4], paints.black, [-1.2, 1.37, 0]);
    for (const side of [-1, 1]) {
        box(group, [2, 1, 0.5], paints.steel, [2, -0.8, side * 4.5]);
    }

    return group;
}

function ethernetPort(paints: Paints) {
    const group = new THREE.Group();
    const [width, height, depth] = [15.4, 13, 16.7];
    const front = -width / 2;
    box(group, [width, 0.4, depth], paints.steel, [0, 0, 0]);
    box(group, [width, 0.4, depth], paints.steel, [0, height - 0.4, 0]);
    box(group, [9, height - 0.8, depth - 0.8], paints.plastic, [3, 0.4, 0]);
    box(group, [0.5, 2, depth - 6], paints.plastic, [front + 0.5, 0.4, 0]);
    for (const side of [-1, 1]) {
        box(group, [width, height, 0.4], paints.steel, [0, 0, side * (depth / 2 - 0.2)]);
        box(group, [0.5, height - 0.8, 2.6], paints.plastic, [front + 0.5, 0.4, side * (depth / 2 - 1.7)]);
        box(group, [1.2, 2, 0.4], paints.steel, [2, -1.6, (side * depth) / 2]);
    }
    for (let contact = 0; contact < 8; contact++) {
        box(group, [5, 0.25, 0.45], paints.gold, [-3.8, 3, (contact - 3.5) * 1.05]);
    }
    box(group, [0.2, 1.5, 2.2], paints.greenLight, [front + 0.2, height - 2.4, -5.6]);
    box(group, [0.2, 1.5, 2.2], paints.amberLight, [front + 0.2, height - 2.4, 5.6]);

    return group;
}

/** Two pins, which a jumper can join. */
function pins(paints: Paints) {
    const group = new THREE.Group();
    box(group, [5, 2.4, 2.5], paints.connector, [0, 0, 0]);
    for (const x of [-1.27, 1.27]) {
        box(group, [0.6, 7, 0.6], paints.gold, [x, -0.8, 0]);
    }

    return group;
}

function jumperCap(paints: Paints) {
    const cap = new THREE.Group();
    slab(cap, [5, 5.6, 2.5], paints.plastic, [0, 2.5, 0], { radius: 0.25, bevel: 0.12 });
    for (const x of [-1.27, 1.27]) {
        box(cap, [0.9, 0.05, 0.9], paints.gold, [x, 8.1, 0]);
    }

    return cap;
}

function pmod(paints: Paints) {
    const group = new THREE.Group();
    slab(group, [15.9, 5.2, 8.7], paints.connector, [0, 0, 4.6], { radius: 0.25, bevel: 0.12 });
    for (let column = 0; column < 6; column++) {
        const x = (column - 2.5) * 2.54;
        for (const row of [0, 1]) {
            const [length, reach] = row === 0 ? [2.2, -2] : [4.8, -4.6];
            box(group, [1.3, 1.3, 0.06], paints.hole, [x, 0.6 + row * 2.5, 8.95]);
            box(group, [0.6, 0.6, length], paints.gold, [x, 1 + row * 2.5, reach + length / 2]);
            box(group, [0.6, row === 0 ? 2.3 : 4.8, 0.6], paints.gold, [x, -1, reach]);
        }
    }

    return group;
}

function button(paints: Paints) {
    const group = new THREE.Group();
    box(group, [4, 2, 3.6], paints.steel, [0, 0, 0]);
    box(group, [3.6, 0.5, 3.2], paints.plastic, [0, 2, 0]);
    slab(group, [1.9, 1, 2.6], paints.white, [0, 2.3, 0], { radius: 0.85 });

    return group;
}

function standOff(paints: Paints) {
    const group = new THREE.Group();
    disc(group, 3.3, 0.05, paints.gold, [0, 0.03, 0], 40);
    disc(group, 3.05, 2.4, paints.nylon, [0, 1.2, 0], 6);
    disc(group, 2.9, 11, paints.nylon, [0, -7.1, 0], 6);

    return group;
}

/** The connector for a debugger: an open box of pins. */
function debugConnector(paints: Paints) {
    const group = new THREE.Group();
    const [width, height, depth] = [5.4, 8.5, 12.6];
    box(group, [width, 1.6, depth], paints.connector, [0, 0, 0]);
    for (const side of [-1, 1]) {
        box(group, [0.8, height, depth], paints.connector, [side * (width / 2 - 0.4), 0, 0]);
        box(group, [width, height, 0.8], paints.connector, [0, 0, side * (depth / 2 - 0.4)]);
        for (let pin = 0; pin < 5; pin++) {
            box(group, [0.4, 6, 0.4], paints.gold, [side * 0.64, 1, (pin - 1.4) * 1.27]);
        }
    }

    return group;
}

/** A small white block with round things on it, from the bottom up. */
function block(
    paints: Paints,
    [width, height]: [number, number],
    rounds: [radius: number, height: number, y: number, paint: Paint][],
) {
    const group = new THREE.Group();
    box(group, [width, height, width], paints.white, [0, 0, 0]);
    rounds.forEach(([radius, tall, y, paint]) => disc(group, radius, tall, paint, [0, y, 0]));

    return group;
}

const antennaConnector = (paints: Paints) =>
    block(
        paints,
        [3, 0.8],
        [
            [1, 1.3, 1.1, paints.gold],
            [0.7, 0.05, 1.76, paints.hole],
        ],
    );

const statusLight = (paints: Paints) => block(paints, [2.8, 1], [[0.95, 0.1, 1.03, paints.status]]);

function legged(paints: Paints, body: THREE.Group, options: Parameters<typeof legs>[2]) {
    legs(body, paints, options);

    return body;
}

function mainChip(paints: Paints) {
    const group = chip(paints, [9.1, 1.1, 9.1], {
        paint: paints.mainChip,
        text: ['RW612', 'NXP'],
        ink: '#fff',
        size: 0.23,
    });
    contacts(group, paints, { count: 16, pitch: 0.5, out: 4.55, length: 0.3 });

    return group;
}

function mikrobus(paints: Paints) {
    const group = new THREE.Group();
    for (const side of [-1, 1]) {
        place(header(paints, 1, 8, 3.5, 21.4), [side * 11.6, 0, 0], group);
    }

    return group;
}

interface Placed {
    at: [x: number, y: number];
    build: (paints: Paints) => THREE.Group;
    lift: number;
    /** Where its label points, in millimetres from its middle. */
    label: [x: number, y: number, z: number];
}

const PARTS: Partial<Record<PartName, Placed>> = {
    usb: { at: [221, 268], build: usbPort, lift: 17, label: [0, 3.4, 0] },
    ethernet: { at: [234, 404], build: ethernetPort, lift: 20, label: [0, 13, 0] },
    debug: {
        at: [493, 300],
        build: (paints) => chip(paints, [7, 0.9, 7.2], { text: ['LPC55S69', 'NXP'], size: 0.17 }),
        lift: 15,
        label: [0, 1.1, 0],
    },
    jumper: { at: [657, 507], build: pins, lift: 16, label: [0, 8, 0] },
    supply: {
        at: [644, 452],
        build: (paints) =>
            legged(paints, chip(paints, [2, 0.9, 2.2], { gap: 0.2 }), {
                count: 3,
                span: 2,
                pitch: 0.7,
                facing: 'z',
                width: 0.35,
            }),
        lift: 7,
        label: [0, 1.2, 0],
    },
    temperature: {
        at: [346, 270],
        build: (paints) =>
            legged(paints, chip(paints, [4.3, 1.35, 3.1], { text: ['P3T1755'], size: 0.19, gap: 0.2 }), {
                count: 4,
                span: 3.1,
                pitch: 1,
                facing: 'z',
            }),
        lift: 15,
        label: [0, 1.6, 0],
    },
    header: { at: [425, 211], build: (paints) => header(paints, 10, 2, 27.2, 5.6), lift: 16, label: [0, 8.6, 0] },
    mikrobus: { at: [851, 265], build: mikrobus, lift: 16, label: [11.6, 8.6, 0] },
    pmod: { at: [774, 588], build: pmod, lift: 14, label: [0, 5.3, 4.6] },
    cpu: { at: [930, 442], build: mainChip, lift: 18, label: [0, 1.3, 0] },
    ram: {
        at: [870, 545],
        build: (paints) =>
            legged(paints, chip(paints, [3.9, 1.4, 4.8], { text: ['PSRAM'], gap: 0.2 }), {
                count: 4,
                span: 3.9,
                pitch: 1.2,
                facing: 'x',
            }),
        lift: 15,
        label: [0, 1.7, 0],
    },
    flash: {
        at: [980, 551],
        build: (paints) =>
            legged(paints, chip(paints, [10.2, 2.2, 8], { text: ['FLASH', '64 MB'], size: 0.15, gap: 0.2 }), {
                count: 8,
                span: 8,
                pitch: 1.27,
                facing: 'z',
                width: 0.45,
            }),
        lift: 15,
        label: [0, 2.5, 0],
    },
    transformer: {
        at: [383, 421],
        build: (paints) =>
            legged(paints, chip(paints, [6.4, 2.4, 13], { text: ['BOURNS', 'PT61017'], size: 0.16, gap: 0.2 }), {
                count: 8,
                span: 6.4,
                pitch: 1.27,
                facing: 'x',
                width: 0.5,
            }),
        lift: 17,
        label: [0, 2.7, 0],
    },
    ethernetChip: {
        at: [501, 426],
        build: (paints) => chip(paints, [5.4, 0.9, 5.4], { text: ['KSZ8081'], size: 0.18 }),
        lift: 15,
        label: [0, 1.1, 0],
    },
    antenna: { at: [1130, 355], build: () => new THREE.Group(), lift: 0, label: [0, 0.3, 0] },
};

/** Parts without a label: they stay where they are. */
function addFixedParts(board: THREE.Group, paints: Paints) {
    const add = (x: number, y: number, item: THREE.Group) => place(item, [across(x), 0, along(y)], board);
    add(221, 528, usbPort(paints));
    add(615, 211, header(paints, 8, 2, 21.8, 5.6));
    add(479, 563, header(paints, 8, 2, 22.1, 5.6));
    add(636, 563, header(paints, 6, 2, 16.2, 5.6));
    add(665, 308, debugConnector(paints));
    add(620, 394, pins(paints)).add(jumperCap(paints));
    add(575, 303, pins(paints));
    add(403, 266, pins(paints)).rotation.y = Math.PI / 2;
    add(424, 347, pins(paints));
    add(1057, 468, antennaConnector(paints));
    add(996, 271, statusLight(paints));
    for (const [x, y] of [
        [298, 208],
        [1050, 208],
        [369, 563],
        [1052, 563],
    ]) {
        add(x, y, standOff(paints));
    }
    for (const [x, y] of [
        [233, 202],
        [998, 202],
        [1057, 516],
    ]) {
        add(x, y, button(paints));
    }
    const blocks: [x: number, y: number, width: number, depth: number, paint: Paint][] = [
        [434, 272, 2.6, 3.2, paints.gold],
        [848, 474, 1.8, 3.4, paints.gold],
        [905, 382, 1.9, 1.5, paints.steel],
        [356, 484, 1.6, 1.4, paints.chip],
        [322, 508, 2, 2, paints.chip],
        [408, 501, 1.5, 1.7, paints.chip],
        [1042, 411, 1, 1, paints.chip],
        [997, 454, 1.2, 1.2, paints.chip],
        [789, 502, 2.6, 1.6, paints.chip],
        [578, 368, 1.8, 1.4, paints.chip],
        [624, 450, 1.9, 2.6, paints.connector],
        [876, 408, 1.7, 2.4, paints.chip],
        [876, 440, 1.7, 2.4, paints.chip],
        [606, 440, 1.5, 3.4, paints.chip],
        [314, 303, 3.4, 1.5, paints.chip],
    ];
    for (const [x, y, width, depth, paint] of blocks) {
        slab(board, [width, 1, depth], paint, [across(x), 0, along(y)], { radius: 0.1, bevel: 0.08 });
    }
    const shieldClips = [
        [832, 363, 2, 0.6],
        [822, 370, 0.5, 2.4],
        [958, 363, 8, 0.6],
        [1034, 373, 0.5, 3],
        [1034, 433, 0.5, 3],
        [1034, 484, 0.5, 3],
        [1018, 495, 4, 0.6],
        [838, 495, 4, 0.6],
        [822, 484, 0.5, 3],
        [822, 428, 0.5, 4],
        [870, 363, 2, 0.6],
        [905, 495, 2, 0.6],
    ];
    for (const [x, y, width, depth] of shieldClips) {
        box(board, [width, 0.5, depth], paints.tin, [across(x), 0, along(y)]);
    }
}

type Area = [left: number, top: number, right: number, bottom: number];

/** Where the photo shows many small resistors and capacitors, and what lies between them. */
const CROWDED: Area[] = [
    [270, 240, 325, 325],
    [262, 470, 345, 582],
    [395, 240, 465, 262],
    [378, 290, 460, 340],
    [430, 340, 580, 372],
    [520, 240, 560, 340],
    [545, 240, 640, 295],
    [540, 320, 640, 375],
    [455, 378, 540, 400],
    [543, 385, 585, 470],
    [475, 462, 552, 474],
    [590, 400, 640, 480],
    [640, 430, 690, 490],
    [395, 480, 455, 530],
    [565, 500, 600, 525],
    [690, 280, 745, 460],
    [805, 300, 900, 360],
    [805, 370, 895, 505],
    [900, 368, 1030, 405],
    [975, 405, 1030, 490],
    [900, 480, 960, 505],
    [1035, 380, 1075, 455],
    [1025, 505, 1040, 535],
    [820, 505, 850, 520],
    [895, 510, 935, 585],
    [955, 215, 985, 285],
    [1015, 250, 1045, 285],
    [690, 460, 745, 480],
    [262, 190, 275, 230],
];
const TAKEN: Area[] = [
    [467, 273, 520, 328],
    [480, 405, 522, 447],
    [334, 250, 358, 290],
    [350, 370, 415, 474],
    [897, 411, 965, 474],
    [645, 260, 685, 355],
    [850, 526, 890, 565],
    [940, 512, 1020, 590],
    [750, 180, 777, 346],
    [925, 180, 952, 346],
    [322, 190, 697, 234],
    [395, 540, 697, 586],
    [600, 382, 640, 406],
    [637, 495, 677, 520],
    [634, 440, 654, 464],
    [272, 185, 325, 232],
    [340, 535, 398, 590],
    [325, 315, 347, 337],
    [555, 292, 596, 314],
    [390, 245, 416, 288],
    [404, 336, 446, 358],
    [726, 375, 750, 440],
    [310, 496, 334, 520],
    [342, 476, 368, 492],
    [398, 490, 418, 512],
    [838, 458, 858, 490],
    [893, 375, 918, 389],
    [866, 395, 886, 455],
    [1033, 455, 1080, 600],
    [980, 255, 1012, 285],
    [718, 180, 736, 200],
    [422, 258, 446, 286],
    [596, 425, 616, 455],
    [298, 295, 330, 312],
    [614, 438, 634, 464],
    [985, 445, 1008, 463],
];

/** Numbers from 0 to 1 that look random but are the same each time. */
function randomFrom(seed: number) {
    let state = seed;

    return () => {
        state = (state * 16_807) % 2_147_483_647;

        return state / 2_147_483_647;
    };
}

interface Speck {
    x: number;
    y: number;
    big: boolean;
    capacitor: boolean;
}

const within = ([left, top, right, bottom]: Area, x: number, y: number) =>
    x > left - 7 && x < right + 7 && y > top - 5 && y < bottom + 5;

const touch = (one: Speck, other: Speck) =>
    Math.hypot(other.x - one.x, (other.y - one.y) * 1.1) < (one.big || other.big ? 13 : 9.5);

/** Candidates in rows across an area, with gaps. */
function rowsOf([left, top, right, bottom]: Area, random: () => number): Speck[] {
    const specks: Speck[] = [];
    for (let y = top + 6; y <= bottom - 3; y += 11.5) {
        for (let x = left + 6; x <= right - 4;) {
            const speck = { x, y, big: random() > 0.86, capacitor: random() > 0.5 };
            if (random() > 0.2) {
                specks.push(speck);
            }
            x += speck.big ? 18 : 13;
        }
    }

    return specks;
}

export function scatterSpecks(): Speck[] {
    const random = randomFrom(7);
    const specks: Speck[] = [];
    for (const speck of CROWDED.flatMap((area) => rowsOf(area, random))) {
        const taken = TAKEN.some((area) => within(area, speck.x, speck.y));
        if (!taken && !specks.some((other) => touch(speck, other))) {
            specks.push(speck);
        }
    }

    return specks;
}

/** Hundreds of tiny parts, drawn in three goes. */
function addSpecks(board: THREE.Group, paints: Paints) {
    const specks = scatterSpecks();
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const instanced = (paint: Paint, count: number) => {
        const mesh = new THREE.InstancedMesh(cube, paint, count);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        board.add(mesh);

        return mesh;
    };
    const capacitors = specks.filter(({ capacitor }) => capacitor);
    const resistors = specks.filter(({ capacitor }) => !capacitor);
    const matrix = new THREE.Matrix4();
    for (const [kind, paint] of [
        [capacitors, paints.ceramic],
        [resistors, paints.black],
    ] as const) {
        const bodies = instanced(paint, kind.length);
        const ends = instanced(paints.tin, kind.length * 2);
        kind.forEach(({ x, y, big, capacitor }, index) => {
            const [length, width] = big ? [1.7, 1] : [1.05, 0.55];
            const height = capacitor ? width * 0.85 : 0.38;
            const at = [across(x), height / 2, along(y)] as const;
            bodies.setMatrixAt(index, matrix.makeScale(length * 0.58, height * 0.96, width * 0.94).setPosition(...at));
            [-1, 1].forEach((side, end) => {
                matrix.makeScale(length * 0.23, height, width);
                matrix.setPosition(at[0] + side * length * 0.385, at[1], at[2]);
                ends.setMatrixAt(index * 2 + end, matrix);
            });
        });
    }
}

const FACE_WIDTH = 4096;

/** The printing on the board: copper lines, pads and white letters. */
function drawFace(): HTMLCanvasElement {
    const scale = FACE_WIDTH / PHOTO.width;
    const { canvas, pen } = drawing(FACE_WIDTH, Math.round(PHOTO.height * scale));
    const X = (x: number) => (x - PHOTO.left) * scale;
    const Y = (y: number) => (y - PHOTO.top) * scale;
    pen.fillStyle = '#101317';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    drawCopper(pen, X, Y, scale);
    const tools = padTools(pen, X, Y, scale);
    drawChipPads(tools);
    drawPinHoles(tools);
    drawLetters(pen, X, Y, scale);

    return canvas;
}

type Pen = CanvasRenderingContext2D;
type Axis = (value: number) => number;

const LINES: { points: [number, number][]; count: number; gap: number }[] = [
    {
        points: [
            [930, 410],
            [930, 370],
            [870, 330],
            [700, 330],
            [640, 280],
            [560, 250],
        ],
        count: 9,
        gap: 2.6,
    },
    {
        points: [
            [897, 440],
            [800, 440],
            [720, 480],
            [560, 480],
            [522, 426],
        ],
        count: 8,
        gap: 2.6,
    },
    {
        points: [
            [480, 426],
            [440, 440],
            [410, 440],
        ],
        count: 5,
        gap: 4,
    },
    {
        points: [
            [965, 480],
            [975, 515],
        ],
        count: 6,
        gap: 3,
    },
    {
        points: [
            [900, 474],
            [880, 528],
        ],
        count: 5,
        gap: 3,
    },
    {
        points: [
            [358, 275],
            [395, 320],
            [560, 360],
            [700, 400],
            [897, 425],
        ],
        count: 3,
        gap: 3,
    },
    {
        points: [
            [520, 300],
            [600, 330],
            [700, 370],
        ],
        count: 6,
        gap: 2.6,
    },
    {
        points: [
            [640, 560],
            [720, 520],
            [850, 480],
            [900, 470],
        ],
        count: 7,
        gap: 2.6,
    },
    {
        points: [
            [425, 230],
            [470, 260],
            [640, 340],
            [820, 400],
            [897, 430],
        ],
        count: 6,
        gap: 2.6,
    },
];

function drawCopper(pen: Pen, X: Axis, Y: Axis, scale: number) {
    pen.strokeStyle = '#1d232b';
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    pen.lineWidth = 0.9 * scale;
    for (const { points, count, gap } of LINES) {
        for (let line = 0; line < count; line++) {
            const offset = (line - (count - 1) / 2) * gap;
            pen.beginPath();
            points.forEach(([x, y], index) => pen.lineTo(X(x + offset), Y(y + offset * (index % 2 ? -0.6 : 0.6))));
            pen.stroke();
        }
    }
    const random = randomFrom(99);
    pen.fillStyle = '#222932';
    for (let hole = 0; hole < 900; hole++) {
        pen.beginPath();
        pen.arc(X(220 + random() * 840), Y(186 + random() * 400), 0.75 * scale, 0, 2 * Math.PI);
        pen.fill();
    }
    // The antenna needs an area without copper.
    pen.fillStyle = '#0c0e11';
    pen.fillRect(X(1080), 0, FACE_WIDTH, FACE_WIDTH);
}

const SILVER = '#c8cacc';
const GOLD = '#d8ab55';

/** Places evenly spaced around 0. */
const spread = (count: number, pitch: number) =>
    Array.from({ length: count }, (_, index) => (index - (count - 1) / 2) * pitch);

function padTools(pen: Pen, X: Axis, Y: Axis, scale: number) {
    const pad = (x: number, y: number, width: number, height: number, color = SILVER) => {
        pen.fillStyle = color;
        pen.fillRect(X(x - width / 2), Y(y - height / 2), width * scale, height * scale);
    };
    const circle = (x: number, y: number, radius: number, color: string) => {
        pen.fillStyle = color;
        pen.beginPath();
        pen.arc(X(x), Y(y), radius * scale, 0, 2 * Math.PI);
        pen.fill();
    };
    const pinHole = (x: number, y: number, square = false) => {
        if (square) {
            pad(x, y, 12, 12, GOLD);
        } else {
            circle(x, y, 6.2, GOLD);
        }
        circle(x, y, 3.1, '#050505');
    };

    return { pad, circle, pinHole };
}

type PadTools = ReturnType<typeof padTools>;

/** The metal that shows when a part is lifted off. */
function drawChipPads({ pad, circle }: PadTools) {
    for (const x of spread(9, 5.4)) {
        for (const y of spread(9, 5.4)) {
            circle(493 + x, 300 + y, 1.5, GOLD);
        }
    }
    pad(930, 442, 40, 40, GOLD);
    pad(501, 426, 22, 22, GOLD);
    for (const side of [-1, 1]) {
        for (const at of spread(16, 0.5 * MM)) {
            pad(930 + at, 442 + side * 35, 2, 6, GOLD);
            pad(930 + side * 35, 442 + at, 6, 2, GOLD);
        }
        for (const at of spread(8, 0.55 * MM)) {
            pad(501 + at, 426 + side * 20.5, 2.3, 6, GOLD);
            pad(501 + side * 20.5, 426 + at, 6, 2.3, GOLD);
        }
        spread(8, 1.27 * MM).forEach((at) => pad(980 + at, 551 + side * 35, 4.4, 11));
        spread(4, MM).forEach((at) => pad(346 + at, 270 + side * 16.5, 4.2, 8));
        spread(4, 1.2 * MM).forEach((at) => pad(870 + side * 19.5, 545 + at, 9, 4.2));
        spread(8, 1.27 * MM).forEach((at) => pad(383 + side * 29, 421 + at, 11, 4.8));
        spread(3, 0.7 * MM).forEach((at) => pad(644 + at, 452 + side * 12, 3.4, 6));
    }
}

/** The holes for pins, and the contacts of the USB port. */
function drawPinHoles({ pad, pinHole }: PadTools) {
    for (const [x, y] of [
        [726, 190],
        [336, 326],
        [737, 386],
        [735, 428],
        [330, 576],
        [863, 577],
        [1004, 240],
        [788, 414],
        [788, 448],
        [755, 497],
        [808, 525],
        [576, 486],
    ]) {
        pinHole(x, y, true);
    }
    for (const [x, y] of [
        [788, 395],
        [788, 467],
        [755, 478],
        [789, 525],
        [595, 486],
        [614, 486],
    ]) {
        pinHole(x, y);
    }
    const grid = (x: number, y: number, columns: number, rows: number, pitch: [number, number]) => {
        for (const right of spread(columns, pitch[0])) {
            spread(rows, pitch[1]).forEach((down) => pinHole(x + right, y + down));
        }
    };
    grid(425, 211, 10, 2, [20.5, 21]);
    grid(763.5, 265, 1, 8, [0, 20.2]);
    grid(938.5, 265, 1, 8, [0, 20.2]);
    grid(774, 563, 6, 2, [19.1, 19.5]);
    grid(657, 507, 2, 1, [19.1, 0]);
    grid(300, 404, 1, 8, [0, 13]);
    for (const x of [232, 243]) {
        pad(x, 234, 8, 5, GOLD);
        pad(x, 302, 8, 5, GOLD);
    }
    spread(12, 4.2).forEach((at) => pad(262, 268 + at, 7, 2.4, GOLD));
}

const FRAMES = [
    [320, 187, 206, 48],
    [531, 187, 168, 48],
    [393, 537, 171, 52],
    [573, 537, 126, 52],
    [330, 248, 32, 45],
    [463, 269, 61, 63],
    [476, 401, 50, 50],
    [637, 254, 56, 107],
    [847, 522, 47, 46],
    [634, 494, 47, 27],
    [804, 320, 95, 40],
    [805, 250, 75, 46],
];
const UPRIGHT = -Math.PI / 2;
const WORDS: [text: string, x: number, y: number, size: number, turn?: number][] = [
    ['FRDM-RW612', 1018, 318, 17],
    ['mikroBUS', 858, 196, 15],
    ['SOCKET BOARD', 858, 212, 9],
    ['MCU-LINK', 267, 262, 9, UPRIGHT],
    ['HS-USB', 232, 572, 9],
    ['RESET', 217, 202, 9, UPRIGHT],
    ['WAKEUP', 1018, 202, 8, UPRIGHT],
    ['ISP', 1074, 516, 9, UPRIGHT],
    ['PMOD', 774, 541, 10],
    ['RW612 SWD', 664, 366, 9],
    ['JP9', 626, 511, 9],
    ['3V3', 690, 505, 9],
    ['JP4', 652, 388, 8],
    ['GND', 726, 206, 8],
    ['1V8', 737, 403, 8],
    ['VCORE', 735, 446, 8],
    ['ANT1', 1088, 316, 8, UPRIGHT],
    ['RGB', 996, 290, 8],
    ['Debugger', 580, 250, 9],
    ['U2', 368, 263, 8.5],
    ['U3', 457, 308, 8.5],
    ['U5', 489, 396, 8.5],
    ['U6', 902, 405, 8.5],
    ['U8', 644, 436, 8.5],
    ['U12', 905, 526, 8.5],
    ['U13', 1028, 543, 8.5],
    ['T1', 371, 364, 8.5],
    ['J1', 618, 184, 8.5],
    ['J2', 434, 184, 8.5],
    ['J3', 488, 590, 8.5],
    ['J4', 638, 590, 8.5],
    ['J5', 912, 186, 8.5],
    ['J6', 787, 186, 8.5],
    ['J7', 822, 541, 8.5],
    ['J8', 222, 482, 8.5],
    ['J9', 217, 331, 8.5],
    ['J10', 220, 312, 8.5],
    ['J11', 1074, 453, 8.5],
];
const SOCKET_PINS = {
    left: ['AN', 'RST', 'CS', 'SCK', 'MISO', 'MOSI', '3V3', 'GND'],
    right: ['PWM', 'INT', 'RX', 'TX', 'SCL', 'SDA', '5V0', 'GND'],
};

function drawLetters(pen: Pen, X: Axis, Y: Axis, scale: number) {
    pen.strokeStyle = '#eceeef';
    pen.fillStyle = '#eceeef';
    pen.lineWidth = scale;
    FRAMES.forEach(([x, y, width, height]) => pen.strokeRect(X(x), Y(y), width * scale, height * scale));
    pen.lineWidth = 1.3 * scale;
    pen.beginPath();
    pen.moveTo(X(744), Y(182));
    pen.lineTo(X(744), Y(358));
    pen.quadraticCurveTo(X(744), Y(372), X(758), Y(372));
    pen.lineTo(X(935), Y(372));
    pen.lineTo(X(957), Y(350));
    pen.lineTo(X(957), Y(182));
    pen.stroke();

    const write = (text: string, x: number, y: number, size: number, turn = 0, align: CanvasTextAlign = 'center') => {
        pen.save();
        pen.translate(X(x), Y(y));
        pen.rotate(turn);
        pen.font = `600 ${size * scale}px ${FONT}`;
        pen.textAlign = align;
        pen.textBaseline = 'middle';
        pen.fillText(text, 0, 0);
        pen.restore();
    };
    WORDS.forEach((word) => write(...word));
    SOCKET_PINS.left.forEach((text, index) => write(text, 781, 199 + index * 19.3, 9, 0, 'left'));
    SOCKET_PINS.right.forEach((text, index) => write(text, 921, 199 + index * 19.3, 9, 0, 'right'));
}

const ANTENNA = [
    [1086, 292],
    [1110, 292],
    [1110, 325],
    [1146, 325],
    [1155, 333],
    [1155, 343],
    [1146, 351],
    [1130, 351],
    [1122, 358],
    [1122, 366],
    [1130, 373],
    [1146, 373],
    [1155, 381],
    [1155, 392],
    [1146, 400],
    [1130, 400],
    [1122, 408],
    [1086, 408],
];

/** The antenna is copper in the board itself. */
function addAntenna(board: THREE.Group, paints: Paints) {
    ANTENNA.slice(1).forEach(([x, y], index) => {
        const [fromX, fromY] = ANTENNA[index];
        const length = Math.hypot(x - fromX, y - fromY) * MM_PER_PIXEL + 0.7;
        const middle: [number, number, number] = [across((x + fromX) / 2), 0, along((y + fromY) / 2)];
        const line = box(board, [length, 0.07, 0.7], paints.antenna, middle);
        line.rotation.y = -Math.atan2(y - fromY, x - fromX);
        line.castShadow = false;
    });
}

export function buildMainBoard(paints: Paints) {
    const board = new THREE.Group();
    const [width, depth] = [130, 54.8];
    plate(board, roundedRectangle(width, depth, 1), paints.black, paints.glassFibre);
    printed(board, drawFace(), new THREE.PlaneGeometry(width, depth), [0, 0, 0], {
        roughness: 0.42,
        metalness: 0.08,
        envMapIntensity: 0.7,
    });
    addFixedParts(board, paints);
    addSpecks(board, paints);
    addAntenna(board, paints);

    const parts = new Map<PartName, Model>();
    for (const [name, { at, build, lift, label }] of Object.entries(PARTS) as [PartName, Placed][]) {
        const group = place(build(paints), [across(at[0]), 0, along(at[1])], board);
        parts.set(name, { group, lift, label: new THREE.Vector3(...label) });
    }
    const cap = jumperCap(paints);
    parts.get('jumper')?.group.add(cap);

    return { board, parts, cap };
}
