import { NETWORKS, assembliesFor, problemName, tagsOf } from './device';
import type { Assembly, Status } from './device';
import { lightOf, measured } from './instruments';
import { formatValue, valueOf } from './readings';
import type { Reading } from './readings';

/** The drawings in components/Icon.tsx. */
export type IconName =
    | 'board'
    | 'power'
    | 'cloud'
    | 'sun'
    | 'move'
    | 'card'
    | 'pulse'
    | 'thermometer'
    | 'network'
    | 'gauge'
    | 'drop'
    | 'turn'
    | 'magnet'
    | 'bars'
    | 'wave'
    | 'list';

export interface Row {
    icon: IconName;
    label: string;
    value: string;
    unit?: string;
    /** Whether the value itself is good or bad news. */
    mood?: 'good' | 'bad';
}

/** An assembly in brief. */
export interface Box {
    assembly: Assembly;
    title: string;
    icon: IconName;
    /** What it does, in a sentence. */
    about: string;
    rows: Row[];
}

interface Now {
    latest: Reading | null;
    status: Status | null;
}

type Line = (now: Now) => Row;

/** The line of one instrument. `start` is how the name of its measurement starts. */
const reads =
    (icon: IconName, label: string, start: string): Line =>
    ({ latest, status }) => {
        const { value, unit, decimals } = measured(start, latest);
        const broken = isLive(status) && status.problems.some((problem) => start.startsWith(problem));

        return value === null && broken
            ? { icon, label, value: 'No reading', mood: 'bad' }
            : { icon, label, value: formatValue(value, decimals), unit };
    };

const says =
    (icon: IconName, label: string, value: string): Line =>
    () => ({ icon, label, value });

const boardState: Line = ({ status }) => {
    const words = { ok: 'OK', degraded: 'Degraded', offline: 'Offline' };
    const row: Row = { icon: 'pulse', label: 'Status', value: '–' };

    return status ? { ...row, value: words[status.state], mood: status.state === 'ok' ? 'good' : 'bad' } : row;
};

const network: Line = ({ status }) => ({
    icon: 'network',
    label: 'Network',
    value: isLive(status) ? NETWORKS[status.network] : '–',
    mood: isLive(status) && status.network === 'none' ? 'bad' : undefined,
});

const recorder: Line = ({ status }) => {
    const row: Row = { icon: 'pulse', label: 'Status', value: '–' };
    if (!isLive(status)) {
        return row;
    }

    return status.problems.includes('UR-108')
        ? { ...row, value: 'Not working', mood: 'bad' }
        : { ...row, value: 'Working', mood: 'good' };
};

const bands: Line = ({ latest }) => {
    const all = lightOf(latest, {}).bands;

    return {
        icon: 'bars',
        label: 'Color bands',
        value: `${all.filter(({ value }) => value !== null).length} of ${all.length}`,
    };
};

type Design = Pick<Box, 'title' | 'icon' | 'about'> & { id: string; lines: Line[] };

/** Three lines each, so that the boxes and the wires between them line up. */
const GROUPS: { name: string; designs: Design[] }[] = [
    {
        name: 'Controller',
        designs: [
            {
                id: 'A1',
                title: 'Main board',
                icon: 'board',
                about: 'Reads the sensors, keeps time and sends the readings.',
                lines: [boardState, reads('thermometer', 'Board temperature', 'TT-101'), network],
            },
            {
                id: 'A6',
                title: 'Chip power',
                icon: 'power',
                about: 'What the main chip and its radio use.',
                lines: [
                    reads('power', 'Voltage', 'ET-110'),
                    reads('wave', 'Current', 'IT-111'),
                    reads('gauge', 'Power', 'JT-112'),
                ],
            },
        ],
    },
    {
        name: 'Surroundings',
        designs: [
            {
                id: 'A2',
                title: 'Environment',
                icon: 'cloud',
                about: 'The air around the payload.',
                lines: [
                    reads('thermometer', 'Air temperature', 'TT-102'),
                    reads('gauge', 'Air pressure', 'PT-103'),
                    reads('drop', 'Humidity', 'MT-104'),
                ],
            },
            {
                id: 'A5',
                title: 'Light',
                icon: 'sun',
                about: 'Light in 12 color bands, and all visible light together.',
                lines: [
                    reads('sun', 'All visible', 'AT-109_clear'),
                    reads('wave', 'Near infrared', 'AT-109_855nm'),
                    bands,
                ],
            },
        ],
    },
    {
        name: 'Movement and storage',
        designs: [
            {
                id: 'A3',
                title: 'Motion',
                icon: 'move',
                about: 'Acceleration, rotation and magnetic field in three directions.',
                lines: [
                    reads('move', 'Acceleration', 'VT-105'),
                    reads('turn', 'Rotation', 'ST-106'),
                    reads('magnet', 'Magnetic field', 'XT-107'),
                ],
            },
            {
                id: 'A4',
                title: 'Recorder',
                icon: 'card',
                about: 'Keeps a copy on the device.',
                lines: [recorder, says('card', 'Saves to', 'microSD card'), says('list', 'Saves', 'Every reading')],
            },
        ],
    },
];

/** The device's boards in brief, then any readings that newer firmware added. */
export function groupsFor(latest: Reading | null, status: Status | null): { name: string; boxes: Box[] }[] {
    const assemblies = assembliesFor(latest);
    const groups = GROUPS.map(({ name, designs }) => ({
        name,
        boxes: designs.flatMap(({ id, lines, ...design }) =>
            assemblies
                .filter((assembly) => assembly.id === id)
                .map((assembly) => ({ ...design, assembly, rows: lines.map((line) => line({ latest, status })) })),
        ),
    }));
    const added = assemblies.find(({ id }) => id === 'New');

    return added ? [...groups, { name: 'New', boxes: [addedBox(added, latest)] }] : groups;
}

function addedBox(assembly: Assembly, latest: Reading | null): Box {
    return {
        assembly,
        title: assembly.title,
        icon: 'list',
        about: 'Sent by newer firmware and not described here yet.',
        rows: assembly.measurements.slice(0, 3).map(({ name, title, unit, decimals }) => ({
            icon: 'gauge',
            label: title,
            value: formatValue(valueOf(latest, name), decimals),
            unit,
        })),
    };
}

/** What a person should know before trusting an assembly's values, if anything. */
export function alertFor(assembly: Assembly, status: Status | null): string | null {
    if (status?.state === 'offline') {
        return 'The board is offline. This is how it was when last heard from.';
    }
    const isMain = assembly.id === 'A1';
    const problems = (status?.problems ?? []).filter((problem) => isMain || tagsOf(assembly).includes(problem));

    return problems.length === 0
        ? null
        : `${isMain ? 'Problems' : 'Not working'}: ${problems.map(problemName).join(', ')}`;
}

function isLive(status: Status | null): status is Status {
    return status !== null && status.state !== 'offline';
}
