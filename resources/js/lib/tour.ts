/**
 * The story of the 3D tour on the Design page: what happens when, in seconds from its start.
 * Nothing here draws. The models are in `../tour`.
 */

/** Seconds of story per second of watching. */
export const SPEED = 2 / 3;

export const PARTS = {
    usb: {
        id: 'J10',
        name: 'USB-C',
        label: 'Debugging port',
        job: 'Brings in 5 V, and carries the console to a computer.',
    },
    debug: {
        id: 'U3',
        name: 'LPC55S69',
        label: 'Debug chip',
        job: 'Loads firmware onto the main chip and passes on its console.',
    },
    jumper: {
        id: 'JP9',
        name: 'Jumper JP9',
        label: 'Chip supply',
        job: 'The power sensor takes this jumper’s place, to measure what the main chip uses.',
    },
    supply: {
        id: 'U8',
        name: 'MP1605',
        label: '3.3 V supply',
        job: 'Turns 5 V into the 3.3 V that the board runs on.',
    },
    temperature: {
        id: 'U2',
        name: 'P3T1755',
        label: 'Temperature',
        job: 'Measures the board’s own temperature. This is TT-101.',
    },
    header: {
        id: 'J2',
        name: 'Header J2',
        label: 'Pins 18 and 20',
        job: 'Carries the sensor bus: data on pin 18, clock on pin 20.',
    },
    mikrobus: {
        id: 'J5',
        name: 'mikroBUS',
        label: 'Add-on socket',
        job: 'Takes small add-on boards. The sensor bus is here too.',
    },
    pmod: {
        id: 'J7',
        name: 'Pmod',
        label: 'Add-on connector',
        job: 'Another way onto the sensor bus, on pins 6 and 8.',
    },
    environment: {
        id: 'A2',
        name: 'Environment',
        label: 'BME280',
        job: 'Measures air temperature, air pressure and humidity.',
    },
    motion: {
        id: 'A3',
        name: 'Motion',
        label: 'Two chips',
        job: 'One chip measures acceleration and rotation, the other the magnetic field.',
    },
    power: {
        id: 'A6',
        name: 'Chip power',
        label: 'INA228',
        job: 'Two wires replace jumper JP9, so the main chip’s supply flows through it.',
    },
    recorder: {
        id: 'A4',
        name: 'Recorder',
        label: 'microSD card',
        job: 'Saves every reading to a card, so nothing depends on the network.',
    },
    light: {
        id: 'A5',
        name: 'Light',
        label: 'TCS3448',
        job: 'Measures light in 12 colour bands, plus all visible light.',
    },
    cpu: {
        id: 'U6',
        name: 'RW612',
        label: 'Main chip',
        job: 'Runs our firmware at up to 260 MHz, with the Wi-Fi radio built in.',
    },
    ram: {
        id: 'U12',
        name: 'PSRAM',
        label: '8 MB memory',
        job: 'Extra working memory beside the 1.2 MB inside the main chip.',
    },
    flash: {
        id: 'U13',
        name: 'Flash',
        label: '64 MB storage',
        job: 'Holds the bootloader, our firmware and room for an update.',
    },
    ethernet: {
        id: 'J9',
        name: 'Ethernet',
        label: 'Wired port',
        job: 'The first choice for reaching our server and the time.',
    },
    transformer: {
        id: 'T1',
        name: 'PT61017',
        label: 'Transformer',
        job: 'Isolates the board from the network cable.',
    },
    ethernetChip: {
        id: 'U5',
        name: 'KSZ8081',
        label: 'Ethernet chip',
        job: 'Turns the main chip’s data into signals for the cable.',
    },
    antenna: {
        id: 'ANT1',
        name: 'Antenna',
        label: 'Wi-Fi backup',
        job: 'Part of the board itself, so it lights up but cannot lift off.',
    },
};

export type PartName = keyof typeof PARTS;

/** The steps a reading goes through. A chapter shows one of them, or all. */
export const STEPS = [
    { name: 'Power', does: ['3.3 V for the board', 'and its sensors'] },
    { name: 'Sense', does: ['Every sensor, read', 'once a second'] },
    { name: 'Compute', does: ['Checks and stores', 'each reading'] },
    { name: 'Network', does: ['Sends new readings', 'every 10 seconds'] },
];

export type SignalKind = 'level' | 'bus' | 'clock' | 'packets' | 'radio';

export const SIGNALS: { name: string; kind: SignalKind }[] = [
    { name: '3.3 V', kind: 'level' },
    { name: 'Sensor bus', kind: 'bus' },
    { name: 'Flash', kind: 'clock' },
    { name: 'Ethernet', kind: 'packets' },
    { name: 'Wi-Fi', kind: 'radio' },
];

interface Chapter {
    name: string;
    caption: string;
    from: number;
    to: number;
    parts: PartName[];
    /** Index in STEPS, or null for all of them. */
    step: number | null;
    /** When the camera is close, in seconds from the chapter's start. */
    closeUp?: { from: number; to: number };
    signals: SignalKind[];
    /** In the firmware's own words, with example values. */
    console: string;
}

/** The order of the boards along their cable. The power board is in the middle, nearest to jumper JP9. */
export const SENSOR_BOARDS: PartName[] = ['environment', 'motion', 'power', 'recorder', 'light'];

const CLOSE = { from: 2.1, to: 3.75 };

export const CHAPTERS: Chapter[] = [
    {
        name: 'Power',
        caption: 'Power and debugging',
        from: 0,
        to: 4,
        parts: ['usb', 'debug', 'jumper', 'supply'],
        step: 0,
        closeUp: CLOSE,
        signals: ['level'],
        console: 'ET-110    3.301 V\nIT-111    0.1235 A\nJT-112    0.408 W',
    },
    {
        name: 'Sensor bus',
        caption: 'Four places to reach the bus',
        from: 4,
        to: 8,
        parts: ['temperature', 'header', 'mikrobus', 'pmod'],
        step: 1,
        closeUp: CLOSE,
        signals: ['level', 'bus'],
        console: 'Time      2026-12-24 18:03:21.007 UTC\nTT-101    23.4 degC',
    },
    {
        name: 'Sensors',
        caption: 'Five boards on one cable',
        from: 8,
        to: 16,
        parts: SENSOR_BOARDS,
        step: 1,
        closeUp: { from: 4.1, to: 7.3 },
        signals: ['level', 'bus'],
        console:
            'TT-102    22.1 degC\nPT-103    1.0065 bar\nMT-104    41.0 %RH\nVT-105    0.12, -0.05, 9.81 m/s2\nAT-109    9806.4 counts (clear)\nIT-111    0.1235 A\nUR-108    saved',
    },
    {
        name: 'Compute',
        caption: 'The main chip and its memory',
        from: 16,
        to: 20,
        parts: ['cpu', 'ram', 'flash'],
        step: 2,
        closeUp: CLOSE,
        signals: ['level', 'clock'],
        console: 'UR-108    saved\nChip      38.8 degC, least free\n          memory 51234 bytes, ...\nStatus    ok',
    },
    {
        name: 'Network',
        caption: 'Wired first, Wi-Fi as the backup',
        from: 20,
        to: 24,
        parts: ['ethernet', 'transformer', 'ethernetChip', 'antenna'],
        step: 3,
        closeUp: CLOSE,
        signals: ['level', 'packets'],
        console:
            'Wired     connected\nWi-Fi     not needed\nSync      time synced over\n          the wired port\nServer    readings sent',
    },
    {
        name: 'Full device',
        caption: 'No cable? Wi-Fi takes over',
        from: 24,
        to: 28,
        parts: [],
        step: null,
        signals: ['level', 'bus', 'clock', 'radio'],
        console:
            'Wired     no cable\nWi-Fi     connected\nSync      time synced over Wi-Fi\nServer    readings sent\nStatus    ok',
    },
];

const FINALE = CHAPTERS[CHAPTERS.length - 1];
const SENSORS = CHAPTERS.find(({ parts }) => parts === SENSOR_BOARDS) ?? FINALE;

export const LENGTH = FINALE.to;
export const BOARD_PARTS = CHAPTERS.flatMap(({ parts }) => (parts === SENSOR_BOARDS ? [] : parts));

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** From 0 to 1, starting and stopping gently. */
export function ease(share: number): number {
    const x = clamp(share);

    return x * x * x * (x * (6 * x - 15) + 10);
}

/** Up over `rise` seconds from `start`, and down over `fall` seconds from `end`. */
const pulse = (time: number, start: number, rise: number, end: number, fall: number) =>
    ease((time - start) / rise) * (1 - ease((time - end) / fall));

/** A fixed number from 0 to 1 that looks random. */
function scatter(index: number, seed: number): number {
    const value = Math.sin(index * 127.1 + seed * 311.7) * 43_758.5;

    return value - Math.floor(value);
}

export const wrap = (time: number) => ((time % LENGTH) + LENGTH) % LENGTH;

export const chapterAt = (time: number) => CHAPTERS.find(({ to }) => time < to) ?? FINALE;

/** How far through a chapter the story is, from 0 to 1. */
export const progressOf = ({ from, to }: Pick<Chapter, 'from' | 'to'>, time: number) =>
    clamp((time - from) / (to - from));

const APPEAR = { first: 0.1, step: 0.14 };

/** How many of a chapter's parts have begun to appear. */
function appeared(chapter: Chapter, time: number): number {
    const count = Math.floor((time - chapter.from - APPEAR.first) / APPEAR.step) + 1;

    return clamp(count, 0, chapter.parts.length);
}

/** When the camera passes the first and the last sensor board, in seconds from the chapter's start. */
const PASS = { from: 4.3, to: 6.9 };

function partAt(chapter: Chapter, seconds: number, close: boolean): PartName | null {
    const { parts, closeUp } = chapter;
    if (!closeUp) {
        return null;
    }
    if (!close) {
        return parts[Math.min(parts.length - 1, Math.floor((seconds / closeUp.from) * parts.length))];
    }

    return chapter === SENSORS ? parts[Math.round(progressOf(PASS, seconds) * (parts.length - 1))] : parts[0];
}

function closeUpCaption(part: PartName): string {
    const { id, name, label } = PARTS[part];

    return SENSOR_BOARDS.includes(part) ? `${name}, ${id}` : `${label}, ${name}`;
}

const LETTERS_PER_SECOND = 62;

/** What the panels say. */
export function frameAt(time: number) {
    const chapter = chapterAt(time);
    const seconds = time - chapter.from;
    const close = chapter.closeUp !== undefined && seconds > chapter.closeUp.from && seconds < chapter.closeUp.to;
    const part = partAt(chapter, seconds, close);
    const shown = (parts: PartName[]) =>
        CHAPTERS.filter((each) => parts.includes(each.parts[0])).reduce((sum, each) => sum + appeared(each, time), 0);

    return {
        chapter,
        part,
        caption: close && part ? ['Close-up', closeUpCaption(part)] : [chapter.name, chapter.caption],
        partsShown: shown(BOARD_PARTS),
        boardsShown: shown(SENSOR_BOARDS),
        console: chapter.console.slice(0, Math.floor(seconds * LETTERS_PER_SECOND)),
    };
}

/** The cables hold these down in the finale. */
const WIRED: PartName[] = ['header', 'jumper'];

/** How far a part of the main board is lifted: 0 in its place, 1 fully up. The finale lifts some further. */
export function liftOf(part: PartName, time: number): number {
    const chapter = CHAPTERS.find(({ parts }) => parts.includes(part)) ?? FINALE;
    const order = chapter.parts.indexOf(part);
    const own = pulse(time, chapter.from + 0.1 + order * 0.14, 0.6, chapter.from + 3.35 + order * 0.07, 0.5);
    if (WIRED.includes(part)) {
        return own;
    }
    const place = BOARD_PARTS.indexOf(part);
    const last = pulse(time, FINALE.from + 0.35 + place * 0.05, 0.7, FINALE.from + 2.55 + place * 0.03, 0.75);

    return Math.max(own, last * (0.94 + 0.44 * scatter(place, 5)));
}

/** How far the sensor board at this place on the cable has arrived, from 0 to 1. */
export function boardGrowth(place: number, time: number): number {
    return Math.max(
        pulse(time, SENSORS.from + 0.1 + place * 0.16, 0.75, SENSORS.from + 7.25, 0.55),
        pulse(time, FINALE.from + 0.1 + place * 0.1, 0.6, FINALE.from + 3.05, 0.6),
    );
}

/** How much of a cable is there, from 0 to 1. It starts `start` seconds after the first board and takes `time`. */
export function cableGrowth(cable: { start: number; time: number }, time: number): number {
    return Math.max(
        pulse(time, SENSORS.from + 0.1 + cable.start, cable.time, SENSORS.from + 6.95, 0.28),
        pulse(time, FINALE.from + 0.1 + cable.start * 0.75, cable.time, FINALE.from + 2.8, 0.28),
    );
}

/** How brightly the antenna shines, and whether it is sending. */
export function antennaAt(time: number) {
    const backup = chapterAt(time) === FINALE;
    const { from } = backup ? FINALE : (CHAPTERS.find(({ parts }) => parts.includes('antenna')) ?? FINALE);

    return { glow: pulse(time, from + 0.5, 0.5, from + 3.3, 0.5), sending: backup };
}

/** Millimetres on the main board from the pixels of NXP's photo, where the board is 980 px long. */
export const MM_PER_PIXEL = 130 / 980;
export const across = (pixels: number) => (pixels - 702) * MM_PER_PIXEL;
export const along = (pixels: number) => (pixels - 386.5) * MM_PER_PIXEL;

/** The line of sensor boards: how far behind the main board, and from one to the next. */
export const LINE = { z: -64, step: 40 };

interface Shot {
    /** What the camera looks at, in millimetres from the middle of the main board. */
    x: number;
    y: number;
    z: number;
    /** Degrees round and above. */
    turn: number;
    tilt: number;
    distance: number;
}

const shot = (x: number, y: number, z: number, turn: number, tilt: number, distance: number): Shot => ({
    x,
    y,
    z,
    turn,
    tilt,
    distance,
});
const board = (turn: number) => shot(0, -1, 0, turn, 43, WIDE);
const everything = (turn: number, tilt = 44, distance = 262) => shot(0, -2, -27, turn, tilt, distance);
const passing = (x: number, turn: number) => shot(x, 3, LINE.z + 4, turn, 44, 92);
const near = (x: number, z: number, y: number, turn: number, tilt: number, distance: number) =>
    shot(across(x), y, along(z), turn, tilt, distance);

/** The distance that counts as a zoom of 1. */
const WIDE = 208;

const SHOTS: [time: number, shot: Shot][] = [
    [0, board(-20)],
    [1.9, board(-15)],
    [2.7, near(221, 268, 9, -40, 33, 80)],
    [3.5, near(221, 268, 9, -32, 32, 76)],
    [4.3, board(-10)],
    [5.9, board(-15)],
    [6.7, near(346, 270, 8, -32, 36, 66)],
    [7.5, near(346, 270, 8, -25, 35, 64)],
    [8.6, everything(-14)],
    [11.5, everything(-6)],
    [12.3, passing(-80, -16)],
    [14.9, passing(80, 10)],
    [16.3, board(12)],
    [17.9, board(17)],
    [18.7, near(930, 442, 9, 28, 36, 84)],
    [19.5, near(930, 442, 9, 21, 35, 80)],
    [20.3, board(-18)],
    [21.9, board(-23)],
    [22.7, near(234, 404, 13, -46, 29, 104)],
    [23.5, near(234, 404, 13, -39, 28, 100)],
    [24.7, everything(-20, 38, 272)],
    [26.7, everything(-10, 36, 272)],
    [LENGTH, board(-20)],
];

/** Drifts while the camera watches something, and eases from one thing to the next. */
export function cameraAt(time: number) {
    const found = SHOTS.findIndex(([at]) => at > time);
    const next = found < 1 ? SHOTS.length - 1 : found;
    const [start, from] = SHOTS[next - 1];
    const [end, to] = SHOTS[next];
    const linear = clamp((time - start) / (end - start));
    const share = Math.abs(from.distance - to.distance) > 8 ? ease(linear) : linear;
    const between = (key: keyof Shot) => mix(from[key], to[key], share);
    const distance = between('distance');

    return {
        x: between('x'),
        y: between('y'),
        z: between('z'),
        turn: between('turn'),
        tilt: between('tilt'),
        distance,
        zoom: WIDE / distance,
    };
}

/** Labels point at the parts while the camera shows the whole scene. */
export function labelOpacity(part: PartName, time: number): number {
    const chapter = chapterAt(time);
    const order = chapter.parts.indexOf(part);
    if (order < 0 || !chapter.closeUp) {
        return 0;
    }
    const seconds = time - chapter.from;
    const first = chapter === SENSORS ? 0.8 : 0.25;
    const last = chapter.to - chapter.from - (chapter === SENSORS ? 4.45 : 2.05);

    return clamp((seconds - first - order * APPEAR.step) / 0.3) * clamp((last - seconds) / 0.25);
}

const GAP = 12;

/** The left edge of each label: over its part, but clear of its neighbours and inside `width`. From left to right. */
export function placeLabels(labels: { x: number; width: number }[], width: number): number[] {
    const lefts: number[] = [];
    let free = GAP;
    for (const label of labels) {
        lefts.push(Math.max(label.x - label.width / 2, free));
        free = lefts[lefts.length - 1] + label.width + GAP;
    }
    let end = width - GAP;
    for (let index = labels.length - 1; index >= 0; index--) {
        lefts[index] = Math.min(lefts[index], end - labels[index].width);
        end = lefts[index] - GAP;
    }

    return lefts;
}

const SIGNAL = { width: 176, middle: 10, high: 7.5, speed: 42 };
const BIT_WIDTHS = { bus: 9, clock: 5, packets: 7 };

/** A signal as an oscilloscope would draw it, 176 wide and 20 high. Only for looks. */
export function signalPath(kind: SignalKind, time: number, live: boolean): string {
    if (kind === 'level') {
        return `M0 3H${SIGNAL.width}`;
    }

    return kind === 'radio' ? radioPath(time, live) : bitsPath(kind, time);
}

function bitsPath(kind: keyof typeof BIT_WIDTHS, time: number): string {
    const width = BIT_WIDTHS[kind];
    const offset = time * SIGNAL.speed;
    const first = Math.floor(offset / width);
    const count = Math.ceil(SIGNAL.width / width) + 1;
    const isHigh = (bit: number) => (kind === 'clock' ? bit % 2 === 1 : scatter(bit, width) > 0.5);
    const levelOf = (bit: number) => SIGNAL.middle + (isHigh(bit) ? -SIGNAL.high : SIGNAL.high);
    const edges = Array.from({ length: count }, (_, index) => {
        const x = clamp((first + index) * width - offset, 0, SIGNAL.width).toFixed(1);

        return index === 0 ? `M0 ${levelOf(first)}` : `H${x}V${levelOf(first + index)}`;
    });

    return `${edges.join('')}H${SIGNAL.width}`;
}

function radioPath(time: number, live: boolean): string {
    const burst = 26;
    const points = Array.from({ length: Math.floor(SIGNAL.width / 1.5) + 1 }, (_, index) => {
        const x = index * 1.5;
        const phase = x + time * 60;
        const sends = scatter(Math.floor(phase / burst), 3) > 0.45;
        const strength = sends ? Math.sin(((phase % burst) / burst) * Math.PI) : 0.08;

        return `${x} ${(SIGNAL.middle + Math.sin(phase * 1.9) * strength * (live ? 9 : 1)).toFixed(1)}`;
    });

    return `M${points.join('L')}`;
}

/** Where a command is on its way back from the network to the main chip, in the units of the steps' drawing. */
export function commandAt(time: number): { x: number; y: number } {
    const { right, left, top, bottom } = RETURN;
    const down = bottom - top;
    const travelled = ((time * 0.6) % 1) * (down * 2 + right - left);

    return {
        x: clamp(right + down - travelled, left, right),
        y: top + Math.min(travelled, down, down * 2 + right - left - travelled),
    };
}

/** The line that goes down from the network, past our server and up to the main chip. */
export const RETURN = { right: 872, left: 614, top: 98, bottom: 144 };
