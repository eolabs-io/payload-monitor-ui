import { describe, expect, it } from 'vite-plus/test';

import { decimalsOf, linePath, nearest, niceTicks, smoothPath, spaced } from './chart';

describe('niceTicks', () => {
    it('covers the values with round steps', () => {
        expect(niceTicks(0.3, 9.2)).toEqual([0, 5, 10]);
        expect(niceTicks(21.2, 23.9)).toEqual([21, 22, 23, 24]);
        expect(niceTicks(-0.05, 0.13)).toEqual([-0.1, 0, 0.1, 0.2]);
    });

    it('gives a constant value room above and below', () => {
        const ticks = niceTicks(5, 5);
        expect(ticks[0]).toBeLessThan(5);
        expect(ticks.at(-1)).toBeGreaterThan(5);
    });

    it('keeps a tiny change around a large value', () => {
        const ticks = niceTicks(1.01321, 1.01325);
        expect(ticks[0]).toBeLessThanOrEqual(1.01321);
        expect(ticks.at(-1)).toBeGreaterThanOrEqual(1.01325);
        expect(new Set(ticks).size).toBe(ticks.length);
        expect(ticks.length).toBeLessThan(7);
    });
});

describe('niceTicks and decimalsOf', () => {
    it('uses a step that fits exactly', () => {
        expect(niceTicks(0, 3)).toEqual([0, 1, 2, 3]);
    });

    it('gives a large constant value room in proportion', () => {
        expect(niceTicks(1000, 1000)).toEqual([990, 1000, 1010]);
    });

    it('writes steps with just enough decimals', () => {
        expect([5, 1, 0.2, 0.1, 0.001].map(decimalsOf)).toEqual([0, 0, 1, 1, 3]);
    });
});

describe('linePath', () => {
    const steady = [0, 10, 20, 30].map((x) => ({ x, y: x }));

    it('joins neighbours', () => {
        expect(linePath(steady)).toBe('M0 0L10 10L20 20L30 30');
    });

    it('breaks at a missing value', () => {
        expect(linePath(steady.map((point) => (point.x === 10 ? { ...point, y: null } : point)))).toBe(
            'M0 0h0M20 20L30 30',
        );
    });

    it('breaks where readings stopped for a while', () => {
        expect(linePath([...steady, { x: 61, y: 1 }, { x: 71, y: 2 }])).toBe('M0 0L10 10L20 20L30 30M61 1L71 2');
    });

    it('does not break at up to three times the usual distance', () => {
        expect(linePath([...steady, { x: 60, y: 1 }])).toBe('M0 0L10 10L20 20L30 30L60 1');
    });

    it('does not break when a board starts to sample more slowly', () => {
        const fast = Array.from({ length: 20 }, (_, i) => ({ x: i, y: 0 }));
        const slow = [24, 29, 34].map((x) => ({ x, y: 0 }));
        expect(linePath([...fast, ...slow]).match(/M/g)).toHaveLength(1);
    });

    it('judges a gap by its neighbours, however few or close they are', () => {
        const path = (...xs: number[]) => linePath(xs.map((x) => ({ x, y: 0 })));
        expect(path(0, 50)).toBe('M0 0L50 0');
        expect(path(0, 10, 50)).toBe('M0 0L10 0M50 0h0');
        expect(path(0, 0.5, 10)).toBe('M0 0L0.5 0M10 0h0');
    });

    it('draws a single reading as a dot, and nothing as nothing', () => {
        expect(linePath([{ x: 4, y: 5 }])).toBe('M4 5h0');
        expect(linePath([])).toBe('');
    });
});

describe('nearest', () => {
    it('finds the closest reading', () => {
        const readings = [10, 20, 30].map((utc_ms) => ({ id: String(utc_ms), utc_ms }));
        expect(nearest(readings, 24)?.utc_ms).toBe(20);
        expect(nearest(readings, 26)?.utc_ms).toBe(30);
        expect(nearest(readings, 25)?.utc_ms).toBe(20);
        expect(nearest(readings, -5)?.utc_ms).toBe(10);
        expect(nearest([], 5)).toBeUndefined();
    });
});

describe('smoothPath', () => {
    it('draws nothing for no points and a dot for one', () => {
        expect(smoothPath([])).toBe('');
        expect(smoothPath([{ x: 1, y: 2 }])).toBe('M1 2');
    });

    it('goes straight through points on a line', () => {
        const line = [0, 3, 9].map((x) => ({ x, y: 2 * x }));
        expect(smoothPath(line)).toBe('M0 0C1 2 2 4 3 6C5 10 7 14 9 18');
    });

    it('is level at a peak, so that it never rises above what was measured', () => {
        const peak = [
            { x: 0, y: 0 },
            { x: 3, y: 6 },
            { x: 6, y: 0 },
        ];
        expect(smoothPath(peak)).toBe('M0 0C1 2 2 6 3 6C4 6 5 2 6 0');
    });

    it('bends gently where the slope changes', () => {
        const bend = [
            { x: 0, y: 0 },
            { x: 3, y: 3 },
            { x: 6, y: 12 },
        ];
        expect(smoothPath(bend)).toBe('M0 0C1 1 2 1.5 3 3C4 4.5 5 9 6 12');
    });
});

describe('smoothPath on level stretches', () => {
    const through = (...heights: number[]) => smoothPath(heights.map((y, i) => ({ x: 3 * i, y })));

    it('stays level between equal values', () => {
        expect(through(5, 5, 5)).toBe('M0 5C1 5 2 5 3 5C4 5 5 5 6 5');
        expect(through(0, 0, 6)).toBe('M0 0C1 0 2 0 3 0C4 0 5 4 6 6');
        expect(through(6, 0, 0)).toBe('M0 6C1 4 2 0 3 0C4 0 5 0 6 0');
    });
});

describe('spaced', () => {
    it('leaves out what would come too close to the one before', () => {
        expect(spaced([0, 10, 29, 30, 61], 30)).toEqual([0, 30, 61]);
        expect(spaced([10, 29, 40], 30)).toEqual([10, 40]);
        expect(spaced([], 30)).toEqual([]);
    });
});
