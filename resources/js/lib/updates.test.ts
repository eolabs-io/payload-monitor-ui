import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';

import { Stream, page, show, stubPage } from './streams.testing';
import { follow } from './updates';

const news = () => Stream.open.forEach((stream) => stream.dispatchEvent(new Event('update')));

beforeEach(stubPage);

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it('refreshes at once when there is news', () => {
    const refresh = vi.fn((done: () => void) => done());
    const stop = follow('/updates?device=SF1', refresh);

    expect(Stream.open.map(({ address }) => address)).toEqual(['/updates?device=SF1']);
    expect(refresh).not.toHaveBeenCalled();
    news();
    expect(refresh).toHaveBeenCalledTimes(1);
    stop();
});

it('refreshes at most once a second, and never misses the last news', () => {
    const refresh = vi.fn((done: () => void) => done());
    const stop = follow('/updates', refresh);

    news();
    news();
    news();
    vi.advanceTimersByTime(999);
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(5000);
    expect(refresh).toHaveBeenCalledTimes(2);
    stop();
});

it('waits for a slow refresh before the next', () => {
    const finish: (() => void)[] = [];
    const refresh = vi.fn((done: () => void) => void finish.push(done));
    const stop = follow('/updates', refresh);

    news();
    news();
    vi.advanceTimersByTime(3000);
    expect(refresh).toHaveBeenCalledTimes(1);
    finish[0]();
    expect(refresh).toHaveBeenCalledTimes(2);
    stop();
});

it('lets go while the page is hidden, and catches up when it is shown', () => {
    const refresh = vi.fn((done: () => void) => done());
    const stop = follow('/updates', refresh);

    show(false);
    expect(Stream.open).toHaveLength(0);
    show(true);
    expect(Stream.open).toHaveLength(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    stop();
});

it('does not listen from a page that opens hidden', () => {
    page.hidden = true;
    const stop = follow('/updates', vi.fn());

    expect(Stream.open).toHaveLength(0);
    stop();
});

it('does nothing more once the page is left', () => {
    const refresh = vi.fn((done: () => void) => done());
    const stop = follow('/updates', refresh);

    news();
    news();
    stop();
    vi.advanceTimersByTime(5000);
    show(false);
    show(true);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(Stream.open).toHaveLength(0);
});
