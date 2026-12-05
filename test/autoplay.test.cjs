const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('autoplay earns all three relics, clears the trials and defeats Trinity using normal cartridge input', () => {
  const root = path.join(__dirname, '..');
  const browser = {};
  const entry = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const scripts = Array.from(entry.matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"><\/script>/g), (m) => m[1]);
  for (const file of scripts.filter(
    (f) =>
      ['vendor/fengari.js', 'src/game/cartridge.js', 'src/game/runtime.js', 'src/game/navigation.js'].includes(f) ||
      f.startsWith('src/autoplay/')
  )) {
    // Load the browser builds in one realm for the thousands of native simulation ticks.
    const load = vm.compileFunction(
      fs.readFileSync(path.join(root, file), 'utf8'),
      ['window', 'module', 'exports'],
      { filename: file }
    );
    load(browser);
  }
  const game = browser.createGameRuntime();
  const pilot = browser.createAutoPlayer();
  let frame = game.frame();
  assert.equal(frame.nativeScreen, 'title');
  const rooms = new Set(),
    introPages = new Set();
  let acquiredAll = false,
    closedPortals = 0,
    foughtBoss = false;
  // Run normal ticks without waiting for display refresh. The budget catches a pilot stuck in a room.
  while (frame.dialog?.id !== 8 && frame.scene !== 'credits' && frame.tick < 72000) {
    if (frame.level > 0) rooms.add(frame.level);
    if (frame.dialog?.id === 1) introPages.add(frame.dialog.page);
    if (frame.artifacts.every((a) => a.owned)) acquiredAll = true;
    if (frame.level === 7)
      closedPortals = Math.max(
        closedPortals,
        frame.entities.filter((e) => e.kind === 'portal' && e.closed).length
      );
    if (frame.boss && frame.boss.hp < frame.boss.maxHp) foughtBoss = true;
    const { buttons, aim } = pilot.step(frame);
    frame = game.frame(buttons, aim);
  }
  assert.equal(
    frame.dialog?.id,
    8,
    `Stopped at tick ${frame.tick}, room ${frame.level}, position (${frame.player.x},${frame.player.y}), dialogue ${frame.dialog?.id}`
  );
  assert.deepEqual([...introPages], [1, 2, 3]);
  assert.deepEqual(
    [...rooms].sort((a, b) => a - b),
    Array.from({ length: 16 }, (_, i) => i + 1)
  );
  assert.ok(acquiredAll);
  assert.equal(closedPortals, 3);
  assert.ok(foughtBoss);
  // Even a still-running pilot must leave the final line for the player to acknowledge.
  const readingTime = frame.dialog.duration + 180;
  for (let i = 0; i < readingTime; i++) {
    const { buttons, aim } = pilot.step(frame);
    frame = game.frame(buttons, aim);
    assert.equal(frame.dialog?.id, 8, 'Only a player can leave the victory screen');
  }
  assert.equal(frame.dialog.visible.join(' '), 'The student goes back to school.');
  assert.equal(game.frame([false, false, false, false, true]).scene, 'credits');
});
