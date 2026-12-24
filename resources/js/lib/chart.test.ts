import { describe, expect, it } from 'vite-plus/test';

import { decimalsOf, linePath, nearest, niceTicks } from './chart';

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
