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

/** A chip on the I2C bus and the instruments it provides. */
export interface Chip {
    name: string;
    address: string;
    tags: string[];
}

export interface Assembly {
    /** The wiring designator in the firmware's docs/TAGS.md. */
    id: string;
    title: string;
    part: string;
    /** What a person needs to know to read its values. */
    note?: string;
    /** The board to buy, by maker and number. */
    board: string;
    /** The maker's page for that board. */
    url: string;
    chips: Chip[];
    measurements: Measurement[];
}

const ASSEMBLIES = [
    {
        id: 'A1',
        title: 'Main board',
        part: 'NXP FRDM-RW612',
        board: 'NXP FRDM-RW612',
        url: 'https://www.nxp.com/design/design-center/development-boards-and-designs/FRDM-RW612',
        chips: [{ name: 'P3T1755', address: '0x48', tags: ['TT-101'] }],
    },
    {
        id: 'A2',
        title: 'Environment',
        part: 'BME280 on SparkFun SEN-15440',
        board: 'SparkFun SEN-15440',
        url: 'https://www.sparkfun.com/products/15440',
        chips: [{ name: 'BME280', address: '0x77', tags: ['TT-102', 'PT-103', 'MT-104'] }],
    },
    {
        id: 'A3',
        title: 'Motion and magnetic field',
        part: 'ISM330DHCX and MMC5983MA on SparkFun SEN-19895',
        board: 'SparkFun SEN-19895',
        url: 'https://www.sparkfun.com/products/19895',
        chips: [
            { name: 'ISM330DHCX', address: '0x6B', tags: ['VT-105', 'ST-106'] },
            { name: 'MMC5983MA', address: '0x30', tags: ['XT-107'] },
        ],
    },
    {
        id: 'A4',
        title: 'Recorder',
        part: 'Qwiic OpenLog, SparkFun DEV-15164',
        note: 'Saves every reading to a microSD card on the device. It measures nothing itself, so it has no live value.',
        board: 'SparkFun DEV-15164',
        url: 'https://www.sparkfun.com/products/15164',
        chips: [{ name: 'Qwiic OpenLog', address: '0x2A', tags: ['UR-108'] }],
    },
    {
        id: 'A5',
        title: 'Light',
        part: 'TCS3448 on Adafruit 6525',
        note: 'Counts are not a unit of light. Compare a band with itself over time, not with other bands.',
        board: 'Adafruit 6525',
        url: 'https://www.adafruit.com/product/6525',
        chips: [{ name: 'TCS3448', address: '0x59', tags: ['AT-109'] }],
    },
    {
        id: 'A6',
        title: 'Chip power',
        part: 'INA228 on Adafruit 5832',
        note: 'Covers the RW612 chip and its radio, not the rest of the board. Current and power are averages since the reading before.',
        board: 'Adafruit 5832',
        url: 'https://www.adafruit.com/product/5832',
        chips: [{ name: 'INA228', address: '0x40', tags: ['ET-110', 'IT-111', 'JT-112'] }],
    },
];

export function tagsOf({ chips }: Pick<Assembly, 'chips'>): string[] {
    return chips.flatMap(({ tags }) => tags);
}

/** The parts of the device with what each measures, then any readings that newer firmware added. */
export function assembliesFor(latest: Reading | null): Assembly[] {
    const measurements = chartsFor(latest ? [latest] : []).flatMap(({ title, unit, decimals, series }) =>
        series.map(({ name, label }) => ({ name, tag: name.split('_')[0], title, label, unit, decimals })),
    );
    const assemblies = ASSEMBLIES.map((assembly) => ({
        ...assembly,
        measurements: measurements.filter(({ tag }) => tagsOf(assembly).some((known) => tag.startsWith(known))),
    }));
    const placed = new Set(assemblies.flatMap((assembly) => assembly.measurements));
    const added = measurements.filter((measurement) => !placed.has(measurement));

    return added.length === 0
        ? assemblies
        : [
              ...assemblies,
              {
                  id: 'New',
                  title: 'Other readings',
                  part: 'Not described here yet',
                  board: '',
                  url: '',
                  chips: [],
                  measurements: added,
              },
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
    /** Why the chip last restarted: a sum of bits, or 0 if it recorded nothing. */
    reset_causes?: number | null;
}

export const STATES = { ok: '✓ OK', degraded: '! Degraded', offline: '✕ Offline' };
export const NETWORKS = { wired: 'Wired', wifi: 'Wi-Fi, the backup', none: 'None' };

/** In the order of their bits. */
const RESTART_CAUSES = [
    'software',
    'processor lockup',
    'watchdog',
    'debugger',
    'code watchdog',
    'tamper response',
    'reset line',
];

export function restartCause(bits: number | null | undefined): string {
    if (typeof bits !== 'number') {
        return 'not reported';
    }

    return RESTART_CAUSES.filter((_, bit) => (bits >> bit) & 1).join(', ') || 'none recorded';
}

/** A problem as the board names it, with what that instrument is. */
export function problemName(problem: string): string {
    if (problem === 'clock') {
        return 'clock not synced in the last hour';
    }
    const assembly = assembliesFor(null).find((candidate) => tagsOf(candidate).includes(problem));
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
