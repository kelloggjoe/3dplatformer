import type * as THREE from 'three';
import type { Skin } from '../sim/hubs/kit';

/** How a hub is dressed. Without one it is drawn as plain grey boxes. */
export interface Stage {
  root: THREE.Object3D;
  /** Drawn first, and carried along with the camera. */
  sky: THREE.Object3D;
  fog: THREE.Fog;
  hemi: { sky: number; ground: number; power: number };
  sun: { color: number; power: number; rim?: number };
  /** The circle that shows where you'll come down. */
  ring: { color: number; opacity: number };
  surface(): THREE.Material;
  /** Which paint a moving piece gets, or none to leave it plain. */
  look(l: string | undefined): Skin | null;
  update(t: number, cam: THREE.Vector3): void;
}
