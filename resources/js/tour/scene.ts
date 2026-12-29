import * as THREE from 'three';

import { aim, createStaging } from './staging';
import type { Drag } from './staging';

/** This file needs a browser's 3D graphics, so tests do not reach it. What can be tested is in the others. */

/** Soft lights around the boards, for the metal to reflect. */
export function studio(renderer: THREE.WebGLRenderer) {
    const room = new THREE.Scene();
    room.background = new THREE.Color(0x55585c);
    const lights: [at: [number, number, number], size: [number, number], strength: number][] = [
        [[0, 10, 0], [12, 7], 5],
        [[-10, 5, 5], [5, 8], 3],
        [[9, 4, -7], [7, 5], 3.4],
        [[3, 3, 11], [10, 2], 1.6],
    ];
    for (const [at, size, strength] of lights) {
        const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
        material.color.setRGB(strength, strength, strength);
        const light = new THREE.Mesh(new THREE.PlaneGeometry(...size), material);
        light.position.set(...at);
        light.lookAt(0, 0, 0);
        room.add(light);
    }
    const generator = new THREE.PMREMGenerator(renderer);
    const { texture } = generator.fromScene(room, 0.03);
    generator.dispose();
    release(room);

    return texture;
}

export function sunlight() {
    const sun = new THREE.DirectionalLight(0xffffff, 2.6);
    sun.position.set(-55, 120, 45);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 115, bottom: -75, near: 10, far: 330 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.06;
    sun.shadow.radius = 5;

    return sun;
}

function isMesh(item: THREE.Object3D): item is THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]> {
    return item instanceof THREE.Mesh;
}

/** Frees the graphics memory of everything in a scene. */
export function release(root: THREE.Object3D) {
    const meshes: THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>[] = [];
    root.traverse((item) => void (isMesh(item) && meshes.push(item)));
    meshes.forEach(({ geometry }) => geometry.dispose());
    meshes.flatMap(({ material }) => material).forEach(releaseMaterial);
}

function releaseMaterial(material: THREE.Material) {
    const textures = (Object.values(material) as unknown[]).filter((value) => value instanceof THREE.Texture);
    textures.forEach((texture) => texture.dispose());
    material.dispose();
}

export function createRenderer(canvas: HTMLCanvasElement) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    return renderer;
}

/** Changing the size empties the picture, so only when it is needed. */
function fit(renderer: THREE.WebGLRenderer, width: number) {
    const wanted = Math.max(1, Math.round(width));
    if (renderer.getSize(new THREE.Vector2()).x !== wanted) {
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
        renderer.setSize(wanted, Math.round((wanted * 4) / 7), false);
    }
}

/** Shows only the shadows that fall on it. */
function table() {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 400), new THREE.ShadowMaterial({ opacity: 0.2 }));
    floor.position.y = -12.7;
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;

    return floor;
}

/** Builds the boards and draws them on a canvas. Throws if the browser has no 3D graphics. */
export function createScene(canvas: HTMLCanvasElement) {
    const renderer = createRenderer(canvas);
    const staging = createStaging();
    const scene = new THREE.Scene();
    scene.environment = studio(renderer);
    scene.add(sunlight(), staging.board, table());
    const camera = new THREE.PerspectiveCamera(28, 7 / 4, 5, 900);

    return {
        /** Draws a picture that is `width` wide and 4/7 of that high. */
        draw(width: number, time: number, drag: Drag) {
            fit(renderer, width);
            const view = aim(camera, time, drag);
            staging.moveTo(time);
            renderer.render(scene, camera);

            return { view, pointers: staging.pointers(time, camera) };
        },
        dispose() {
            release(scene);
            scene.environment?.dispose();
            renderer.dispose();
        },
    };
}

export type Scene = ReturnType<typeof createScene>;
export type Picture = ReturnType<Scene['draw']>;
