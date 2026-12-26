import type { Reading } from './readings';

export interface Point {
    x: number;
    y: number | null;
}

/** A point whose value is not missing. */
export interface Known {
    x: number;
    y: number;
}

const ROUND_STEPS = [1, 2, 5, 10];
const INTERVALS = 3;

/** Round numbers, evenly spaced, that reach from at or below `min` to at or above `max`. */
export function niceTicks(min: number, max: number): number[] {
    if (min === max) {
        const room = Math.max(Math.abs(min) / 100, 0.5);
        return niceTicks(min - room, max + room);
    }
    const rough = (max - min) / INTERVALS;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const step = magnitude * (ROUND_STEPS.find((round) => round * magnitude >= rough) ?? 10);
    const first = Math.floor(min / step);
    const last = Math.ceil(max / step);
    const decimals = decimalsOf(step);

    return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(decimals)));
}

/** How many decimals it takes to write multiples of a round step. */
export function decimalsOf(step: number): number {
    return Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
}

/** An SVG path through the points, broken where a value is missing or readings stopped for a while. */
export function linePath(points: Point[]): string {
    const runs: Known[][] = [];

    points.forEach(({ x, y }, index) => {
        if (y === null) {
            return;
        }
        if (index === 0 || points[index - 1].y === null || isGap(points, index)) {
            runs.push([]);
        }
        runs[runs.length - 1].push({ x, y });
    });

    return runs.map(runPath).join('');
}

/** Whether the distance just before a point is much longer than the ones on both sides of it. */
function isGap(points: Point[], index: number): boolean {
    const distance = (i: number) => (i > 0 && i < points.length ? points[i].x - points[i - 1].x : 0);
    const usual = Math.max(distance(index - 1), distance(index + 1));

    return usual > 0 && distance(index) > 3 * usual;
}

function runPath(run: Known[]): string {
    const path = `M${run.map(pair).join('L')}`;

    return run.length === 1 ? `${path}h0` : path;
}

const round = (value: number) => Math.round(value * 100) / 100;
const pair = ({ x, y }: Known) => `${round(x)} ${round(y)}`;

/** A smooth SVG path through every point, from left to right, that never goes beyond two neighbours between them. */
export function smoothPath(points: Known[]): string {
    if (points.length === 0) {
        return '';
    }
    const steps = points.slice(1).map((to, i) => slopeOf(points[i], to));
    const slopes = points.map((_, i) => gentler(steps[i - 1] ?? steps[i], steps[i] ?? steps[i - 1]));
    const curves = points.slice(1).map((to, i) => {
        const from = points[i];
        const third = (to.x - from.x) / 3;
        const controls = [
            { x: from.x + third, y: from.y + slopes[i] * third },
            { x: to.x - third, y: to.y - slopes[i + 1] * third },
        ];

        return `C${[...controls, to].map(pair).join(' ')}`;
    });

    return `M${pair(points[0])}${curves.join('')}`;
}

const slopeOf = (from: Known, to: Known) => (to.y - from.y) / (to.x - from.x);

/** Between two slopes, closer to the flatter one: level where they point in different directions. */
const gentler = (a: number, b: number) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));

/** The positions, from left to right, that are at least `gap` after the one kept before. */
export function spaced(positions: number[], gap: number): number[] {
    return positions.reduce<number[]>(
        (kept, x) => (kept.length === 0 || x - kept[kept.length - 1] >= gap ? [...kept, x] : kept),
        [],
    );
}

export function nearest(readings: Reading[], utcMs: number): Reading | undefined {
    let best: Reading | undefined;
    for (const reading of readings) {
        if (!best || Math.abs(reading.utc_ms - utcMs) < Math.abs(best.utc_ms - utcMs)) {
            best = reading;
        }
    }

    return best;
}
