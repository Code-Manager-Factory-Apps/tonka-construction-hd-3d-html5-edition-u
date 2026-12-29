import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PARTICLE_KINDS, PARTICLE_PRESETS, ParticlePool } from '../../src/modern/effects/index.ts';

function makeDeterministicRandom(): () => number {
  let seed = 0x12345678;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

describe('Slice 8 — Pooled 3D Particle Effects', () => {
  it('supports all 8 required particle kinds with distinct presets and lifecycle', () => {
    const expected = ['dirt', 'rocks', 'gold', 'snow', 'concrete', 'paint-mist', 'suds', 'sparks'];
    assert.deepEqual([...PARTICLE_KINDS], expected);

    const pool = new ParticlePool({ capacity: 256, random: makeDeterministicRandom() });
    for (const kind of PARTICLE_KINDS) {
      assert.ok(PARTICLE_PRESETS[kind], `Missing preset for ${kind}`);
      const emitted = pool.emit(kind, { x: 0, y: 1.5, z: 0 }, { count: 10 });
      assert.equal(emitted, 10);
    }

    const afterEmit = pool.stats();
    assert.equal(afterEmit.activeCount, 80);
    for (const kind of PARTICLE_KINDS) {
      assert.equal(afterEmit.activeByKind[kind], 10);
    }

    // Step simulation until all particles expire naturally
    for (let i = 0; i < 40; i++) {
      pool.step(0.08);
    }
    const afterExpire = pool.stats();
    assert.equal(afterExpire.activeCount, 0);
    assert.equal(pool.mesh.count, 0);

    pool.dispose();
  });

  it('recycles oldest slots without exceeding fixed pool capacity', () => {
    const pool = new ParticlePool({ capacity: 16, random: makeDeterministicRandom() });
    pool.emit('sparks', { x: 0, y: 1, z: 0 }, { count: 12 });
    pool.emit('paint-mist', { x: 1, y: 1, z: 0 }, { count: 10, color: '#33d032' });

    const stats = pool.stats();
    assert.equal(stats.capacity, 16);
    assert.equal(stats.activeCount, 16);
    assert.equal(stats.totalEmitted, 22);
    assert.equal(stats.recycledCount, 6);

    pool.clear();
    assert.equal(pool.stats().activeCount, 0);
    pool.dispose();
  });
});
