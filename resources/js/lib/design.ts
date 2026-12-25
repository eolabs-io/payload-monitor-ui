import { assembliesFor, tagsOf } from './device';

/** What the firmware's docs/TAGS.md and docs/legend.svg say about how the device is put together. */
const NAMES: Record<string, string> = {
    'TT-101': 'Board temperature',
    'TT-102': 'Air temperature',
    'PT-103': 'Air pressure',
    'MT-104': 'Moisture / humidity',
    'VT-105': 'Acceleration, X Y Z',
    'ST-106': 'Rotation speed, X Y Z',
    'XT-107': 'Magnetic field, X Y Z',
    'UR-108': 'Data recorder',
    'AT-109': 'Light spectrum, 13 bands',
    'ET-110': 'RW612 supply voltage',
    'IT-111': 'RW612 supply current',
    'JT-112': 'RW612 supply power',
};

export const ASSEMBLIES = assembliesFor(null);

export const INSTRUMENTS = ASSEMBLIES.flatMap((assembly) =>
    tagsOf(assembly).map((tag) => ({
        tag,
        name: NAMES[tag],
        unit: assembly.measurements.find((measurement) => measurement.tag.startsWith(tag))?.unit,
    })),
);

export const FIRST_LETTERS = [
    { letter: 'A', meaning: 'Analysis, here the colours in light' },
    { letter: 'E', meaning: 'Voltage' },
    { letter: 'I', meaning: 'Current' },
    { letter: 'J', meaning: 'Power' },
    { letter: 'M', meaning: 'Moisture / humidity' },
    { letter: 'P', meaning: 'Pressure' },
    { letter: 'S', meaning: 'Speed, here rotation' },
    { letter: 'T', meaning: 'Temperature' },
    { letter: 'U', meaning: 'Several variables' },
    { letter: 'V', meaning: 'Vibration or motion, here acceleration' },
    { letter: 'X', meaning: 'Not classified, here magnetic field' },
];

export const SECOND_LETTERS = [
    { letter: 'T', meaning: 'Transmitter: measures and sends the value' },
    { letter: 'R', meaning: 'Recorder: stores values' },
];

/** Every chip on the I2C bus, with the assembly it is on. */
export function chipRows() {
    return ASSEMBLIES.flatMap(({ id, board, url, chips }) =>
        chips.map(({ name, address, tags }) => ({ assembly: id, board, url, chip: name, address, tags })),
    );
}
