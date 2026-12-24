import type { Reading } from './readings';

export interface Point {
    x: number;
    y: number | null;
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

    return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(decimals)) + 0);
}

/** How many decimals it takes to write multiples of a round step. */
export function decimalsOf(step: number): number {
    return Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
}

/** An SVG path through the points, broken where a value is missing or readings stopped for a while. */
export function linePath(points: Point[]): string {
    const runs: { x: number; y: number }[][] = [];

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

function runPath(run: { x: number; y: number }[]): string {
    const path = `M${run.map(({ x, y }) => `${round(x)} ${round(y)}`).join('L')}`;

    return run.length === 1 ? `${path}h0` : path;
}

const round = (value: number) => Math.round(value * 100) / 100;

export function nearest(readings: Reading[], utcMs: number): Reading | undefined {
    let best: Reading | undefined;
    for (const reading of readings) {
        if (!best || Math.abs(reading.utc_ms - utcMs) < Math.abs(best.utc_ms - utcMs)) {
            best = reading;
        }
    }

    return best;
}
