/** Calls `leave` when a person clicks or moves outside an open menu, or presses Escape. Returns how to stop. */
export function whenLeft(
    isInside: (target: EventTarget | null) => boolean,
    leave: (how: 'elsewhere' | 'escape') => void,
): () => void {
    const onMove = ({ target }: Event) => {
        if (!isInside(target)) {
            leave('elsewhere');
        }
    };
    const onKey = ({ key }: KeyboardEvent) => {
        if (key === 'Escape') {
            leave('escape');
        }
    };
    document.addEventListener('pointerdown', onMove);
    document.addEventListener('focusin', onMove);
    document.addEventListener('keydown', onKey);

    return () => {
        document.removeEventListener('pointerdown', onMove);
        document.removeEventListener('focusin', onMove);
        document.removeEventListener('keydown', onKey);
    };
}
