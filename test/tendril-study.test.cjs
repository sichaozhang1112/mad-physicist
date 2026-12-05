const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require('../vendor/three.min.js');

const window = { THREE };
for (const file of ['src/render/tentacles.js', 'previews/tendrils/placements.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), { window });
}
const motions = ['tip', 'wave', 'grip'];

test('placement changes the path, while switching motion keeps the path and finish for each prop', () => {
  const props = { mail: 'mail', stock: 'stock', envelope: 'envelope', plaqueEdges: 'plaqueEdges' };
  const finishes = new Set();
  const layouts = { sealedArms: new Set(), openArms: new Set(), plaqueArms: new Set() };
  for (const placement of ['corners', 'edge', 'behind']) {
    let rest;
    for (const motion of motions) {
      const stage = {
        tentacle(part, points, { name, phase, motion: gesture, ...finish }) {
          assert.equal(gesture, motion);
          finishes.add(JSON.stringify(finish));
          return { part, points, phase };
        }
      };
      const arms = window.createPlacementStudy(stage, props, placement, motion);
      rest ??= arms;
      assert.deepEqual(arms, rest);
      for (const [prop, pair] of Object.entries(arms)) layouts[prop].add(JSON.stringify(pair));
    }
  }
  assert.equal(finishes.size, 1, 'all nine combinations must use the same material, thickness and motion amplitude');
  for (const paths of Object.values(layouts)) assert.equal(paths.size, 3);
});

test('tip curls, traveling bends and a held grip are distinct poses on the same four-second clock', () => {
  function model(motion) {
    return window.createVoxelTentacle(new THREE.Group(), [[0, 0], [40, 0], [80, 0], [120, 0]],
      { finish: 'smooth', radius: 1.9, tipRadius: 0.32, amplitude: 2.8, motion }, new THREE.PointsMaterial());
  }
  function pose(arm, tick) {
    arm.update(tick);
    return arm.geometry.attributes.position.array.slice();
  }
  function movement(rest, other, from, to) {
    let max = 0;
    for (let i = 0; i < rest.length; i += 3) {
      if (rest[i] < from || rest[i] > to) continue;
      const distance = Math.hypot(other[i] - rest[i], other[i + 1] - rest[i + 1], other[i + 2] - rest[i + 2]);
      max = Math.max(max, distance);
    }
    return max;
  }
  const [tip, wave, grip] = motions.map(model);
  const rest = pose(tip, 0);
  for (const arm of [tip, wave, grip]) {
    assert.deepEqual(pose(arm, 0), rest);
    const sample = pose(arm, 56);
    assert.deepEqual(pose(arm, 240), rest);
    assert.deepEqual(pose(arm, 296), sample);
  }
  const curled = pose(tip, 60);
  assert.equal(movement(rest, curled, 0, 68), 0);
  assert.ok(movement(rest, curled, 101, 120) > 1);
  const early = pose(wave, 55), late = pose(wave, 142);
  assert.ok(movement(rest, early, 12, 45) > movement(rest, early, 100, 120));
  assert.ok(movement(rest, late, 12, 45) < movement(rest, late, 100, 120));
  const held = pose(grip, 124);
  assert.deepEqual(pose(grip, 149), held);
  assert.ok(movement(rest, held, 60, 120) > 1, 'the pause should occur while gripping');
  assert.notDeepEqual(pose(grip, 205), held);
});
