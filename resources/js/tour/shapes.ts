import * as THREE from 'three';

/** The building blocks of the boards. All sizes are in millimetres, and y is up. */

const paint = (
    color: number,
    roughness: number,
    metalness = 0,
    more: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });

export function createPaints() {
    return {
        plastic: paint(0x1d1e20, 0.62),
        connector: paint(0x2b2d30, 0.7),
        hole: paint(0x050505, 0.9),
        steel: paint(0xc9cbcd, 0.3, 1),
        tin: paint(0xd5d7d9, 0.36, 1),
        gold: paint(0xe2b45c, 0.32, 1),
        nylon: paint(0xf1efe8, 0.5),
        white: paint(0xf4f4f2, 0.4),
        cream: paint(0xe9e4d6, 0.55),
        chip: paint(0x232427, 0.5),
        mainChip: paint(0x1f6fca, 0.42),
        ceramic: paint(0xb58a5e, 0.6),
        black: paint(0x0b0c0d, 0.5),
        glassFibre: paint(0xb9a56c, 0.7),
        terminal: paint(0x2f9e5b, 0.5),
        lamp: paint(0xffe48a, 0.4, 0, { emissive: 0xffd860, emissiveIntensity: 0.35 }),
        greenLight: paint(0x35c98a, 0.4, 0, { emissive: 0x12a060, emissiveIntensity: 0.7 }),
        amberLight: paint(0xf0b040, 0.4, 0, { emissive: 0xb07010, emissiveIntensity: 0.5 }),
        ground: paint(0x26282b, 0.5),
        supply: paint(0xd22f2f, 0.5),
        data: paint(0x2b6fd0, 0.5),
        clock: paint(0xe8b92a, 0.5),
        powerIn: paint(0xf47230, 0.5),
        powerOut: paint(0xb9bcc0, 0.5),
        /** The antenna and the status light. The scene changes how brightly they shine. */
        antenna: paint(0x20262e, 0.45, 0.2, { emissive: 0x3d93ff, emissiveIntensity: 0 }),
        status: paint(0xffffff, 0.3, 0, { emissive: 0x2f8bff, emissiveIntensity: 0 }),
        coating: (color: number) => paint(color, 0.45),
    };
}

export type Paints = ReturnType<typeof createPaints>;
export type Paint = THREE.Material;
type Size = [width: number, height: number, depth: number];
type Place = [x: number, y: number, z: number];

export function place<Item extends THREE.Object3D>(item: Item, [x, y, z]: Place, parent: THREE.Object3D): Item {
    item.position.set(x, y, z);
    parent.add(item);

    return item;
}

/** Adds a shape that casts and catches shadows. */
export function solid(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: Paint | Paint[],
    at: Place = [0, 0, 0],
): THREE.Mesh {
    const mesh = place(new THREE.Mesh(geometry, material), at, parent);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    return mesh;
}

/** A box standing on the point `at`. */
export function box(parent: THREE.Object3D, [width, height, depth]: Size, material: Paint, [x, y, z]: Place) {
    return solid(parent, new THREE.BoxGeometry(width, height, depth), material, [x, y + height / 2, z]);
}

export function disc(parent: THREE.Object3D, radius: number, height: number, material: Paint, at: Place, sides = 24) {
    return solid(parent, new THREE.CylinderGeometry(radius, radius, height, sides), material, at);
}

export function roundedRectangle(width: number, depth: number, radius: number): THREE.Shape {
    const [x, y] = [width / 2, depth / 2];
    const shape = new THREE.Shape();
    shape.moveTo(-x + radius, -y);
    shape.lineTo(x - radius, -y);
    shape.quadraticCurveTo(x, -y, x, -y + radius);
    shape.lineTo(x, y - radius);
    shape.quadraticCurveTo(x, y, x - radius, y);
    shape.lineTo(-x + radius, y);
    shape.quadraticCurveTo(-x, y, -x, y - radius);
    shape.lineTo(-x, -y + radius);
    shape.quadraticCurveTo(-x, -y, -x + radius, -y);

    return shape;
}

/** A box with softened edges, standing on the point `at`. */
export function slab(
    parent: THREE.Object3D,
    [width, height, depth]: Size,
    material: Paint,
    at: Place,
    { radius = 0.12, bevel = 0.1 } = {},
) {
    const geometry = new THREE.ExtrudeGeometry(roundedRectangle(width - 2 * bevel, depth - 2 * bevel, radius), {
        depth: height - 2 * bevel,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        curveSegments: 6,
    });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, bevel, 0);

    return solid(parent, geometry, material, at);
}

/** The bare board: a flat plate whose upper face is at height 0. */
export function plate(parent: THREE.Object3D, shape: THREE.Shape, face: Paint, edge: Paint) {
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 1.55, bevelEnabled: false, curveSegments: 14 });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, -1.6, 0);

    return solid(parent, geometry, [face, edge]);
}

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function drawing(width: number, height: number) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const pen = canvas.getContext('2d');
    if (!pen) {
        throw new Error('This browser cannot draw the boards');
    }

    return { canvas, pen };
}

/** What was drawn, as a flat face lying on the point `at`. */
export function printed(
    parent: THREE.Object3D,
    canvas: HTMLCanvasElement,
    geometry: THREE.BufferGeometry,
    at: Place,
    more: THREE.MeshStandardMaterialParameters,
) {
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const face = solid(parent, geometry, new THREE.MeshStandardMaterial({ map, ...more }), at);
    face.rotation.x = -Math.PI / 2;
    face.castShadow = false;

    return face;
}

interface ChipLook {
    paint?: Paint;
    text?: string[];
    ink?: string;
    /** The size of the first line, as a share of the chip's width. */
    size?: number;
    /** How far it stands above the board. */
    gap?: number;
}

/** A chip with its name and the dot that marks its first pin. */
export function chip(paints: Paints, [width, height, depth]: Size, look: ChipLook = {}): THREE.Group {
    const { paint: body = paints.chip, text, ink = '#d6d7d8', size = 0.2, gap = 0.12 } = look;
    const group = new THREE.Group();
    slab(group, [width, height, depth], body, [0, gap, 0]);
    const top = gap + height + 0.012;
    if (text) {
        const { canvas, pen } = drawing(512, Math.max(32, Math.round((512 * depth) / width)));
        pen.fillStyle = ink;
        pen.textAlign = 'center';
        pen.textBaseline = 'middle';
        text.forEach((line, index) => {
            const letters = 512 * size;
            pen.font = `600 ${index === 0 ? letters : letters * 0.62}px ${FONT}`;
            const row = index - (text.length - 1) / 2;
            pen.fillText(line, 256, canvas.height / 2 + row * letters * 1.05);
        });
        const face = new THREE.PlaneGeometry(width * 0.92, depth * 0.92);
        printed(group, canvas, face, [0, top, 0], {
            transparent: true,
            roughness: 0.7,
            polygonOffset: true,
            polygonOffsetFactor: -2,
        });
    }
    disc(group, 0.28, 0.02, paints.hole, [0.75 - width / 2, top, depth / 2 - 0.75]).castShadow = false;

    return group;
}

/** Bent legs along both sides of a chip that is `span` wide, `along` the x or z axis. */
export function legs(
    group: THREE.Group,
    paints: Paints,
    {
        count,
        span,
        pitch,
        facing,
        width = 0.42,
    }: { count: number; span: number; pitch: number; facing: 'x' | 'z'; width?: number },
) {
    const segments = [
        { length: 0.7, height: 0.16, y: 1, out: span / 2 - 0.15 },
        { length: 0.18, height: 1.1, y: 0.05, out: span / 2 + 0.2 },
        { length: 0.85, height: 0.16, y: 0, out: span / 2 + 0.6 },
    ];
    for (const side of [-1, 1]) {
        for (let index = 0; index < count; index++) {
            const offset = (index - (count - 1) / 2) * pitch;
            for (const { length, height, y, out } of segments) {
                if (facing === 'x') {
                    box(group, [length, height, width], paints.tin, [side * out, y, offset]);
                } else {
                    box(group, [width, height, length], paints.tin, [offset, y, side * out]);
                }
            }
        }
    }
}

/** Flat contacts along all four sides of a square chip. */
export function contacts(
    group: THREE.Group,
    paints: Paints,
    { count, pitch, out, length }: { count: number; pitch: number; out: number; length: number },
) {
    for (const side of [-1, 1]) {
        for (let index = 0; index < count; index++) {
            const offset = (index - (count - 1) / 2) * pitch;
            box(group, [length, 0.14, pitch * 0.5], paints.tin, [side * out, 0, offset]);
            box(group, [pitch * 0.5, 0.14, length], paints.tin, [offset, 0, side * out]);
        }
    }
}
