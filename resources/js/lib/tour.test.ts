import { describe, expect, it } from 'vite-plus/test';

import { ASSEMBLIES } from './design';
import {
    CHAPTERS,
    BOARD_PARTS,
    LENGTH,
    PARTS,
    SENSOR_BOARDS,
    antennaAt,
    boardGrowth,
    cableGrowth,
    cameraAt,
    chapterAt,
    commandAt,
    ease,
    frameAt,
    labelOpacity,
    liftOf,
    placeLabels,
    signalPath,
    wrap,
} from './tour';

const named = (name: string) => {
    const chapter = CHAPTERS.find((each) => each.name === name);
    if (!chapter) {
        throw new Error(`No chapter ${name}`);
    }
    return chapter;
};
const into = (name: string, seconds: number) => named(name).from + seconds;

describe('the chapters', () => {
    it('follow one another without a gap', () => {
        expect(CHAPTERS[0].from).toBe(0);
        CHAPTERS.slice(1).forEach(({ from }, index) => expect(from).toBe(CHAPTERS[index].to));
        expect(CHAPTERS[CHAPTERS.length - 1].to).toBe(LENGTH);
    });

    it('are found by time, each from its first moment', () => {
        expect(chapterAt(0).name).toBe('Power');
        expect(chapterAt(3.99).name).toBe('Power');
        expect(chapterAt(4).name).toBe('Sensor bus');
        expect(chapterAt(LENGTH).name).toBe('Full device');
    });

    it('show every sensor board of the device', () => {
        const boards = ASSEMBLIES.map(({ id }) => id).filter((id) => id !== 'A1');
        expect(SENSOR_BOARDS.map((part) => PARTS[part].id).toSorted()).toEqual(boards);
    });
});

it('starts again at the end', () => {
    expect(wrap(LENGTH + 1)).toBe(1);
    expect(wrap(3)).toBe(3);
});

it('eases from rest to rest', () => {
    expect([-1, 0, 0.5, 1, 2].map(ease)).toEqual([0, 0, 0.5, 1, 1]);
});

describe('what the panels say', () => {
    it('counts the parts and boards shown so far', () => {
        expect(frameAt(0)).toMatchObject({ partsShown: 0, boardsShown: 0 });
        expect(frameAt(into('Power', 1.5))).toMatchObject({ partsShown: 4, boardsShown: 0 });
        expect(frameAt(into('Sensors', 0.3))).toMatchObject({ partsShown: 8, boardsShown: 2 });
        expect(frameAt(into('Compute', 3))).toMatchObject({ partsShown: 11, boardsShown: 5 });
        expect(frameAt(into('Full device', 0))).toMatchObject({ partsShown: 15, boardsShown: 5 });
    });

    it('takes the parts in turn, then names the one in the close-up', () => {
        expect(frameAt(into('Compute', 0)).part).toBe('cpu');
        expect(frameAt(into('Compute', 1)).part).toBe('ram');
        expect(frameAt(into('Compute', 1)).caption).toEqual(['Compute', 'The main chip and its memory']);
        expect(frameAt(into('Compute', 3)).part).toBe('cpu');
        expect(frameAt(into('Compute', 3)).caption).toEqual(['Close-up', 'Main chip, RW612']);
        expect(frameAt(into('Compute', 3.9)).caption[0]).toBe('Compute');
    });

    it('names each sensor board as the camera passes it', () => {
        const passed = [4.3, 5, 5.6, 6.3, 7].map((seconds) => frameAt(into('Sensors', seconds)).part);
        expect(passed).toEqual(SENSOR_BOARDS);
        expect(frameAt(into('Sensors', 5.6)).caption).toEqual(['Close-up', 'Chip power, A6']);
    });

    it('describes the whole device at the end', () => {
        expect(frameAt(into('Full device', 2)).part).toBeNull();
    });

    it('types the console out', () => {
        expect(frameAt(into('Compute', 0)).console).toBe('');
        expect(frameAt(into('Compute', 0.2)).console).toBe('UR-108    sa');
        expect(frameAt(into('Compute', 3)).console).toBe(named('Compute').console);
    });
});

describe('the movement', () => {
    it('lifts a part during its own chapter and puts it back', () => {
        expect(liftOf('cpu', into('Compute', 0))).toBe(0);
        expect(liftOf('cpu', into('Compute', 2))).toBe(1);
        expect(liftOf('cpu', into('Compute', 3.95))).toBe(0);
        expect(liftOf('cpu', into('Power', 2))).toBe(0);
    });

    it('lifts all but the wired parts at the end', () => {
        expect(liftOf('cpu', into('Full device', 2))).toBeGreaterThan(0.5);
        expect(liftOf('header', into('Full device', 2))).toBe(0);
        expect(liftOf('jumper', into('Full device', 2))).toBe(0);
    });

    it('brings the sensor boards in twice, one after another', () => {
        expect(boardGrowth(0, into('Sensors', 0))).toBe(0);
        expect(boardGrowth(0, into('Sensors', 0.5))).toBeGreaterThan(boardGrowth(4, into('Sensors', 0.5)));
        expect(boardGrowth(4, into('Sensors', 4))).toBe(1);
        expect(boardGrowth(0, into('Compute', 1))).toBe(0);
        expect(boardGrowth(4, into('Full device', 2))).toBe(1);
        expect(boardGrowth(0, LENGTH)).toBe(0);
    });

    it('connects the cables after the boards arrive and takes them off before the boards leave', () => {
        const cable = { start: 1.25, time: 0.4 };
        expect(cableGrowth(cable, into('Sensors', 1))).toBe(0);
        expect(cableGrowth(cable, into('Sensors', 3))).toBe(1);
        expect(cableGrowth(cable, into('Sensors', 7.25))).toBe(0);
        expect(cableGrowth(cable, into('Network', 1))).toBe(0);
        expect(cableGrowth(cable, into('Full device', 2))).toBe(1);
        expect(cableGrowth(cable, into('Full device', 3.1))).toBe(0);
    });

    it('ends the camera where it began, and never jumps', () => {
        expect(cameraAt(LENGTH)).toEqual(cameraAt(0));
        for (let time = 0; time < LENGTH; time += 0.02) {
            const [now, next] = [cameraAt(time), cameraAt(time + 0.02)];
            expect(Math.abs(next.distance - now.distance)).toBeLessThan(8);
            expect(Math.abs(next.turn - now.turn)).toBeLessThan(3);
        }
    });
});

describe('the parts together', () => {
    it('are all up before the camera moves in, the first ones first', () => {
        for (const { from, parts, closeUp } of CHAPTERS.filter((chapter) => chapter.closeUp?.from === 2.1)) {
            const heights = parts.map((part) => liftOf(part, from + 0.45));
            expect(heights).toEqual(heights.toSorted((a, b) => b - a));
            expect(new Set(heights).size).toBe(parts.length);
            parts.forEach((part) => expect(liftOf(part, from + (closeUp?.from ?? 0))).toBeCloseTo(1));
            expect(liftOf(parts[0], from + 3.6)).toBeLessThan(liftOf(parts[2], from + 3.6));
        }
    });

    it('rise to different heights at the end, and are back when the story starts again', () => {
        const heights = BOARD_PARTS.map((part) => liftOf(part, into('Full device', 2)));
        expect(new Set(heights.filter((height) => height > 0)).size).toBe(BOARD_PARTS.length - 2);
        expect(Math.min(...heights.filter((height) => height > 0))).toBeGreaterThan(0.9);
        expect(Math.max(...heights)).toBeLessThan(1.4);
        for (const time of [0, LENGTH]) {
            BOARD_PARTS.forEach((part) => expect(liftOf(part, time)).toBe(0));
            SENSOR_BOARDS.forEach((_, place) => expect(boardGrowth(place, time)).toBe(0));
        }
    });

    it('take turns in the panel until the last one', () => {
        expect(frameAt(into('Compute', 2.09)).part).toBe('flash');
        expect(frameAt(into('Power', 2.09)).part).toBe('supply');
    });
});

it('lights the antenna twice, and sends only without a cable', () => {
    expect(antennaAt(into('Network', 0.5))).toEqual({ glow: 0, sending: false });
    expect(antennaAt(into('Network', 2))).toEqual({ glow: 1, sending: false });
    expect(antennaAt(into('Compute', 2)).glow).toBe(0);
    expect(antennaAt(into('Full device', 2))).toEqual({ glow: 1, sending: true });
    expect(antennaAt(LENGTH).glow).toBe(0);
});

it('shows the whole main board at a zoom of 1, and comes closer for a part', () => {
    expect(cameraAt(0)).toMatchObject({ x: 0, z: 0, zoom: 1 });
    expect(cameraAt(into('Compute', 3)).zoom).toBeGreaterThan(2);
    expect(cameraAt(into('Sensors', 2)).zoom).toBeLessThan(1);
});

describe('the labels', () => {
    it('show before the close-up only', () => {
        expect(labelOpacity('cpu', into('Compute', 0))).toBe(0);
        expect(labelOpacity('cpu', into('Compute', 1.2))).toBe(1);
        expect(labelOpacity('cpu', into('Compute', 3))).toBe(0);
        expect(labelOpacity('light', into('Sensors', 2.5))).toBe(1);
        expect(labelOpacity('cpu', into('Full device', 2))).toBe(0);
    });

    it('sit over their parts where there is room', () => {
        expect(
            placeLabels(
                [
                    { x: 100, width: 60 },
                    { x: 300, width: 80 },
                ],
                600,
            ),
        ).toEqual([70, 260]);
    });

    it('move apart rather than overlap, and stay inside', () => {
        expect(
            placeLabels(
                [
                    { x: 10, width: 100 },
                    { x: 20, width: 100 },
                ],
                600,
            ),
        ).toEqual([12, 124]);
        expect(
            placeLabels(
                [
                    { x: 580, width: 100 },
                    { x: 590, width: 100 },
                ],
                600,
            ),
        ).toEqual([376, 488]);
    });
});

it('draws every signal across the same width, and a quiet one flat', () => {
    expect(signalPath('level', 0, true)).toBe('M0 3H176');
    for (const kind of ['bus', 'clock', 'packets'] as const) {
        expect(signalPath(kind, 1.3, true)).toMatch(/^M0 .*H176$/);
    }
    const heights = (live: boolean) => [...signalPath('radio', 0, live).matchAll(/ ([\d.]+)/g)].map(([, y]) => +y);
    expect(Math.max(...heights(true))).toBeGreaterThan(Math.max(...heights(false)) + 4);
});

it('takes a command down, along and up to the main chip', () => {
    const at = (share: number) => commandAt(share / 0.6);
    expect(at(0)).toEqual({ x: 872, y: 98 });
    expect(at(0.5)).toEqual({ x: 743, y: 144 });
    expect(at(0.9999).x).toBe(614);
    expect(at(0.9999).y).toBeLessThan(99);
});
