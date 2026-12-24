import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { StillShadows } from '../src/view/shadows';

function rig() {
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(), box = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()); m.castShadow = true; scene.add(m); return m; };
  scene.add(sun, sun.target); sun.shadow.autoUpdate = false; const drawn: THREE.Object3D[][] = [], gl = { bindFramebuffer() {}, blitFramebuffer() {} };
  const r = { clear() {}, getContext: () => gl, properties: { get: () => ({}) }, shadowMap: { render(_: unknown, s: THREE.Object3D) { drawn.push([...s.children]); sun.shadow.map ??= new THREE.WebGLRenderTarget(1, 1); sun.shadow.needsUpdate = false; } } };
  const keep = new StillShadows(r as unknown as THREE.WebGLRenderer, scene, sun); keep.resize(1024); keep.follow({ x: 0, y: 0, z: 0 });
  const frame = () => { drawn.length = 0; scene.updateMatrixWorld(); sun.shadow.needsUpdate = true; r.shadowMap.render([sun], scene); return drawn; };
  return { box, frame, keep, sun, scene };
}
describe('shadows of what stands still', () => {
  it('are drawn once, and what moves is drawn every time', () => {
    const { box, frame } = rig(), wall = box(), cart = box(); expect(frame()).toEqual([[wall, cart], []]); expect(frame()).toEqual([[]]);
    cart.position.x = 1; expect(frame()).toEqual([[wall], [cart]]); cart.position.x = 2; expect(frame()).toEqual([[cart]]);
  });
  it('are drawn afresh when one is hidden, or stops', () => {
    const { box, frame } = rig(), wall = box(), cart = box(); frame(); wall.visible = false; expect(frame()).toEqual([[cart], []]);
    cart.position.x = 1; frame(); for (let i = 0; i < 100; i++) frame(); expect(frame()).toEqual([[]]); expect(cart.castShadow).toBe(true);
  });
  it('are drawn afresh after two metres, not before', () => {
    const { box, frame, keep } = rig(); box(); frame(); keep.follow({ x: 1, y: 0, z: 0 }); expect(frame().length).toBe(1); keep.follow({ x: 4, y: 0, z: 0 }); expect(frame().length).toBe(2);
  });
});
