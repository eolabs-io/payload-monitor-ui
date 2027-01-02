/** Values by the name of what was measured. */
export type Readings = Record<string, number | string | null>;

/** One round of readings, as the board sent it. Names are explained in the firmware's docs/TAGS.md. */
export interface Reading {
    id: string;
    utc_ms: number;
    [measurement: string]: number | string | null;
}

export interface Series {
    /** The reading's name, such as `TT-101_degC`. */
    name: string;
    label: string;
}

export interface Chart {
    title: string;
    tag: string;
    unit: string;
    decimals: number;
    series: Series[];
}

const axes = (tag: string, unit: string): Series[] =>
    ['X', 'Y', 'Z'].map((axis) => ({ name: `${tag}${axis}_${unit}`, label: axis }));

const light = (range: string, ...nanometres: number[]): Chart => ({
    title: `Light, ${range}`,
    tag: 'AT-109',
    unit: 'counts',
    decimals: 1,
    series: nanometres.map((nm) => ({ name: `AT-109_${nm}nm_counts`, label: `${nm} nm` })),
});

const INSTRUMENTS: Chart[] = [
    {
        title: 'Temperature',
        tag: 'TT-101, TT-102',
        unit: '°C',
        decimals: 2,
        series: [
            { name: 'TT-101_degC', label: 'Board' },
            { name: 'TT-102_degC', label: 'Air' },
        ],
    },
    {
        title: 'Air pressure',
        tag: 'PT-103',
        unit: 'bar',
        decimals: 4,
        series: [{ name: 'PT-103_bar', label: 'Absolute' }],
    },
    {
        title: 'Humidity',
        tag: 'MT-104',
        unit: '%RH',
        decimals: 1,
        series: [{ name: 'MT-104_%RH', label: 'Relative' }],
    },
    { title: 'Acceleration', tag: 'VT-105', unit: 'm/s²', decimals: 2, series: axes('VT-105', 'm/s2') },
    { title: 'Rotation', tag: 'ST-106', unit: 'deg/s', decimals: 2, series: axes('ST-106', 'deg/s') },
    { title: 'Magnetic field', tag: 'XT-107', unit: 'µT', decimals: 1, series: axes('XT-107', 'uT') },
    light('violet to blue', 407, 424, 450),
    light('blue to green', 473, 516, 546),
    light('green to red', 560, 596, 636),
    light('red to near infrared', 687, 748, 855),
    { ...light('all visible'), series: [{ name: 'AT-109_clear_counts', label: 'Clear' }] },
    {
        title: 'Chip voltage',
        tag: 'ET-110',
        unit: 'V',
        decimals: 3,
        series: [{ name: 'ET-110_V', label: 'At that moment' }],
    },
    {
        title: 'Chip current',
        tag: 'IT-111',
        unit: 'A',
        decimals: 4,
        series: [{ name: 'IT-111_A', label: 'Average since the last reading' }],
    },
    {
        title: 'Chip power',
        tag: 'JT-112',
        unit: 'W',
        decimals: 3,
        series: [{ name: 'JT-112_W', label: 'Average since the last reading' }],
    },
];

const KNOWN = new Set(INSTRUMENTS.flatMap((chart) => chart.series.map((series) => series.name)));

/** The known instruments, then one chart for each reading that newer firmware may have added. */
export function chartsFor(readings: Reading[]): Chart[] {
    const added = columnsOf(readings).filter((name) => !KNOWN.has(name));

    return [...INSTRUMENTS, ...added.map(chartForUnknown)];
}

function chartForUnknown(name: string): Chart {
    const [tag, ...unit] = name.split('_');

    return { title: tag, tag: name, unit: unit.join('_'), decimals: 3, series: [{ name, label: 'Value' }] };
}

/** The name of every measurement, in the order boards send them. */
export function columnsOf(readings: Reading[]): string[] {
    const names = new Set(readings.flatMap(Object.keys));
    names.delete('id');
    names.delete('utc_ms');

    return [...names];
}

export function valueOf(reading: Readings | null | undefined, name: string): number | null {
    const value = reading?.[name];

    return typeof value === 'number' ? value : null;
}

export function formatValue(value: number | null, decimals: number): string {
    if (value === null) {
        return '–';
    }
    const digits = Math.abs(value).toFixed(decimals);

    return value < 0 && Number(digits) !== 0 ? `−${digits}` : digits;
}
