import type { IconName } from '../lib/boxes';

/** Lines on a grid of 24 by 24. */
const PATHS: Record<IconName, string> = {
    board: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
    power: 'M13 3L5 13h6l-1 8 8-10h-6z',
    cloud: 'M7 18a4 4 0 010-8 5.5 5.5 0 0110.5-1A4.5 4.5 0 0117.5 18z',
    sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',
    move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
    card: 'M7 3h7l5 5v13H7zM10 7v3M13 7v3M10 17h6',
    pulse: 'M3 12h4l3-7 4 14 3-7h4',
    thermometer: 'M10 14V5a2 2 0 014 0v9a4 4 0 11-4 0z',
    network: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
    gauge: 'M4 18a9 9 0 1116 0M12 14l4-5',
    drop: 'M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z',
    turn: 'M20 12a8 8 0 11-2.5-5.8M20 3v4h-4',
    magnet: 'M5 4h4v8a3 3 0 006 0V4h4v8a7 7 0 01-14 0zM5 8h4M15 8h4',
    bars: 'M5 20v-6M10 20V8M15 20V4M20 20v-9',
    wave: 'M3 12c2-6 4-6 6 0s4 6 6 0 4-6 6 0',
    list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
};

export default function Icon({ name, className }: { name: IconName; className: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            className={`shrink-0 ${className}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d={PATHS[name]} />
        </svg>
    );
}
