import { chartsFor } from './readings';
import type { Reading } from './readings';
import { ago, duration } from './time';

export interface Measurement {
    /** The reading's name, such as `VT-105X_m/s2`. */
    name: string;
    tag: string;
    title: string;
    label: string;
    unit: string;
    decimals: number;
}

export interface Assembly {
    /** The wiring designator in the firmware's TAGS.md. */
    id: string;
    title: string;
    part: string;
    /** What a person needs to know to read its values. */
    note?: string;
    /** The instruments on it. */
    tags: string[];
    measurements: Measurement[];
}

const ASSEMBLIES = [
    { id: 'A1', title: 'Main board', part: 'NXP FRDM-RW612', tags: ['TT-101'] },
    { id: 'A2', title: 'Air', part: 'BME280 on SparkFun SEN-15440', tags: ['TT-102', 'PT-103', 'MT-104'] },
    {
        id: 'A3',
        title: 'Motion and magnetic field',
        part: 'ISM330DHCX and MMC5983MA on SparkFun SEN-19895',
        tags: ['VT-105', 'ST-106', 'XT-107'],
    },
    {
        id: 'A4',
        title: 'Recorder',
        part: 'Qwiic OpenLog, SparkFun DEV-15164',
        note: 'Saves every reading to a microSD card on the device. It measures nothing itself, so it has no live value.',
        tags: ['UR-108'],
    },
    {
        id: 'A5',
        title: 'Light',
        part: 'TCS3448 on Adafruit 6525',
        note: 'Counts are not a unit of light. Compare a band with itself over time, not with other bands.',
        tags: ['AT-109'],
    },
    {
        id: 'A6',
        title: 'Chip power',
        part: 'INA228 on Adafruit 5832',
        note: 'Covers the RW612 chip and its radio, not the rest of the board. Current and power are averages since the reading before.',
        tags: ['ET-110', 'IT-111', 'JT-112'],
    },
];

/** The parts of the device with what each measures, then any readings that newer firmware added. */
export function assembliesFor(latest: Reading | null): Assembly[] {
    const measurements = chartsFor(latest ? [latest] : []).flatMap(({ title, unit, decimals, series }) =>
        series.map(({ name, label }) => ({ name, tag: name.split('_')[0], title, label, unit, decimals })),
    );
    const assemblies = ASSEMBLIES.map((assembly) => ({
        ...assembly,
        measurements: measurements.filter(({ tag }) => assembly.tags.some((known) => tag.startsWith(known))),
    }));
    const placed = new Set(assemblies.flatMap((assembly) => assembly.measurements));
    const added = measurements.filter((measurement) => !placed.has(measurement));

    return added.length === 0
        ? assemblies
        : [
              ...assemblies,
              { id: 'New', title: 'Other readings', part: 'Not described here yet', tags: [], measurements: added },
          ];
}

/** The latest status of a board. The firmware's docs/api.md explains each part. */
export interface Status {
    state: 'ok' | 'degraded' | 'offline';
    /** Tags of instruments that do not work, and `clock`. */
    problems: string[];
    network: 'wired' | 'wifi' | 'none';
    uptime_s?: number | null;
    clock_age_s?: number | null;
    waiting?: number | null;
    lost?: number | null;
    sample_interval_s?: number | null;
    send_interval_s: number;
}

const NETWORKS = { wired: 'Wired', wifi: 'Wi-Fi, the backup', none: 'None' };

/** A problem as the board names it, with what that instrument is. */
export function problemName(problem: string): string {
    if (problem === 'clock') {
        return 'clock not synced in the last hour';
    }
    const assembly = assembliesFor(null).find(({ tags }) => tags.includes(problem));
    const measurement = assembly?.measurements.find(({ tag }) => tag.startsWith(problem));
    const title = measurement?.title ?? assembly?.title;

    return title ? `${problem} ${title.toLowerCase()}` : problem;
}

/** Everything in a status except its state and problems, in words. */
export function factsOf(status: Status): { name: string; value: string }[] {
    return [
        { name: 'Network', value: NETWORKS[status.network] },
        { name: 'Running for', value: inWords(status.uptime_s, (s) => duration(s * 1000)) },
        {
            name: 'Clock synced',
            value: status.clock_age_s === null ? 'Never' : inWords(status.clock_age_s, (s) => ago(s * 1000)),
        },
        { name: 'Takes a sample', value: inWords(status.sample_interval_s, every) },
        { name: 'Sends', value: inWords(status.send_interval_s, every) },
        { name: 'Waiting to be sent', value: inWords(status.waiting, readings) },
        { name: 'Lost since power-up', value: inWords(status.lost, readings) },
    ];
}

const every = (seconds: number) => `Every ${seconds} s`;
const readings = (count: number) => `${count} ${count === 1 ? 'reading' : 'readings'}`;

function inWords(value: number | null | undefined, words: (value: number) => string): string {
    return typeof value === 'number' ? words(value) : '–';
}
