import * as THREE from 'three';
import type { BuiltScene } from './types.ts';

export interface LightingRig {
  readonly group: THREE.Group;
  readonly sun: THREE.DirectionalLight;
  readonly hemisphere: THREE.HemisphereLight;
  readonly fill: THREE.DirectionalLight;
  applyScene(built: BuiltScene, isMobile: boolean): void;
  dispose(): void;
}

export function createLightingRig(scene: THREE.Scene): LightingRig {
  const group = new THREE.Group();
  group.name = 'world-lighting-rig';

  const hemisphere = new THREE.HemisphereLight(0xe8f5ff, 0x5b6944, 2.0);
  group.add(hemisphere);

  const sun = new THREE.DirectionalLight(0xffefcf, 3.1);
  sun.position.set(-9, 18, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 65;
  sun.shadow.camera.left = -22;
  sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 22;
  sun.shadow.camera.bottom = -22;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  group.add(sun);
  group.add(sun.target);

  const fill = new THREE.DirectionalLight(0xbcd8ee, 0.65);
  fill.position.set(12, 8, -10);
  group.add(fill);

  scene.add(group);

  return {
    group,
    sun,
    hemisphere,
    fill,
    applyScene(built: BuiltScene, isMobile: boolean) {
      scene.background = new THREE.Color(built.skyColor);
      scene.fog = new THREE.Fog(built.fogColor, built.fogNear, built.fogFar);

      hemisphere.color.set(built.hemiSkyColor);
      hemisphere.groundColor.set(built.hemiGroundColor);
      hemisphere.intensity = built.hemiIntensity;

      sun.position.set(built.sunPosition.x, built.sunPosition.y, built.sunPosition.z);
      sun.target.position.set(built.defaultFocus.x, built.defaultFocus.y, built.defaultFocus.z);
      sun.target.updateMatrixWorld();
      sun.intensity = built.sunIntensity;

      const shadowSize = isMobile ? 1024 : 2048;
      if (sun.shadow.mapSize.x !== shadowSize) {
        sun.shadow.mapSize.set(shadowSize, shadowSize);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
    },
    dispose() {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.dispose();
      hemisphere.dispose();
      fill.dispose();
      scene.remove(group);
    },
  };
}
