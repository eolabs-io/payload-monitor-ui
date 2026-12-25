import { chartsFor } from './readings';
import type { Reading } from './readings';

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
    measurements: Measurement[];
}

const LIVE_MS = 60_000;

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
        tags: [],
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
    const assemblies = ASSEMBLIES.map(({ tags, ...assembly }) => ({
        ...assembly,
        measurements: measurements.filter(({ tag }) => tags.some((known) => tag.startsWith(known))),
    }));
    const placed = new Set(assemblies.flatMap((assembly) => assembly.measurements));
    const added = measurements.filter((measurement) => !placed.has(measurement));

    return added.length === 0
        ? assemblies
        : [...assemblies, { id: 'New', title: 'Other readings', part: 'Not described here yet', measurements: added }];
}

/** Whether a board was heard from recently enough to call its values live. */
export function isLive(elapsedMs: number): boolean {
    return elapsedMs < LIVE_MS;
}
