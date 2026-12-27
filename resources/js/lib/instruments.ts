import { NETWORKS, assembliesFor, problemName, tagsOf } from './device';
import type { Status } from './device';
import { valueOf } from './readings';
import type { Reading } from './readings';
import { ago } from './time';

export interface Dial {
    title: string;
    tag: string;
    unit: string;
    decimals: number;
    low: number;
    high: number;
    value: number | null;
    /** How far the value is from low to high, from 0 to 1. */
    share: number | null;
}

export interface LightBand {
    /** The wavelength it sees best. */
    nm: number;
    value: number | null;
    /** Its highest value today. */
    high: number | null;
}

export interface Light {
    bands: LightBand[];
    /** All visible light together, and that as a part of its highest today, from 0 to 1. */
    clear: { value: number | null; share: number | null };
}

export interface Check {
    /** The assembly it is about, if any. */
    id: string | null;
    name: string;
    result: 'ok' | 'problem' | 'unknown';
    detail: string;
}

/** From the sensors' datasheets and the ranges the firmware sets. They are not limits for the payload. */
const SCALES = [
    { title: 'Board temperature', tag: 'TT-101', low: -40, high: 125 },
    { title: 'Air temperature', tag: 'TT-102', low: -40, high: 85 },
    { title: 'Air pressure', tag: 'PT-103', low: 0.3, high: 1.1 },
    { title: 'Humidity', tag: 'MT-104', low: 0, high: 100 },
    // 4 g in each direction.
    { title: 'Acceleration', tag: 'VT-105', low: 0, high: 39 },
    { title: 'Rotation', tag: 'ST-106', low: 0, high: 500 },
    { title: 'Chip current', tag: 'IT-111', low: 0, high: 2.7 },
    // The highest current at 3.3 V.
    { title: 'Chip power', tag: 'JT-112', low: 0, high: 8.9 },
];

const ASSEMBLIES = assembliesFor(null);
const MEASUREMENTS = ASSEMBLIES.flatMap(({ measurements }) => measurements);

export interface Measured {
    unit: string;
    decimals: number;
    value: number | null;
    /** Whether the value is the total of several directions. */
    isTotal: boolean;
}

/** The value of the measurement whose name starts like this, or the total if there is one for each direction. */
export function measured(start: string, latest: Reading | null): Measured {
    const parts = MEASUREMENTS.filter(({ name }) => name.startsWith(start));
    const values = parts.map(({ name }) => valueOf(latest, name));
    const [{ unit, decimals }] = parts;
    const isTotal = parts.length > 1;

    return { unit, decimals, value: isTotal ? total(values) : values[0], isTotal };
}

export function dialsFor(latest: Reading | null): Dial[] {
    return SCALES.map((scale) => {
        const { unit, decimals, value, isTotal } = measured(scale.tag, latest);

        return {
            ...scale,
            tag: isTotal ? `${scale.tag}, total` : scale.tag,
            unit,
            decimals,
            value,
            share: value === null ? null : shareOf(value - scale.low, scale.high - scale.low),
        };
    });
}

/** The length of a vector, which is known only when all of its directions are. */
function total(values: (number | null)[]): number | null {
    const known = values.filter((value) => value !== null);

    return known.length === values.length ? Math.hypot(...known) : null;
}

const shareOf = (part: number, whole: number) => Math.min(Math.max(part / whole, 0), 1);

const CLEAR = 'AT-109_clear_counts';
const BANDS = MEASUREMENTS.filter(({ tag, name }) => tag === 'AT-109' && name !== CLEAR);

export function lightOf(latest: Reading | null, dayHighs: Record<string, number>): Light {
    const value = valueOf(latest, CLEAR);
    const high = dayHighs[CLEAR];

    return {
        bands: BANDS.map(({ name, label }) => ({
            nm: Number.parseInt(label),
            value: valueOf(latest, name),
            high: dayHighs[name] ?? null,
        })),
        clear: { value, share: value !== null && high > 0 ? shareOf(value, high) : null },
    };
}

export function checksFor(status: Status | null): Check[] {
    const live = status?.state === 'offline' ? null : status;
    const subjects = [
        ...ASSEMBLIES.map((assembly) => ({
            id: assembly.id,
            name: assembly.title,
            judge: ({ problems }: Status) => judgeInstruments(problems.filter((tag) => tagsOf(assembly).includes(tag))),
        })),
        { id: null, name: 'Clock', judge: judgeClock },
        { id: null, name: 'Network', judge: judgeNetwork },
    ];

    return subjects.map(({ id, name, judge }) => ({
        id,
        name,
        ...(live ? judge(live) : { result: 'unknown' as const, detail: 'Not known' }),
    }));
}

type Judgement = Pick<Check, 'result' | 'detail'>;

function judgeInstruments(problems: string[]): Judgement {
    return problems.length === 0
        ? { result: 'ok', detail: 'OK' }
        : { result: 'problem', detail: `Not working: ${problems.map(problemName).join(', ')}` };
}

function judgeClock(status: Status): Judgement {
    if (status.problems.includes('clock')) {
        return { result: 'problem', detail: 'Not synced in the last hour' };
    }
    if (status.clock_age_s === null) {
        return { result: 'problem', detail: 'Never synced' };
    }

    return status.clock_age_s === undefined
        ? { result: 'unknown', detail: 'Not reported' }
        : { result: 'ok', detail: `Synced ${ago(status.clock_age_s * 1000)}` };
}

function judgeNetwork({ network }: Status): Judgement {
    return { result: network === 'none' ? 'problem' : 'ok', detail: NETWORKS[network] };
}

export function troubledAssemblies(checks: Check[]): string[] {
    return checks.flatMap(({ id, result }) => (id !== null && result === 'problem' ? id : []));
}
