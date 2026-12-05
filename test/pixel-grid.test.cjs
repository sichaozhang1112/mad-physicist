const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src/render/pixel-look.js'), 'utf8'), context);
const grid = context.window.gamePixelGrid;

test('halving both art axes keeps the same viewport and gives the HUD an integer pixel pitch', () => {
  for (const [viewport, before, expectedPitch] of [
    [[1280, 800], [640, 400], 4],
    [[1366, 768], [683, 384], 4],
    [[390, 844], [390, 844], 2],
    [[320, 640], [320, 640], 2],
    [[1920, 1080], [640, 360], 6]
  ]) {
    const { width, height, step } = grid(...viewport);
    assert.deepEqual(
      [width, height],
      before.map((axis) => Math.round(axis / 2)),
      'reduce pixel count, not field of view'
    );
    assert.equal(step, expectedPitch, 'text, icons and the world must share an integer art-pixel pitch');
  }
});
