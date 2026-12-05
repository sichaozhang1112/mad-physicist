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

function classroom(setup = '') {
  const cart = context.MadCartridge;
  const source = cart.lua;
  if (setup) {
    cart.lua += '\nlocal simulate=TIC; function TIC() if t==0 then ' + setup + ' end; simulate() end';
  }
  try {
    return context.createGameRuntime({ startInClassroom: true });
  } finally {
    cart.lua = source;
  }
}

const pressed = (...ids) => Array.from({ length: 8 }, (_, i) => ids.includes(i));
const facing = f => [f.player.dx, f.player.dy];
const position = f => [f.player.x, f.player.y];
const sprite = frame => frame.draws.find(draw => draw.op === 'spr' && draw.owner === frame.player.id).args;

for (const [side, dx, dy, idle, sword, flip] of [
  ['left', -1, 0, 260, 336, 1], ['right', 1, 0, 260, 336, 0],
  ['up', 0, -1, 264, 296, 0], ['down', 0, 1, 256, 288, 0]
]) {
  test('a ground click (' + side + ') shows a stationary turn before the native swing', () => {
    const game = classroom();
    const start = game.frame();
    const point = { x: start.player.x + 8 + dx * 24, y: start.player.y + 8 + dy * 24 };
    const turn = game.frame([], point);
    assert.deepEqual(position(turn), position(start));
    assert.deepEqual(facing(turn), [dx, dy]);
    assert.equal(turn.player.attacking, false);
    assert.deepEqual([sprite(turn)[0], sprite(turn)[5]], [idle, flip]);

    const hit = game.frame(pressed(4), point);
    assert.deepEqual(position(hit), position(start));
    assert.deepEqual(facing(hit), [dx, dy]);
    assert.deepEqual([hit.player.attacking, hit.player.timer], [true, 29]);
    assert.deepEqual([sprite(hit)[0], sprite(hit)[5]], [sword, flip]);
  });
}

test('walking forward keeps its step while the native sword hits only the clicked enemy behind', () => {
  const game = classroom(`
    table.insert(mMng, staticRanger(72,74,{0,-1}))
    table.insert(mMng, staticRanger(105,74,{0,-1}))
  `);
  game.frame();
  const aim = { x: 50, y: 80 };
  const first = game.frame(pressed(3, 4), aim);
  assert.deepEqual(position(first), [81, 72], 'native movement runs before starting the swing');
  assert.deepEqual(facing(first), [-1, 0]);
  let frame;
  for (let i = 0; i < 14; i++) {
    // A second click during wind-up cannot steal or queue a new swing.
    frame = game.frame(pressed(3, ...(i === 2 ? [4] : [])), i === 2 ? { x: 130, y: 80 } : undefined);
    assert.deepEqual(facing(frame), [-1, 0]);
  }
  const healthAt = x => frame.entities.find(e => e.kind === 'staticRanger' && e.x === x && e.y === 74).hp;
  assert.deepEqual([frame.player.timer, frame.player.x, healthAt(72), healthAt(105)], [15, 88, 5, 10]);
  assert.ok(frame.sounds.some(s => s.op === 'sfx' && s.args[0] === 0), 'the original melee check ran');
  for (let i = 0; i < 15; i++) frame = game.frame();
  frame = game.frame(pressed(3));
  assert.deepEqual([frame.player.attacking, ...facing(frame)], [false, 1, 0]);
});

test('a keyboard swing still follows new arrow inputs during its wind-up', () => {
  const game = classroom();
  game.frame();
  const first = game.frame(pressed(2, 4));
  assert.deepEqual(facing(first), [-1, 0]);
  assert.deepEqual(facing(game.frame(pressed(3))), [1, 0]);
});

test('camera-relative strides accumulate on the native half-pixel grid at walking and sword speeds', () => {
  const walk = { x: 0.6, y: -0.8 };
  for (const attacking of [false, true]) {
    const game = classroom();
    const start = game.frame(attacking ? pressed(4) : []);
    let frame = start;
    for (let i = 0; i < 5; i++) {
      frame = game.frame(pressed(3), undefined, false, walk);
      assert.ok(position(frame).every(value => Number.isInteger(value * 2)));
      assert.deepEqual(facing(frame), [0, -1], 'face the world direction of travel');
    }
    const distance = attacking ? 2.5 : 5;
    assert.deepEqual(position(frame), [start.player.x + distance * walk.x, start.player.y + distance * walk.y]);
  }
});

test('turning the camera changes the next arrow step while butter keeps the previous world momentum', () => {
  const game = classroom('pl.onButter = true; pl.lastMove = {1,0}');
  const frame = game.frame(pressed(3), undefined, false, { x: 0, y: -1 });
  assert.deepEqual(position(frame), [81, 71], 'slide one pixel east while steering one north');
});

test('stun and death reject aim without replaying it when controls return', () => {
  const aim = { x: 0, y: 80 };
  const stunned = classroom('pl.tiStun=2');
  assert.deepEqual(facing(stunned.frame(pressed(4), aim)), [1, 0]);
  stunned.frame([], aim);
  const recovered = stunned.frame();
  assert.deepEqual([recovered.player.attacking, ...facing(recovered)], [false, 1, 0]);
  const game = classroom('pl:onHit(damage(100))');
  const dead = game.frame(pressed(4), aim);
  assert.ok(dead.player.dead);
  assert.deepEqual([dead.player.attacking, ...facing(dead)], [false, 1, 0]);
  const next = game.nextCheckpoint();
  assert.deepEqual([next.player.attacking, next.player.dead, ...facing(next)], [false, false, 1, 0]);
});

test('clicks which advance a conversation never turn the student or strike after it closes', () => {
  const game = classroom('dialog(2)');
  const behind = { x: 0, y: 80 };
  let frame = game.frame();
  assert.equal(frame.dialog.id, 2);
  for (let i = 0; i < 30 && frame.dialog; i++) {
    frame = game.frame(pressed(4), behind);
    assert.deepEqual([frame.player.attacking, ...facing(frame)], [false, 1, 0]);
    frame = game.frame();
  }
  assert.equal(frame.dialog, null);
  assert.deepEqual([frame.player.attacking, ...facing(frame)], [false, 1, 0]);
});
