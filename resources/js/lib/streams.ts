interface Listener {
    hear: (event: MessageEvent<string>) => void;
    /** The page is shown again, and may have missed something. */
    shown?: () => void;
    hidden?: () => void;
}

/**
 * Listens to the server's events at an address, except while the page is hidden: browsers allow few open streams.
 * Returns how to stop.
 */
export function listen(address: string, { hear, shown, hidden }: Listener): () => void {
    let stream: EventSource | null = null;

    const open = () => {
        stream = new EventSource(address);
        stream.addEventListener('update', hear);
    };
    const close = () => {
        stream?.close();
        stream = null;
        hidden?.();
    };
    const showOrHide = () => {
        close();
        if (!document.hidden) {
            open();
            shown?.();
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
