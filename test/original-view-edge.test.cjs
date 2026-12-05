// Reference hashes are 240 x 136 world frames from the native TIC-80 engine
// running the original v1.10 web cartridge, with its HUD hidden for comparison.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const context = vm.createContext({ console, atob, TextDecoder, TextEncoder });
context.window = context;
for (const file of ['vendor/fengari.js', 'src/game/cartridge.js', 'src/game/runtime.js', 'src/render/original-view.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}
const cart = context.MadCartridge;
const originalLua = cart.lua;

function renderHash(fixture, checkpointPad, useGameFloorArt = false) {
  cart.lua = originalLua + '\n' + fixture;
  let frame;
  try {
    frame = context.createGameRuntime().frame();
  } finally {
    cart.lua = originalLua;
  }

  let bytes;
  const ctx = {
    createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
    putImageData: (image) => {
      bytes = image.data;
    }
  };
  context.createOriginalView({ getContext: () => ctx }, checkpointPad, useGameFloorArt).draw(frame);
  return createHash('sha256').update(bytes).digest('hex');
}

test('room 13 shows the wrapped tiles beyond the eastern edge of the cartridge map', () => {
  const fixture = 'gs=2; loadLevel(13); pl.x=46*8; pl.y=18*8; t=6';
  assert.equal(renderHash(fixture, context.checkpointPad), 'da141815ff5a0588c28c400e99149487ad36e5b00673e4efebbae11ef90be1ba');
  assert.equal(
    renderHash(fixture),
    '3e3add4096b17fab5a45899d49e941ba89ae8c905063335d29f3a8282ee557f9'
  );
});

test('a camera above and left of the cartridge origin shows the wrapped background and foreground', () => {
  const fixture = 'gs=2; loadLevel(1); pl.x=24; pl.y=16; t=6';
  assert.equal(renderHash(fixture, context.checkpointPad), '3b1ea0818a44788ed6ef620b54c5e5d33e0929b9ad934f1b2f286d2ecc83d078');
  assert.equal(
    renderHash(fixture),
    '98e570267720aa485444f3c76a2800ef8fc1aadb7e2975b989c4d7c9c2bc5eb3'
  );
});

test('foreground map coordinates wrap while the spawn marker underlay uses clipped mget', () => {
  const fixture = `
    gs=2; loadLevel(1); t=6
    function TIC()
      cls(5)
      mset(0,135,254); mset(0,0,239)
      mset(239,135,17); mset(1,135,171)
      assert(mget(0,136)==0 and mget(-1,135)==0 and mget(240,0)==0)
      map(-241,-1,31,18,0,0,1,1,redraw)
    end`;
  assert.equal(renderHash(fixture), 'd42e93f6557250248dec1205ab1f6f4b541f4c3c02d14605adc17be3d0cee776');
});

test('the palace and the last trial each show starlight across their shared atlas seam', () => {
  // Atlas (179,49) is the last trial's east wall. (180,49) is the palace's west wall.
  function seam(level, draws) {
    return renderHash(`gs=2; loadLevel(${level}); function TIC() cls(0); ${draws} end`, context.checkpointPad);
  }
  const starSprites = 'spr(mget(170,120),0,0,1); spr(mget(170,120),8,0,1)';
  const mapLayers = 'map(170,120,1,1,0,0,1); map(170,120,1,1,8,0,1); map(179,49,2,1,0,0,1,1,redraw)';
  for (const [level, ownX, screenX] of [[7, 180, 8], [16, 179, 0]]) {
    const expected = seam(level, starSprites + `; spr(mget(${ownX},49),${screenX},0,1)`);
    assert.equal(seam(level, mapLayers), expected,
      'only the active room should draw in front of the two stars');
  }
});

test('the playable top-down view joins butter patches and animates every painted fire tile with the cluster', () => {
  // (197,22) is one of the nine prepainted final-frame fire tiles in Trial II.
  assert.equal(cart.map[22 * 240 + 197], 82);
  const sample = (id, tick, right, custom = true) => renderHash(`
    gs=2; loadLevel(13); t=${tick};
    function TIC() mset(197,22,${id}); mset(198,22,${right}); cls(0); map(197,22,1,1,0,0,1,1,redraw) end`,
    context.checkpointPad, custom);
  for (const tick of [0, 29, 30, 59]) {
    assert.equal(sample(82, tick, 80), sample(80, tick, 82), 'painted and ignited tiles share the same burn pose and bank');
  }
  assert.equal(sample(82, 29, 255), sample(82, 0, 255));
  assert.notEqual(sample(82, 30, 255), sample(82, 29, 255), 'the cluster changes pose after 30 ticks');
  assert.notEqual(sample(82, 30, 255), sample(82, 30, 255, false), 'old static tile art must not leak into the playable view');
  assert.notEqual(sample(238, 0, 238), sample(238, 0, 255), 'adjoining butter removes the bordering rim');
  assert.notEqual(sample(16, 30, 255), sample(16, 30, 255, false), 'the playable lava uses bubbles when switching to top-down');
  for (const id of [17, 164, 166, 180, 182]) assert.equal(sample(id, 30, 255), sample(id, 30, 255, false));
});
