import * as THREE from 'three';
import type { GameSnapshot, Vec3 } from '../../contracts.ts';
import type { CameraConfig, CameraMode } from './types.ts';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface WorldCameraController {
  readonly camera: THREE.PerspectiveCamera;
  readonly config: CameraConfig;
  setMode(mode: CameraMode): void;
  setFocus(focus: Vec3, distance?: number): void;
  orbitBy(deltaYaw: number, deltaPitch: number): void;
  zoomBy(deltaDistance: number): void;
  resize(width: number, height: number): void;
  update(snapshot: GameSnapshot): void;
}

export function createWorldCameraController(): WorldCameraController {
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 140);
  const config: CameraConfig = {
    mode: 'follow',
    distance: 21,
    minDistance: 9,
    maxDistance: 36,
    yaw: 0.56,
    pitch: 0.58,
    target: { x: 0, y: 0.5, z: 0 },
  };

  const applyTransform = () => {
    const horiz = Math.cos(config.pitch) * config.distance;
    const vert = Math.sin(config.pitch) * config.distance;
    camera.position.set(
      config.target.x + Math.sin(config.yaw) * horiz,
      config.target.y + vert,
      config.target.z + Math.cos(config.yaw) * horiz
    );
    camera.lookAt(config.target.x, config.target.y, config.target.z);
    camera.updateMatrixWorld();
  };

  applyTransform();

  return {
    camera,
    config,
    setMode(mode) {
      config.mode = mode;
    },
    setFocus(focus, distance) {
      config.target = { ...focus };
      if (typeof distance === 'number') {
        config.distance = clamp(distance, config.minDistance, config.maxDistance);
      }
      applyTransform();
    },
    orbitBy(deltaYaw, deltaPitch) {
      config.mode = 'orbit';
      config.yaw += deltaYaw;
      config.pitch = clamp(config.pitch + deltaPitch, 0.22, 1.32);
      applyTransform();
    },
    zoomBy(deltaDistance) {
      config.distance = clamp(
        config.distance + deltaDistance,
        config.minDistance,
        config.maxDistance
      );
      applyTransform();
    },
    resize(width, height) {
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
    },
    update(snapshot) {
      if (config.mode === 'follow') {
        const tx = snapshot.truck.position.x * 0.45;
        const tz = snapshot.truck.position.z * 0.45;
        config.target = {
          x: config.target.x + (tx - config.target.x) * 0.25,
          y: 0.65,
          z: config.target.z + (tz - config.target.z) * 0.25,
        };
      }
      applyTransform();
    },
  };
}
