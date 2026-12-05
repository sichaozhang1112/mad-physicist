const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
function load(context, name) {
  vm.runInContext(fs.readFileSync(path.join(root, name), 'utf8'), context, { filename: name });
}
function sandbox(native = false) {
  const context = vm.createContext({ console, atob });
  context.window = context;
  if (native) for (const source of ['vendor/fengari.js', 'src/game/cartridge.js']) load(context, source);
  load(context, 'src/game/runtime.js');
  load(context, 'src/game/navigation.js');
  return context;
}

function room(width, height, x, y) {
  const map = {
    x: 20,
    y: 15,
    width: width - 1,
    height: height - 1,
    tiles: new Uint8Array(240 * 136),
    version: 0
  };
  const f = {
    scene: 'play',
    level: 1,
    tick: 1,
    player: { id: 1, x, y, w: 16, h: 16, keys: 0 },
    entities: [],
    map,
    camera: { x: 0, y: 0 }
  };
  function put(i, j, id) {
    map.tiles[(map.y + j) * 240 + map.x + i] = id;
    map.version++;
  }
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) put(i, j, i && j && i < width - 1 && j < height - 1 ? 255 : 6);
  return { f, put };
}

function stepToRest(n, f, check, update = () => {}) {
  const positions = [];
  for (let i = 0; i < 600; i++) {
    update(i);
    const d = n.directions(f);
    if (!d) return positions;
    const [dx, dy] = d;
    assert(dx === -1 || dx === 0 || dx === 1);
    assert(dy === -1 || dy === 0 || dy === 1);
    for (const [x, y] of [
      [f.player.x + dx, f.player.y],
      [f.player.x + dx, f.player.y + dy]
    ])
      check(x, y);
    f.player.x += dx;
    f.player.y += dy;
    f.tick++;
    positions.push([f.player.x, f.player.y]);
  }
  assert.fail('destination should finish or stop at a reachable approach');
}

function noTerrain(f, ids) {
  return (x, y) => {
    for (let j = Math.floor(y / 8); j <= Math.floor((y + 15) / 8); j++)
      for (let i = Math.floor(x / 8); i <= Math.floor((x + 15) / 8); i++) {
        const id = f.map.tiles[(f.map.y + j) * 240 + f.map.x + i];
        assert(!ids.includes(id), '16×16 player overlaps forbidden tile ' + [id, i, j]);
      }
  };
}

test('an almost axial classroom click takes one lateral pixel without a diagonal detour', () => {
  const ctx = sandbox(true),
    runtime = ctx.createGameRuntime({ startInClassroom: true });
  const nav = ctx.createMouseNavigation();
  let f = runtime.frame([]);
  assert.deepEqual([f.player.x + 8, f.player.y + 8], [88, 80]);
  assert(nav.setTarget(f, { x: 87, y: 99 }));
  let sideways = 0;
  for (let i = 1; i <= 19; i++) {
    const d = nav.directions(f);
    assert(d);
    sideways += Math.abs(d[0]);
    f = runtime.frame([d[1] < 0, d[1] > 0, d[0] < 0, d[0] > 0]);
    assert.equal(f.player.y + 8, 80 + i);
    assert(Math.abs(f.player.x + 8 - (88 - i / 19)) <= 0.5, 'stay on the nearest pixel of the clicked line');
  }
  assert.equal(sideways, 1);
  assert.deepEqual([f.player.x + 8, f.player.y + 8], [87, 99]);
  assert.equal(nav.directions(f), null);
});

test('an unobstructed sloping line spreads its diagonal steps across the entire walk', () => {
  const { f } = room(18, 14, 16, 32),
    n = sandbox().createMouseNavigation();
  assert(n.setTarget(f, { x: 85, y: 64 }));
  const steps = stepToRest(n, f, noTerrain(f, [0, 6]));
  assert.equal(steps.length, 61);
  for (const [i, [x, y]] of steps.entries()) {
    assert.equal(x, 16 + i + 1);
    assert(Math.abs(y - (32 + (24 * (i + 1)) / 61)) <= 0.5);
  }
  assert.deepEqual([f.player.x + 8, f.player.y + 8], [85, 64]);
});

test('clicking the starfield outside the western palace wall cannot set a destination in the last trial', () => {
  const ctx = sandbox(true);
  ctx.MadCartridge.lua += '\ngs=2; pl.cleared[8]=true; loadLevel(7); pl.x=48; pl.y=120';
  const f = ctx.createGameRuntime().frame();
  const nav = ctx.createMouseNavigation();
  assert.equal(f.map.tiles[49 * 240 + 178], 255, 'the adjacent atlas cell still contains native trial floor');
  assert.equal(nav.setTarget(f, { x: -12, y: 124 }), false);
  assert.ok(nav.setTarget(f, { x: 84, y: 124 }), 'nearby floor inside the palace stays walkable');
});

test('one destination routes the full footprint around a wall; a one-tile opening is too narrow', () => {
  const n = sandbox().createMouseNavigation(),
    { f, put } = room(18, 14, 16, 32);
  for (let z = 2; z <= 7; z++) put(7, z, 6);
  put(7, 8, 16); // Running on the shortest lower line would touch lava.
  assert(n.setTarget(f, { x: 108, y: 40 }));
  const steps = stepToRest(n, f, noTerrain(f, [0, 6, 16]));
  assert(
    steps.some(([, y]) => y >= 72),
    'walk below the wall and lava, even though that initially leads away'
  );
  assert.deepEqual([f.player.x + 8, f.player.y + 8], [108, 40]);
  assert.equal(n.directions(f), null);
});

test('a drop or removal of blockers during travel changes the route without another click', () => {
  const { f, put } = room(18, 10, 16, 32),
    n = sandbox().createMouseNavigation();
  const fence = { kind: 'fence', id: 2, x: 64, y: 8, w: 8, h: 64 };
  f.entities = [fence];
  f.entities.push({ kind: 'weakRock', id: 3, x: 88, y: 32, w: 8, h: 8 });
  assert(n.setTarget(f, { x: 112, y: 40 }));
  let deviation = false;
  stepToRest(
    n,
    f,
    (x, y) => {
      noTerrain(f, [0, 6, 80])(x, y);
      for (const e of f.entities)
        assert(!(x <= e.x + e.w - 1 && x + 15 >= e.x && y <= e.y + e.h - 1 && y + 15 >= e.y));
      if (y !== 32) deviation = true;
    },
    (tick) => {
      if (tick === 8) f.entities = f.entities.filter((e) => e !== fence); // no terrain version change
      if (tick === 10) put(8, 4, 80); // a freshly ignited patch in the player's approach
    }
  );
  assert(deviation);
  assert.deepEqual([f.player.x + 8, f.player.y + 8], [112, 40]);
});

test('available keys and untargeted doorways do not turn a safe walk into an unintended interaction', () => {
  const { f, put } = room(18, 14, 16, 32),
    n = sandbox().createMouseNavigation();
  f.player.keys = 1;
  for (let y = 3; y < 7; y++) put(7, y, 165);
  const portal = { kind: 'portal', id: 2, x: 73, y: 55, w: 16, h: 16, closed: false };
  f.entities = [portal];
  assert(n.setTarget(f, { x: 116, y: 40 }));
  stepToRest(n, f, (x, y) => {
    noTerrain(f, [0, 6, 165])(x, y);
    assert(!(x <= portal.x + 15 && x + 15 >= portal.x && y <= portal.y + 15 && y + 15 >= portal.y));
  });
  assert.deepEqual([f.player.x + 8, f.player.y + 8], [116, 40]);
  assert(n.setTarget(f, { x: portal.x + 8, y: portal.y + 8 }));
  stepToRest(n, f, noTerrain(f, [0, 6]));
  assert.deepEqual([f.player.x + 8, f.player.y + 8], [portal.x + 8, portal.y + 8]);
});

test('the original first key, keyed shutter, and unbroken rock wall keep their native roles', () => {
  const ctx = sandbox(true),
    runtime = ctx.createGameRuntime({ startInClassroom: true }),
    nav = ctx.createMouseNavigation();
  let f = runtime.frame([]);
  function walk(x, y) {
    assert(nav.setTarget(f, { x, y }));
    for (let i = 0; i < 600; i++) {
      const d = nav.directions(f);
      if (!d) return;
      f = runtime.frame([d[1] < 0, d[1] > 0, d[0] < 0, d[0] > 0]);
    }
    assert.fail('did not finish');
  }
  walk(100, 44);
  assert.equal(f.player.keys, 1, 'collect the north key using normal movement only');
  walk(150, 72);
  assert.equal(f.player.keys, 0, 'native touch consumes that key');
  assert.equal(f.map.tiles[8 * 240 + 16], 255, 'the native door cleared its entire run');
  assert(f.player.x >= 136);
  walk(208, 80);
  assert.equal(f.map.tiles[9 * 240 + 22], 144, 'navigation does not break rocks for the player');
  assert(f.player.x + 15 < 176, 'stop on the accessible side of the wall before Newton');
  assert.equal(f.dialog, null);
});

test('a moving enemy crossing an established route is avoided even without any mset change', () => {
  const { f } = room(18, 12, 16.5, 32.5);
  const n = sandbox().createMouseNavigation();
  const slime = { id: 3, kind: 'slime', x: 52.5, y: 32.5, w: 8, h: 8 };
  assert(n.setTarget(f, { x: 108.5, y: 40.5 }));
  const version = f.map.version;
  const steps = stepToRest(
    n,
    f,
    (x, y) => {
      noTerrain(f, [0, 6])(x, y);
      if (f.entities.length)
        assert(!(x <= slime.x + 7 && x + 15 >= slime.x && y <= slime.y + 7 && y + 15 >= slime.y));
    },
    (i) => {
      if (i === 5) f.entities.push(slime);
    }
  );
  assert.equal(f.map.version, version);
  assert(steps.some(([, y]) => y !== 32.5));
  assert.deepEqual([f.player.x + 8, f.player.y + 8], [108.5, 40.5]);
});
