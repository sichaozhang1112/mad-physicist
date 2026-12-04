// The freight shutter stands over walkable deck. Inspect the actual Three.js
// scene, without a GPU, while the cartridge processes a key on each gate axis.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const context = vm.createContext({ console, atob, TextDecoder, TextEncoder });
context.window = context;
for (const file of [
  'vendor/three.min.js',
  'vendor/fengari.js',
  'cartridge.js',
  'runtime.js',
  'voxel-art.js',
  'pixel-look.js',
  'renderer.js'
]) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}
const T = context.THREE;
let world;
T.WebGLRenderer = class {
  shadowMap = {};
  setPixelRatio() {}
  setSize() {}
  setRenderTarget() {}
  getRenderTarget() {
    return null;
  }
  clear() {}
  clearDepth() {}
  render(scene) {
    if (scene.children.some((object) => object.isGroup)) {
      scene.updateMatrixWorld(true);
      world = scene;
    }
  }
};

function gateAt(x, z) {
  return world.getObjectsByProperty('name', 'keyed-door-freight')
    .find(g => Math.hypot(g.position.x - x - 0.5, g.position.z - z - 0.5) < 0.8);
}

function assertDeckAt(x, z) {
  const ray = new T.Raycaster(new T.Vector3(x + 0.5, 5, z + 0.5), new T.Vector3(0, -1, 0));
  const chunks = [];
  world.traverse(o => { if (o.geometry?.userData.gateRuns) chunks.push(o); });
  const hit = ray.intersectObjects(chunks, false)[0];
  assert.ok(hit, 'there must be a floor under the shutter');
  assert.equal(hit.point.y, 0);
  const tile = Math.floor(16 * hit.uv.x) + 16 * Math.floor(16 * (1 - hit.uv.y));
  assert.equal(tile, 255, 'the gate sprite must not be painted on the passable floor');
}

for (const spec of [
  { room: 1, x: 112, y: 56, gx: 16, gz: 8, id: 165, transition: 178, button: 3 },
  { room: 9, x: 368, y: 112, gx: 47, gz: 13, id: 181, transition: 179, button: 0 }
]) {
  test('native gate ' + spec.id + ' spends one key and retracts its freight slats above neutral deck', () => {
    const cart = context.MadCartridge, original = cart.lua;
    cart.lua += `
      local simulate = TIC
      function TIC()
        if t == 0 then gs=2; loadLevel(${spec.room}); pl.x=${spec.x}; pl.y=${spec.y} end
        if t == 2 then pl:getKey() end
        simulate()
      end`;
    let game;
    try {
      game = context.createGameRuntime();
    } finally {
      cart.lua = original;
    }
    const renderer = context.createVoxelRenderer({ style: {}, clientWidth: 960, clientHeight: 640 });
    function step(buttons = []) {
      const frame = game.frame(buttons);
      renderer.draw(frame);
      return frame;
    }
    const tile = f => f.map.tiles[(f.map.y + spec.gz) * 240 + f.map.x + spec.gx];
    const forward = [];
    forward[spec.button] = true;
    const closed = step();
    assert.equal(tile(closed), spec.id);
    const gate = gateAt(spec.gx, spec.gz);
    assert.ok(gate);
    const slat = gate.getObjectByName('lift slat 0');
    const low = () => {
      slat.geometry.computeBoundingBox();
      return slat.geometry.boundingBox.min.y;
    };
    const closedHeight = low();
    assertDeckAt(spec.gx, spec.gz);
    const blocked = step(forward);
    assert.deepEqual([blocked.player.x, blocked.player.y], [spec.x, spec.y]);
    assert.equal(tile(blocked), spec.id);

    let frame = step(forward);
    assert.equal(tile(frame), spec.transition);
    assert.equal(frame.player.keys, 0);
    for (let age = 1; age <= 30; age++) {
      frame = step(forward);
      assert.equal(tile(frame), 255);
      if (age === 7) assert.ok(low() > closedHeight, 'slats rise during the native unlock animation');
      if (age === 14) assert.equal(gateAt(spec.gx, spec.gz), undefined);
    }
    assertDeckAt(spec.gx, spec.gz);
    assert.ok(spec.id === 165 ? frame.player.x >= (spec.gx + 1) * 8 : frame.player.y + 16 <= spec.gz * 8,
      'the whole student can pass through the open run');
  });
}
