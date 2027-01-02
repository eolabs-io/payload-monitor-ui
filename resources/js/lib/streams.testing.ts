import { vi } from 'vite-plus/test';

/** Stands in for the browser's event streams. */
export class Stream extends EventTarget {
    static open: Stream[] = [];

    constructor(readonly address: string) {
        super();
        Stream.open.push(this);
    }

    close() {
        Stream.open = Stream.open.filter((stream) => stream !== this);
    }
}

export const page = Object.assign(new EventTarget(), { hidden: false });

export function show(shown: boolean) {
    page.hidden = !shown;
    page.dispatchEvent(new Event('visibilitychange'));
}

export function stubPage() {
    vi.useFakeTimers();
    vi.stubGlobal('EventSource', Stream);
    vi.stubGlobal('document', page);
    page.hidden = false;
    Stream.open = [];
}
