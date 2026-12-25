import { expect, it } from 'vite-plus/test';

import { ago, duration } from './time';

it('says how long ago in the largest whole unit', () => {
    const second = 1000;
    expect(ago(400)).toBe('just now');
    expect(ago(-5 * second)).toBe('just now');
    expect(ago(999)).toBe('just now');
    expect(ago(second)).toBe('1 s ago');
    expect(ago(59 * second)).toBe('59 s ago');
    expect(ago(60 * second)).toBe('1 min ago');
    expect(ago(3600 * second)).toBe('1 h ago');
    expect(ago(48 * 3600 * second)).toBe('2 days ago');
    expect(ago(25 * 3600 * second)).toBe('1 day ago');
});

it('says how long something lasted', () => {
    expect(duration(0)).toBe('0 s');
    expect(duration(90_000)).toBe('1 min');
    expect(duration(2 * 86_400_000)).toBe('2 days');
});
