import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';

import { startAnalytics } from './analytics';

const append = vi.fn();
const page: { dataLayer?: IArguments[] } = {};

beforeEach(() => {
    append.mockClear();
    delete page.dataLayer;
    vi.stubGlobal('window', page);
    vi.stubGlobal('document', { createElement: () => ({}), head: { append } });
});

afterEach(() => {
    vi.unstubAllGlobals();
});

it('loads nothing without a measurement ID', () => {
    startAnalytics(undefined);
    startAnalytics('');

    expect(append).not.toHaveBeenCalled();
    expect(page.dataLayer).toBeUndefined();
});

it("loads Google's script for the measurement ID", () => {
    startAnalytics('G-TEST123');

    expect(append).toHaveBeenCalledExactlyOnceWith({
        async: true,
        src: 'https://www.googletagmanager.com/gtag/js?id=G-TEST123',
    });
});

it('queues the start time and the measurement ID as the script reads them', () => {
    startAnalytics('G-TEST123');

    // Google's script skips plain arrays: only `arguments` objects count as commands.
    expect(page.dataLayer?.map((command) => Object.prototype.toString.call(command))).toEqual([
        '[object Arguments]',
        '[object Arguments]',
    ]);
    expect(page.dataLayer?.map((command) => Array.from(command))).toEqual([
        ['js', expect.any(Date)],
        ['config', 'G-TEST123'],
    ]);
});
