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
  'src/game/cartridge.js',
  'src/game/runtime.js',
  'src/render/voxel-art.js',
  'src/render/pixel-look.js',
  'src/render/renderer.js'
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

test('flammable deck and retracting fire gates use the enemy burn frames on both map axes', (t) => {
  const sculpt = context.createCartSculpt;
  const burnId = new WeakMap();
  let freezeGeometry;
  context.createCartSculpt = (...args) => {
    const geometry = sculpt(...args);
    if (args[0] === 210 || args[0] === 211) burnId.set(geometry, args[0]);
    if (args[0] === 212) freezeGeometry = geometry;
    return geometry;
  };
  t.after(() => { context.createCartSculpt = sculpt; });

  function room(id, setup) {
    const cart = context.MadCartridge, source = cart.lua;
    cart.lua += `\nlocal simulate=TIC; function TIC() if t==0 then gs=2; loadLevel(${id}); ${setup} end; simulate() end`;
    try {
      return context.createGameRuntime();
    } finally {
      cart.lua = source;
    }
  }
  function flamesAt(x, z) {
    const result = [];
    world.traverseVisible(o => {
      if (!o.isPoints || !burnId.has(o.geometry)) return;
      const p = o.getWorldPosition(new T.Vector3());
      if (Math.floor(p.x) === x && Math.floor(p.z) === z) result.push(o.geometry);
    });
    return result;
  }
  function tileAt(frame, x, z) {
    return frame.map.tiles[(frame.map.y + z) * 240 + frame.map.x + x];
  }
  for (const style of ['original', 'tall', 'cluster']) {
    const options = style === 'cluster' ? undefined : { fireStyle: style };
    const renderer = context.createVoxelRenderer({ style: {}, clientWidth: 960, clientHeight: 640 }, options);
    const lesson = room(6, 'pl.x=180; pl.y=68; pl.fwd={1,0}; aMng[1]=theGr; aMng[2]=theTM; aMng[3]=theKW');
    const templates = new Map();
    for (let tick = 1; tick <= 60; tick++) {
      // Release the native Kelvin heat shot at the ranger on (27,9).
      const frame = lesson.frame([false, false, false, false, false, tick === 5]);
      if (![15, 29, 30, 59, 60].includes(tick)) continue;
      renderer.draw(frame);
      const ranger = frame.entities.find(e => e.kind === 'ranger' && e.x === 216 && e.y === 72);
      assert.ok(ranger.fire > 0, 'the reference flame must come from a real heat hit');
      const id = 210 + Math.floor(tick / 30) % 2;
      const [reference] = flamesAt(27, 9);
      assert.equal(burnId.get(reference), id, 'the native burn toggles cartridge frames every 30 ticks');
      templates.set(id, reference);
      const gate = flamesAt(16, 8);
      const closed = tick === 15 || tick >= 59;
      assert.equal(tileAt(frame, 16, 8), closed ? 182 : 255, 'verify the native open/closed state');
      if (closed) {
        assert.ok(gate.includes(reference), style + ': the closed gate should use the burning ranger’s flame');
        if (style === 'cluster') assert.equal(gate.length, 3, 'fire gates use the selected cluster by default');
      } else {
        assert.equal(gate.length, 0, 'retracted gate tiles must stop emitting fire');
      }
      assert.equal(tileAt(frame, 14, 8), 164);
      const crystals = world.getObjectsByProperty('geometry', freezeGeometry);
      assert.ok(freezeGeometry && crystals.some(o => o.visible && o.position.x === 14.5 && o.position.z === 8.5),
        'the ice gate should display the cartridge freeze pose in its active cell');
      assert.equal(flamesAt(14, 8).length, 0, 'the neighbouring ice gate must not catch fire');
    }

    const trial = room(11, 'pl.x=56; pl.y=128');
    for (let tick = 1; tick <= 30; tick++) {
      const frame = trial.frame();
      if (tick !== 1 && tick !== 30) continue;
      renderer.draw(frame);
      const geometry = templates.get(tick === 1 ? 210 : 211);
      assert.deepEqual([tileAt(frame, 7, 12), tileAt(frame, 5, 24), tileAt(frame, 11, 13)], [166, 80, 16]);
      assert.ok(flamesAt(7, 12).includes(geometry), style + ': a horizontal fire gate must match');
      assert.ok(flamesAt(5, 24).includes(geometry), style + ': burning floor must match');
      if (style === 'cluster') assert.equal(flamesAt(5, 24).length, 3, 'floor fire shares the default cluster');
      assert.equal(flamesAt(11, 13).length, 0, 'molten lava keeps its own surface');
    }
    if (style === 'cluster') {
      // The west fire patch in the third chamber of Trial II is painted with the
      // last frame of the floor-fire animation. Its native map bytes stay intact.
      const west = room(13, 'pl.x=88; pl.y=168');
      const frame = west.frame();
      renderer.draw(frame);
      let tiles = 0;
      for (let y = 22; y <= 24; y++) {
        for (let x = 9; x <= 13; x++) {
          if (tileAt(frame, x, y) !== 82) continue;
          tiles++;
          assert.equal(flamesAt(x, y).length, 3, 'every painted fire cell gets the same flame cluster');
        }
      }
      assert.equal(tiles, 9);

      const patch = room(5, 'pl.x=158; pl.y=192; pl.fwd={1,0}; aMng[1]=theGr; aMng[2]=theTM; aMng[3]=theKW');
      for (let tick = 1; tick <= 99; tick++) {
        const cast = tick === 5 || (tick >= 40 && tick < 72) || tick === 84;
        const live = patch.frame([false, false, false, false, false, cast]);
        if (![1, 19, 99].includes(tick)) continue;
        renderer.draw(live);
        const onFire = tick === 19;
        assert.equal(tileAt(live, 22, 24), onFire ? 80 : 238);
        assert.equal(flamesAt(22, 24).length, onFire ? 3 : 0, 'the same tile follows an actual heat and cold shot');
      }
    }
  }
});
