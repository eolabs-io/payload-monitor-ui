/** What we show the real board doing. The requirements are in the firmware's docs/requirements.md. */
export interface Demonstration {
    /** On its tab. */
    name: string;
    requirement: string;
    claim: string;
    /** What we do to the board. */
    action: string;
    /** What a viewer should see happen. */
    expected: string;
    /** What the recording of the screen shows. */
    screen: string;
    /** What the small picture from the camera shows. */
    camera: string;
    recording: Recording | null;
}

export interface Recording {
    /** Its full address: the videos are too large for this repository. */
    video: string;
    /** Such as 2027-01-15. */
    date: string;
    firmware: string;
}

export const REQUIREMENTS_URL = 'https://github.com/eolabs-io/payload-monitor/blob/main/docs/requirements.md';

export const DEMONSTRATIONS: Demonstration[] = [
    {
        name: 'Motion',
        requirement: 'R-01',
        claim: 'Turn the board, and the gyro follows',
        action: 'Turn the motion board about one axis at a time, then hold it still.',
        expected: 'ST-106 rises on the axis that turns and falls back to about zero when it stops.',
        screen: 'Rotation speed on the Readings page',
        camera: 'The board being turned by hand',
        recording: null,
    },
    {
        name: 'Lost sensor',
        requirement: 'R-03',
        claim: 'Lose a sensor, and the others carry on',
        action: 'Unplug the last sensor board on the cable, wait, and plug it back in.',
        expected: 'Its tags show as a problem while the other readings go on. Then it recovers by itself.',
        screen: 'What works on the Instruments page',
        camera: 'The sensor being unplugged',
        recording: null,
    },
    {
        name: 'Lost network',
        requirement: 'R-11',
        claim: 'Pull the network cable, and Wi-Fi takes over',
        action: 'Pull the network cable, wait, and put it back.',
        expected: 'The network changes from wired to Wi-Fi and back again, and readings keep arriving.',
        screen: 'The board’s status on the Overview page',
        camera: 'The cable being pulled',
        recording: null,
    },
    {
        name: 'Lost server',
        requirement: 'R-13',
        claim: 'Stop the server, and no reading is lost',
        action: 'Stop the server for 10 minutes, then start it again.',
        expected: 'The board keeps its readings and sends them later. The chart has no gap and no repeats.',
        screen: 'The charts on the Readings page',
        camera: 'The board running without a server',
        recording: null,
    },
    {
        name: 'Hung software',
        requirement: 'R-21',
        claim: 'Hang the software, and the board restarts itself',
        action: 'Run a test build in which one task stops on purpose.',
        expected: 'The console names the task, the watchdog restarts the chip, and readings start again.',
        screen: 'The USB console',
        camera: 'The board’s lights as it restarts',
        recording: null,
    },
    {
        name: 'Bad update',
        requirement: 'R-35',
        claim: 'Send bad firmware, and the board goes back',
        action: 'Update the board to firmware that cannot reach our server.',
        expected: 'After about 15 minutes it gives up the new version and runs the old one again.',
        screen: 'The firmware version on the Commands page',
        camera: 'The board as it restarts',
        recording: null,
    },
];
