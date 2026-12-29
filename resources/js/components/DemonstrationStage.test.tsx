import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import { DEMONSTRATIONS } from '../lib/demonstrations';
import DemonstrationStage from './DemonstrationStage';

const [motion] = DEMONSTRATIONS;

it('says so when there is no recording, and what it will show', () => {
    const html = renderToStaticMarkup(<DemonstrationStage demonstration={{ ...motion, recording: null }} />);

    expect(html).not.toContain('<video');
    expect(html).toContain('Not recorded yet');
    expect(html).toContain(motion.screen);
    expect(html).toContain(motion.camera);
});

it('plays the recording once there is one', () => {
    const recording = { video: 'https://videos.example/motion.mp4', date: '2027-01-15', firmware: '1.0.0' };
    const html = renderToStaticMarkup(<DemonstrationStage demonstration={{ ...motion, recording }} />);

    expect(html).toMatch(/<video[^>]*src="https:\/\/videos\.example\/motion\.mp4"/);
    expect(html).not.toContain('Not recorded yet');
});
