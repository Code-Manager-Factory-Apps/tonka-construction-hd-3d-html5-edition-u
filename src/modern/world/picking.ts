import * as THREE from 'three';
import type { BuiltScene, PickResult, WorldTargetMeta } from './types.ts';

export interface WorldPicker {
  pick(ndcX: number, ndcY: number, camera: THREE.Camera, built: BuiltScene | null): PickResult;
}

export function createWorldPicker(): WorldPicker {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  return {
    pick(ndcX, ndcY, camera, built) {
      if (!built) return null;
      pointer.set(ndcX, ndcY);
      raycaster.setFromCamera(pointer, camera);

      const activeTargets = built.targets.filter((t) => t.active && t.mesh.visible);
      if (activeTargets.length > 0) {
        const meshToTarget = new Map<THREE.Object3D, WorldTargetMeta>();
        const meshes: THREE.Object3D[] = [];
        for (const target of activeTargets) {
          meshToTarget.set(target.mesh, target);
          meshes.push(target.mesh);
        }

        const targetHits = raycaster.intersectObjects(meshes, true);
        for (const hit of targetHits) {
          let current: THREE.Object3D | null = hit.object;
          while (current && !meshToTarget.has(current)) {
            current = current.parent;
          }
          if (!current) continue;
          const meta = meshToTarget.get(current);
          if (!meta) continue;
          const point = { x: hit.point.x, y: hit.point.y, z: hit.point.z };

          if (meta.kind === 'sign' && meta.targetId) {
            return { kind: 'sign', targetId: meta.targetId, label: meta.label, point };
          }
          if (meta.kind === 'portal' && meta.destination) {
            return { kind: 'portal', destination: meta.destination, label: meta.label, point };
          }
          if (meta.kind === 'crane-payload' && meta.payloadKey !== undefined && meta.socketIndex !== undefined) {
            return {
              kind: 'crane-payload',
              id: meta.id,
              payloadKey: meta.payloadKey,
              socketIndex: meta.socketIndex,
              point,
            };
          }
          if (meta.kind === 'crane-socket' && meta.payloadKey !== undefined && meta.socketIndex !== undefined) {
            return {
              kind: 'crane-socket',
              id: meta.id,
              socketIndex: meta.socketIndex,
              payloadKey: meta.payloadKey,
              point,
            };
          }
          if (meta.kind === 'work-target') {
            return { kind: 'work-target', id: meta.id, label: meta.label, point };
          }
        }
      }

      if (built.groundMeshes.length > 0) {
        const groundHits = raycaster.intersectObjects(built.groundMeshes, false);
        if (groundHits.length > 0) {
          const pt = groundHits[0].point;
          return { kind: 'ground', point: { x: pt.x, y: pt.y, z: pt.z } };
        }
      }

      return null;
    },
  };
}
