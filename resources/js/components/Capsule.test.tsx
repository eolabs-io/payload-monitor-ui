import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import Capsule from './Capsule';

const namesIn = (html: string) => Array.from(html.matchAll(/<text[^>]*>(A\d)<\/text>/g), ([, id]) => id);

it('hides the boards’ names until one is pointed at', () => {
    const html = renderToStaticMarkup(<Capsule />);

    expect(namesIn(html)).toEqual([]);
    expect(html.match(/data-board="A\d"/g)).toHaveLength(6);
});

it('always names a board with a problem, in red', () => {
    const html = renderToStaticMarkup(<Capsule troubled={['A3']} />);

    expect(namesIn(html)).toEqual(['A3']);
    expect(html).toMatch(/<text[^>]*fill="var\(--critical\)"[^>]*>A3/);
    expect(html).toContain('Marked because of a problem: A3.');
});

it('shows the picture of the boards', () => {
    expect(renderToStaticMarkup(<Capsule />)).toMatch(/<img[^>]*src="[^"]*device[^"]*\.webp"/);
});

it('says how the device is tilted, only where it is told', () => {
    expect(renderToStaticMarkup(<Capsule tilt={[0.5, 0, 0.866]} />)).toContain('Tilted 30°');
    expect(renderToStaticMarkup(<Capsule tilt={null} />)).toContain('Tilt not known');
    expect(renderToStaticMarkup(<Capsule />)).not.toMatch(/tilt|level/i);
});
