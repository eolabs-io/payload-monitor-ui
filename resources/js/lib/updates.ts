import { router, usePoll } from '@inertiajs/react';
import { useEffect } from 'react';

/** Refreshing at least this often shows what changes without news, such as a board that falls silent. */
const POLL_MS = 5000;
/** However much news there is, a page refreshes no more often than this. */
const GAP_MS = 1000;

/** Fetches a page's data again when its board has news, and every few seconds anyway. */
export function useLiveUpdates(device: string | null) {
    usePoll(POLL_MS);
    useEffect(() => {
        const address = device === null ? '/updates' : `/updates?device=${device}`;

        return follow(address, (done) => router.reload({ onFinish: done }));
    }, [device]);
}

/** Calls `refresh` when there is news, unless the page is hidden. Returns how to stop. */
export function follow(address: string, refresh: (done: () => void) => void): () => void {
    let stream: EventSource | null = null;
    let steps = 0; // left until the next refresh may start
    let again = false;

    const step = () => {
        steps -= 1;
        if (steps === 0 && again) {
            start();
        }
    };
    const start = () => {
        again = steps > 0;
        if (!again) {
            steps = 2;
            setTimeout(step, GAP_MS);
            refresh(step);
        }
    };
    const open = () => {
        stream = new EventSource(address);
        stream.addEventListener('update', start);
    };
    const close = () => {
        stream?.close();
        stream = null;
        again = false;
    };
    // Browsers allow few open streams, so a hidden page gives its own up.
    const showOrHide = () => {
        close();
        if (!document.hidden) {
            open();
            start();
        }
    };

    if (!document.hidden) {
        open();
    }
    document.addEventListener('visibilitychange', showOrHide);

    return () => {
        document.removeEventListener('visibilitychange', showOrHide);
        close();
    };
}
