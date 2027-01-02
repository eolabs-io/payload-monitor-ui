import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';

import { during, followMotion, moved } from './motion';
import type { Motion } from './motion';
import { Stream, page, show, stubPage } from './streams.testing';

const movement = (x: number, z: number) => ({ 'VT-105X_m/s2': x, 'VT-105Y_m/s2': 0, 'VT-105Z_m/s2': z });
const send = (readings: object) =>
    Stream.open.forEach((stream) =>
        stream.dispatchEvent(new MessageEvent('update', { data: JSON.stringify(readings) })),
    );

beforeEach(stubPage);
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it('takes the tilt from each movement', () => {
    expect(moved(null, movement(9.81, 0)).up).toEqual([1, -0, 0]);
});

it('keeps the last tilt while a jolt hides gravity', () => {
    const before = moved(null, movement(9.81, 0));
    const jolt = moved(before, movement(20, 0));

    expect(jolt.readings['VT-105X_m/s2']).toBe(20);
    expect(jolt.up).toEqual(before.up);
    expect(moved(null, movement(20, 0)).up).toBeNull();
});

it('puts a movement over the latest reading, and leaves the rest', () => {
    const latest = { id: 'SF1-1', utc_ms: 5, 'TT-101_degC': 23, ...movement(0, 9.81) };

    expect(during(latest, null)).toEqual({ latest, tilt: [0, -0, 1] });
    expect(during(latest, moved(null, movement(9.81, 0)))).toEqual({
        latest: { ...latest, ...movement(9.81, 0) },
        tilt: [1, -0, 0],
    });
    expect(during(null, moved(null, movement(9.81, 0)))).toEqual({ latest: null, tilt: [1, -0, 0] });
    expect(during(null, null)).toEqual({ latest: null, tilt: null });
});

it('shows each movement at once, and lets go when they stop', () => {
    const show = vi.fn<(motion: Motion | null) => void>();
    const stop = followMotion('SF 1', show);
    expect(Stream.open.map(({ address }) => address)).toEqual(['/motion?device=SF%201']);

    send(movement(9.81, 0));
    vi.advanceTimersByTime(2000);
    send(movement(0, 9.81));
    expect(show.mock.calls.map(([motion]) => motion?.up)).toEqual([
        [1, -0, 0],
        [0, -0, 1],
    ]);

    vi.advanceTimersByTime(2999);
    expect(show).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1);
    expect(show).toHaveBeenLastCalledWith(null);
    stop();
});

it('does not keep a tilt from before the movements stopped', () => {
    const show = vi.fn<(motion: Motion | null) => void>();
    const stop = followMotion('SF1', show);

    send(movement(9.81, 0));
    vi.advanceTimersByTime(3000);
    send(movement(20, 0));
    expect(show.mock.lastCall?.[0]?.up).toBeNull();
    stop();
});

it('does not watch the board from a hidden page', () => {
    const stop = followMotion('SF1', vi.fn());

    show(false);
    expect(Stream.open).toHaveLength(0);
    show(true);
    expect(Stream.open).toHaveLength(1);
    stop();
    expect(Stream.open).toHaveLength(0);
});

it('shows nothing more once the page is left', () => {
    page.hidden = false;
    const show = vi.fn();
    const stop = followMotion('SF1', show);

    send(movement(9.81, 0));
    stop();
    vi.advanceTimersByTime(5000);
    expect(show).toHaveBeenCalledTimes(1);
});
