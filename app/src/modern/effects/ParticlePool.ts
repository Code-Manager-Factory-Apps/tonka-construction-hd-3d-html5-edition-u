import * as THREE from 'three';
import { createEmptyKindCounts, PARTICLE_PRESETS } from './presets.ts';
import {
  PARTICLE_KINDS,
  type EmitOptions,
  type ParticleKind,
  type ParticlePoolStats,
} from './types.ts';

interface ParticleSlot {
  active: boolean;
  kind: ParticleKind;
  age: number;
  lifetime: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  spin: number;
  size: number;
  gravity: number;
  drag: number;
  bounce: number;
}

export interface ParticlePoolOptions {
  readonly capacity?: number;
  readonly groundY?: number;
  readonly random?: () => number;
}

export class ParticlePool {
  readonly capacity: number;
  readonly groundY: number;
  readonly mesh: THREE.InstancedMesh;

  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly slots: ParticleSlot[];
  private readonly random: () => number;
  private readonly dummy = new THREE.Object3D();
  private readonly scratchColor = new THREE.Color();

  private cursor = 0;
  private totalEmitted = 0;
  private recycledCount = 0;

  constructor(options: ParticlePoolOptions = {}) {
    this.capacity = Math.max(1, options.capacity ?? 512);
    this.groundY = options.groundY ?? 0;
    this.random = options.random ?? Math.random;

    this.geometry = new THREE.DodecahedronGeometry(0.5, 0);
    this.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.15,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, this.capacity);
    this.mesh.name = 'particle-pool';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;

    this.slots = Array.from({ length: this.capacity }, () => ({
      active: false,
      kind: 'dirt',
      age: 0,
      lifetime: 1,
      px: 0,
      py: 0,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      spin: 0,
      size: 0.1,
      gravity: -9.8,
      drag: 0.96,
      bounce: 0.2,
    }));
  }

  emit(
    kind: ParticleKind,
    origin: { readonly x: number; readonly y: number; readonly z: number },
    options: EmitOptions = {},
  ): number {
    const preset = PARTICLE_PRESETS[kind];
    const count = Math.max(0, options.count ?? preset.defaultCount);
    const speedScale = options.speedScale ?? 1;
    const sizeScale = options.sizeScale ?? 1;
    const spread = options.spread ?? preset.spread;
    const dir = options.direction;

    for (let i = 0; i < count; i++) {
      const slotIndex = this.acquireSlotIndex();
      const slot = this.slots[slotIndex];

      const theta = this.random() * Math.PI * 2;
      const radial = (0.25 + this.random() * 0.75) * spread;
      const speed = (preset.speedMin + this.random() * (preset.speedMax - preset.speedMin)) * speedScale;

      let vx = Math.cos(theta) * radial * speed * 0.5;
      let vy = (preset.upwardBias + (this.random() - 0.3) * 1.4) * speedScale;
      let vz = Math.sin(theta) * radial * speed * 0.5;

      if (dir) {
        vx += dir.x * speed * 0.85;
        vy += dir.y * speed * 0.85;
        vz += dir.z * speed * 0.85;
      }

      slot.active = true;
      slot.kind = kind;
      slot.age = 0;
      slot.lifetime = preset.lifetime * (0.75 + this.random() * 0.5);
      slot.px = origin.x + (this.random() - 0.5) * 0.24;
      slot.py = origin.y + (this.random() - 0.5) * 0.16;
      slot.pz = origin.z + (this.random() - 0.5) * 0.24;
      slot.vx = vx;
      slot.vy = vy;
      slot.vz = vz;
      slot.rx = this.random() * Math.PI * 2;
      slot.ry = this.random() * Math.PI * 2;
      slot.rz = this.random() * Math.PI * 2;
      slot.spin = (this.random() - 0.5) * 2 * preset.spinRate;
      slot.size = preset.baseSize * sizeScale * (0.75 + this.random() * 0.55);
      slot.gravity = preset.gravity;
      slot.drag = preset.drag;
      slot.bounce = preset.bounce;

      if (options.color !== undefined) {
        this.scratchColor.set(options.color);
      } else {
        this.scratchColor.setHex(this.random() > 0.4 ? preset.defaultColor : preset.secondaryColor);
      }
      this.mesh.setColorAt(slotIndex, this.scratchColor);
      this.totalEmitted++;
    }

    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
    this.syncInstances();
    return count;
  }

  step(deltaSeconds: number): void {
    const dt = Math.max(0, Math.min(0.1, deltaSeconds));
    if (dt === 0) return;

    for (let i = 0; i < this.capacity; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;

      slot.age += dt;
      if (slot.age >= slot.lifetime) {
        slot.active = false;
        continue;
      }

      const dragPow = Math.pow(slot.drag, dt * 60);
      slot.vx *= dragPow;
      slot.vz *= dragPow;
      slot.vy = slot.vy * dragPow + slot.gravity * dt;

      slot.px += slot.vx * dt;
      slot.py += slot.vy * dt;
      slot.pz += slot.vz * dt;

      if (slot.kind === 'snow') {
        slot.px += Math.sin(slot.age * 5 + i) * 0.35 * dt;
      }

      if (slot.py < this.groundY + slot.size * 0.5 && slot.vy < 0) {
        slot.py = this.groundY + slot.size * 0.5;
        slot.vy = -slot.vy * slot.bounce;
        slot.vx *= 0.72;
        slot.vz *= 0.72;
      }

      slot.rx += slot.spin * dt;
      slot.ry += slot.spin * 0.7 * dt;
    }

    this.syncInstances();
  }

  stats(): ParticlePoolStats {
    const activeByKind = createEmptyKindCounts();
    let activeCount = 0;
    for (let i = 0; i < this.capacity; i++) {
      const slot = this.slots[i];
      if (slot.active) {
        activeCount++;
        activeByKind[slot.kind]++;
      }
    }
    return {
      capacity: this.capacity,
      activeCount,
      totalEmitted: this.totalEmitted,
      recycledCount: this.recycledCount,
      activeByKind,
    };
  }

  clear(): void {
    for (let i = 0; i < this.capacity; i++) {
      this.slots[i].active = false;
    }
    this.mesh.count = 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.clear();
    this.geometry.dispose();
    this.material.dispose();
  }

  private acquireSlotIndex(): number {
    for (let n = 0; n < this.capacity; n++) {
      const idx = (this.cursor + n) % this.capacity;
      if (!this.slots[idx].active) {
        this.cursor = (idx + 1) % this.capacity;
        return idx;
      }
    }
    const idx = this.cursor;
    this.cursor = (idx + 1) % this.capacity;
    this.recycledCount++;
    return idx;
  }

  private syncInstances(): void {
    let highestActive = -1;
    for (let i = 0; i < this.capacity; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      highestActive = i;
      const lifeT = slot.age / slot.lifetime;
      let scale = slot.size;
      if (slot.kind === 'paint-mist' || slot.kind === 'suds') {
        scale *= (0.7 + lifeT * 0.9) * (1 - lifeT * 0.65);
      } else if (slot.kind === 'gold' || slot.kind === 'sparks') {
        scale *= Math.max(0.05, 1 - lifeT);
      } else {
        scale *= lifeT > 0.7 ? Math.max(0.05, (1 - lifeT) / 0.3) : 1;
      }

      this.dummy.position.set(slot.px, slot.py, slot.pz);
      this.dummy.rotation.set(slot.rx, slot.ry, slot.rz);
      this.dummy.scale.setScalar(Math.max(0.001, scale));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }

    this.mesh.count = highestActive + 1;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export { PARTICLE_KINDS };
