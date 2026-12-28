import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vite-plus/test';

import { BOARD_PARTS, CHAPTERS, LENGTH, LINE, cameraAt } from '../lib/tour';
import { buildCables, growCable } from './cables';
import { buildMainBoard, scatterSpecks } from './mainBoard';
import { buildSensorBoards } from './sensorBoards';
import { createPaints } from './shapes';
import { aim, createStaging } from './staging';

/** Tests run without a browser, so what is drawn on the boards goes nowhere. */
beforeAll(() => {
    const pen = new Proxy({}, { get: () => () => undefined, set: () => true });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) });
});
afterAll(() => {
    vi.unstubAllGlobals();
});

const paints = createPaints();

/** The size of the bare board, which is the first thing in its group. */
function plateSize(group: THREE.Group): number[] {
    const size = new THREE.Box3().setFromObject(group.children[0]).getSize(new THREE.Vector3());

    return [size.x, size.z].map((length) => +length.toFixed(1));
}

it('has a model for every part of the main board that the story names', () => {
    const { parts } = buildMainBoard(paints);

    expect([...parts.keys()].toSorted()).toEqual(BOARD_PARTS.toSorted());
    parts.forEach(({ group }) => {
        expect(Math.abs(group.position.x)).toBeLessThan(65);
        expect(Math.abs(group.position.z)).toBeLessThan(28);
    });
});

it('lifts everything but the antenna, which is part of the board', () => {
    const { parts } = buildMainBoard(paints);
    const fixed = [...parts].filter(([, { lift }]) => lift === 0).map(([name]) => name);

    expect(fixed).toEqual(['antenna']);
});

it('makes the boards as large as the real ones', () => {
    expect(plateSize(buildMainBoard(paints).board)).toEqual([130, 54.8]);
    expect(buildSensorBoards(paints).map(({ group }) => plateSize(group))).toEqual([
        [25.4, 25.4],
        [25.4, 25.4],
        [25.8, 20.2],
        [25.4, 26.7],
        [25.3, 17.7],
    ]);
});

it('turns only the power board, so that its terminals face the main board', () => {
    expect(buildSensorBoards(paints).map(({ group }) => group.rotation.y)).toEqual([0, 0, Math.PI, 0, 0]);
});

it('leads the data wire from the header through every sensor board', () => {
    const boards = buildSensorBoards(paints);
    const { cables, data } = buildCables(new THREE.Group(), paints, boards);

    // Four wires to each of the five boards, and two to the jumper.
    expect(cables).toHaveLength(4 * 5 + 2);
    expect(data).toHaveLength(boards.length);
    data.forEach(({ curve }, index) => {
        const end = curve.getPoint(1);
        expect(end.x).toBeCloseTo(boards[index].left);
        expect(end.z).toBeCloseTo(boards[index].socketZ + 0.5);
        expect(Math.abs(end.z - LINE.z)).toBeLessThan(5);
        if (index > 0) {
            expect(curve.getPoint(0).x).toBeCloseTo(boards[index - 1].right);
        }
    });
});

it('wires the power board in place of the jumper', () => {
    const { parts } = buildMainBoard(paints);
    const boards = buildSensorBoards(paints);
    const wires = buildCables(new THREE.Group(), paints, boards).cables.slice(-2);
    const jumper = parts.get('jumper')?.group.position ?? new THREE.Vector3();

    wires.forEach(({ curve }, index) => {
        const [pin, terminal] = [curve.getPoint(0), curve.getPoint(1)];
        const side = index === 0 ? -1 : 1;
        // The two pins are 2.54 mm apart, and the terminal is at the edge that faces the main board.
        expect(pin.x).toBeCloseTo(jumper.x + side * 1.27);
        expect(pin.z).toBeCloseTo(jumper.z);
        expect(terminal.x).toBeCloseTo(boards[2].x + side * 3.6);
        expect(terminal.z).toBeGreaterThan(LINE.z + 9);
        expect(terminal.z).toBeLessThan(LINE.z + 10.1);
    });
});

it('leads no wire through a board', () => {
    const { cables } = buildCables(new THREE.Group(), paints, buildSensorBoards(paints));
    cables.forEach(({ curve }) => curve.getPoints(60).forEach(({ y }) => expect(y).toBeGreaterThan(1)));
});

it('grows a cable from nothing to its full length', () => {
    const [cable] = buildCables(new THREE.Group(), paints, buildSensorBoards(paints)).cables;
    growCable(cable, 0);
    expect(cable.mesh.visible).toBe(false);
    growCable(cable, 0.5);
    expect(cable.mesh.visible).toBe(true);
    const half = cable.mesh.geometry.drawRange.count;
    growCable(cable, 1);
    expect(cable.mesh.geometry.drawRange.count).toBe(half * 2);
    expect(cable.mesh.geometry.index?.count).toBe(half * 2);
});

it('keeps the smallest parts apart, and off the large ones', () => {
    const specks = scatterSpecks();
    expect(specks.length).toBeGreaterThan(200);
    specks.forEach((one, index) =>
        specks.slice(index + 1).forEach((other) => {
            expect(Math.hypot(one.x - other.x, one.y - other.y)).toBeGreaterThan(8);
        }),
    );
    const onMainChip = specks.filter(({ x, y }) => x > 897 && x < 965 && y > 411 && y < 474);
    expect(onMainChip).toEqual([]);
});

describe('the staging', () => {
    const STRAIGHT = { turn: 0, tilt: 0 };
    const camera = new THREE.PerspectiveCamera(28, 7 / 4, 5, 900);
    camera.updateProjectionMatrix();

    it('points at parts inside the picture, from left to right', () => {
        const staging = createStaging();
        const pointed = new Set<string>();
        for (let time = 0; time < LENGTH; time += 0.1) {
            aim(camera, time, STRAIGHT);
            staging.moveTo(time);
            const pointers = staging.pointers(time, camera);
            pointers.forEach(({ part, x, y }) => {
                pointed.add(part);
                expect(x).toBeGreaterThan(0.02);
                expect(x).toBeLessThan(0.98);
                expect(y).toBeGreaterThan(0.14);
                expect(y).toBeLessThan(0.98);
            });
            expect(pointers.map(({ x }) => x)).toEqual(pointers.map(({ x }) => x).toSorted((a, b) => a - b));
        }
        expect([...pointed].toSorted()).toEqual(CHAPTERS.flatMap(({ parts }) => parts).toSorted());
    });

    it('takes the jumper off only while the power board is wired in its place', () => {
        const staging = createStaging();
        const { cap } = staging;
        staging.moveTo(2);
        expect(cap.visible).toBe(true);
        staging.moveTo(11);
        expect(cap.visible).toBe(false);
        staging.moveTo(18);
        expect(cap.visible).toBe(true);
    });

    it('sends readings towards the main board once the cable is connected', () => {
        const staging = createStaging();
        const [reading] = staging.readings;
        staging.moveTo(8.5);
        expect(reading.visible).toBe(false);
        // Between the last two sensor boards, which are the furthest to the right.
        staging.moveTo(11.9);
        expect(reading.visible).toBe(true);
        const before = reading.position.x;
        staging.moveTo(12);
        expect(reading.position.x).toBeLessThan(before);
    });

    it('lets the viewer turn the boards, but not look from below', () => {
        const { turn, tilt } = cameraAt(1);
        expect(aim(camera, 1, { turn: 30, tilt: -10 })).toMatchObject({ turn: turn + 30, tilt: tilt - 10 });
        expect(aim(camera, 1, { turn: 0, tilt: -90 }).tilt).toBe(8);
        expect(aim(camera, 1, { turn: 0, tilt: 90 }).tilt).toBe(85);
        expect(camera.position.y).toBeGreaterThan(200);
    });
});
