// Draws the device's 3D models as resources/images/device.webp, with Chrome. Run it when the models change:
//     npm run draw:device
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { build } from 'vite';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const root = resolve(import.meta.dirname, '..');
const folder = mkdtempSync(join(tmpdir(), 'draw-device-'));

try {
    const [{ output }] = await build({
        root,
        configFile: false,
        publicDir: false,
        logLevel: 'warn',
        build: {
            write: false,
            lib: { entry: join(root, 'resources/js/tour/still.ts'), formats: ['iife'], name: 'still' },
        },
    });
    const page = join(folder, 'page.html');
    const code = output[0].code.replaceAll('</script', '<\\/script');
    writeFileSync(page, `<body><script>${code};document.body.textContent = still.drawStill();</script></body>`);
    const html = execFileSync(
        CHROME,
        ['--headless', `--user-data-dir=${join(folder, 'chrome')}`, '--dump-dom', `file://${page}`],
        { encoding: 'utf8', maxBuffer: 2 ** 26, stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 },
    );
    const picture = html.match(/data:image\/webp;base64,([\w+/=]+)/);
    if (!picture) {
        throw new Error('Chrome drew nothing.');
    }
    writeFileSync(join(root, 'resources/images/device.webp'), Buffer.from(picture[1], 'base64'));
} finally {
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
