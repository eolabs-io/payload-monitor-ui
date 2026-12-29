import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vite-plus/test';

import Capsule from './Capsule';

const labelsOf = (html: string) =>
    Array.from(html.matchAll(/<text([^>]*)>(A\d)<\/text>/g), ([, attributes, id]) => ({
        id,
        x: Number(attributes.match(/ x="([^"]*)"/)?.[1]),
        red: attributes.includes('var(--critical)'),
    }));

it('names the boards where they are: the main board, and the others along the cable', () => {
    const labels = labelsOf(renderToStaticMarkup(<Capsule />));
    const sensors = labels.filter(({ id }) => id !== 'A1').toSorted((a, b) => a.x - b.x);

    expect(labels).toHaveLength(6);
    expect(sensors.map(({ id }) => id)).toEqual(['A2', 'A3', 'A6', 'A4', 'A5']);
    expect(labels.some(({ red }) => red)).toBe(false);
});

it('marks only the boards with a problem, with their lines', () => {
    const html = renderToStaticMarkup(<Capsule troubled={['A3']} />);

    expect(labelsOf(html).filter(({ red }) => red)).toMatchObject([{ id: 'A3' }]);
    expect(html.match(/stroke="var\(--critical\)"/g)).toHaveLength(1);
});

it('shows the picture of the boards', () => {
    expect(renderToStaticMarkup(<Capsule />)).toMatch(/<image[^>]*href="[^"]*device[^"]*\.webp"/);
});
