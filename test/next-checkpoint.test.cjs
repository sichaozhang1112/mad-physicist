const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const context = vm.createContext({ console, atob, TextDecoder, TextEncoder });
context.window = context;
for (const file of ['vendor/fengari.js', 'src/game/cartridge.js', 'src/game/runtime.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}

function stagedGame(setup) {
  const cart = context.MadCartridge;
  const source = cart.lua;
  cart.lua += `
    local simulate = TIC
    function TIC()
      if t == 0 then gs = 2; ${setup} end
      simulate()
    end`;
  try {
    return context.createGameRuntime();
  } finally {
    cart.lua = source;
  }
}

function portals(frame) {
  return Array.from(frame.entities)
    .filter((e) => e.kind === 'portal')
    .sort((a, b) => a.code - b.code)
    .map((e) => e.closed);
}

test('next checkpoint follows all three cartridge trials, then hands the final fight to the player', () => {
  const game = context.createGameRuntime({ startInClassroom: true });
  const route = [2, 3, 4, 5, 6, 7, 8, 9, 10, 7, 11, 12, 13, 7, 14, 15, 16, 7];
  const hubFlags = [];
  let frame = game.frame();
  for (const level of route) {
    const tick = frame.tick;
    frame = game.nextCheckpoint();
    assert.equal(frame.tick, tick + 1);
    assert.equal(frame.level, level);
    const { x, y } = frame.player;
    assert.equal(frame.map.tiles[(frame.map.y + y / 8) * 240 + frame.map.x + x / 8], 254, 'native spawn');
    assert.deepEqual(
      Array.from(frame.artifacts, (a) => a.owned),
      [true, level >= 5, level >= 7]
    );
    assert.equal(frame.player.hp, 50);
    assert.equal(frame.player.keys, 0);
    if (level === 7) hubFlags.push(portals(frame));
  }
  assert.deepEqual(hubFlags, [
    [false, false, false],
    [true, false, false],
    [true, true, false],
    [true, true, true]
  ]);
  frame = game.nextCheckpoint();
  assert.equal(frame.dialog.id, 6);
  assert.deepEqual([frame.player.x, frame.player.y, frame.player.maxHp], [112, 360, 200]);
  frame = game.nextCheckpoint();
  assert.equal(frame.boss.hp, 500);
  assert.equal(frame.dialog, null);
  assert.equal(game.nextCheckpoint(), null, 'no room beyond the active encounter');
  assert.equal(game.frame().tick, frame.tick + 1, 'an unavailable jump does not consume a tick');
});

test('leaving a mentor dialogue keeps health and relic mode while dropping room keys and pending hits', () => {
  const game = stagedGame(`
    loadLevel(4); aMng[1] = theGr; theGr.mode = 1
    pl.hp = 23; pl.key1 = 2; pl.tiStun = 10; pl.state = 1; pl.ti1 = 8
    pl.onButter = true; pl.lastMove = {1, 0}; pl.willKnockWithDmg = true
    pl.lastBtn6 = 2; dialog(4)
  `);
  assert.equal(game.frame().dialog.id, 4);
  const next = game.nextCheckpoint();
  assert.deepEqual([next.level, next.player.x, next.player.y, next.player.hp], [5, 8, 88, 23]);
  assert.deepEqual([next.player.keys, next.player.stun, next.player.attacking], [0, 0, false]);
  assert.deepEqual(
    Array.from(next.artifacts, (a) => a.owned),
    [true, true, false]
  );
  assert.deepEqual([next.artifacts[0].mode, next.artifacts[0].active], [1, false]);
  assert.equal(next.dialog, null);
});

test('advancing from a death dialogue revives the player at the next spawn', () => {
  const game = stagedGame('loadLevel(1); pl:onHit(damage(100))');
  const dead = game.frame();
  assert.equal(dead.dialog.id, 0);
  assert.equal(dead.player.dead, true);
  const next = game.nextCheckpoint();
  assert.deepEqual(
    [next.level, next.player.x, next.player.y, next.player.hp, next.player.dead],
    [2, 8, 64, 50, false]
  );
  assert.equal(next.artifacts[0].owned, true);
  assert.equal(next.dialog, null);
});

test('a late trial entry opens its own hub seal and leaves other branches selectable', () => {
  const game = stagedGame('pl.cleared[14] = true; loadLevel(13)');
  game.frame();
  const hub = game.nextCheckpoint();
  assert.equal(hub.level, 7);
  assert.deepEqual(portals(hub), [false, true, true]);
  assert.deepEqual(
    [58, 66, 74].map((y) => hub.map.tiles[y * 240 + 193]),
    [145, 255, 255]
  );
  assert.equal(game.nextCheckpoint().level, 8);
});

test('a failed boss attempt can retry the final checkpoint, while victory retains the native ending', () => {
  const setup = 'pl.cleared[8]=true; pl.cleared[11]=true; pl.cleared[14]=true; loadLevel(7); Trinity:init()';
  const lost = stagedGame(setup + '; pl.maxHp=200; pl:hpUp(300)');
  assert.equal(lost.frame().dialog.id, 7);
  const retry = lost.nextCheckpoint();
  assert.equal(retry.player.dead, false);
  assert.equal(retry.player.hp, 50);
  assert.equal(retry.dialog.id, 6);
  assert.equal(lost.nextCheckpoint().boss.hp, 500);

  const won = stagedGame(setup + '; Trinity:death()');
  assert.equal(won.frame().dialog.id, 8);
  assert.equal(won.nextCheckpoint(), null);
  won.frame([false, false, false, false, true]);
  won.frame();
  assert.equal(won.frame([false, false, false, false, true]).scene, 'credits');
  assert.equal(won.nextCheckpoint(), null);
  assert.equal(context.createGameRuntime({ startInClassroom: true }).frame().level, 1);
});

test('walking through a pad plays a single expanding ring at the new spawn', () => {
  const game = stagedGame('loadLevel(1); pl.x=43*8; pl.y=8*8');
  let frame = game.frame();
  assert.equal(frame.level, 1);
  for (let i = 0; i < 10 && frame.level === 1; i++) frame = game.frame([false, false, false, true]);
  assert.equal(frame.level, 2);
  const x = frame.player.x + frame.player.w / 2, y = frame.player.y + frame.player.h / 2;
  const ring = () => frame.draws.find(d => d.op === 'circb' &&
    d.args[0] === x - frame.camera.x && d.args[1] === y - frame.camera.y);
  assert.equal(ring()?.args[2], 3);
  for (let i = 0; i < 16; i++) frame = game.frame();
  assert.equal(ring()?.args[2], 11);
  for (let i = 0; i < 16; i++) frame = game.frame();
  assert.equal(ring(), undefined);
});
