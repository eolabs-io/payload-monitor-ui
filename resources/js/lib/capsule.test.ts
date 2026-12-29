import { expect, it } from 'vite-plus/test';

import { boardsAt, modelAt, volumeAt } from './capsule';
import { LEVEL } from './tilt';
import type { Vector } from './tilt';

const numbersIn = (path: string) => (path.match(/-?[\d.]+/g) ?? []).map(Number);

it('draws the twelve edges of the volume, and turns them with the device', () => {
    expect(volumeAt(LEVEL)).toBe(
        'M97.1 192.5L369.0 230.5L292.9 279.5L21.0 241.5ZM97.1 135.3L369.0 173.3L292.9 222.3L21.0 184.2Z' +
            'M97.1 192.5L97.1 135.3M369.0 230.5L369.0 173.3M292.9 279.5L292.9 222.3M21.0 241.5L21.0 184.2',
    );
    expect(volumeAt([1, 0, 0])).not.toBe(volumeAt(LEVEL));
});

it('knows the area of each board', () => {
    const areaOf = (wanted: string) => numbersIn(boardsAt(LEVEL).find(({ id }) => id === wanted)?.area ?? '');
    const cornersOf = (points: Vector[]) => points.flatMap((point) => modelAt(point, LEVEL));
    const expectClose = (seen: number[], wanted: number[]) => {
        expect(seen).toHaveLength(wanted.length);
        wanted.forEach((value, index) => expect(seen[index]).toBeCloseTo(value, 0));
    };

    // The first sensor board on the cable, and the main board.
    const [a2, a1] = [
        cornersOf([
            [-93, 0, -77],
            [-67, 0, -77],
            [-67, 0, -51],
            [-93, 0, -51],
        ]),
        cornersOf([
            [-65, 0, -27.4],
            [65, 0, -27.4],
            [65, 0, 27.4],
            [-65, 0, 27.4],
        ]),
    ];
    expectClose(areaOf('A2'), a2);
    expectClose(areaOf('A1'), a1);
});

it('names the sensor boards above them and the main board below, with a line', () => {
    const boards = boardsAt(LEVEL);

    expect(boards.map(({ id }) => id)).toEqual(['A2', 'A3', 'A6', 'A4', 'A5', 'A1']);
    for (const { id, x, y, line } of boards) {
        const [startX, start, end] = numbersIn(line);
        expect(startX).toBe(x);
        expect(y - start).toBeCloseTo(id === 'A1' ? 34 : -30, 6);
        // It ends just short of the name, whose letters stand on `y`.
        expect(end - y).toBeCloseTo(id === 'A1' ? -12 : 4, 6);
    }
    expect(boards[0].x).toBeCloseTo(modelAt([-80, 0, -64], LEVEL)[0], 6);
});
