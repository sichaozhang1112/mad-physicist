// These hashes come from the original v1.10 web export. They cover world-only frames
// from its native TIC-80 runtime and spawn inventories from its Lua, before AI moves.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const context = vm.createContext({ console, atob, TextDecoder, TextEncoder });
context.window = context;
function load(name) {
  vm.runInContext(fs.readFileSync(path.join(root, name), 'utf8'), context, { filename: name });
}
function sha(data) {
  return createHash('sha256').update(data).digest('hex');
}
load('vendor/fengari.js');
load('src/game/cartridge.js');
load('src/game/runtime.js');
load('src/render/original-view.js');

const cart = context.MadCartridge;
const originalLua = cart.lua;
const native = [
  [
    'eab5fee431d7773b36fb8c365be74e0916ed47f1534c0c66d4c3859657f575f5',
    '024f0a676fe772cc92206dd6ea225fa22e5ecc57b9ebe6cfe4c5e52047192b7b'
  ],
  [
    '2b52273ece688e697056994970bc719d3bf3196307d44a12a729d0548d0ece95',
    'a32624c3b734f3ed524f5641c95f8d9db65515ec344ed4d405371617f4cf8fe4'
  ],
  [
    'e270cca9fb113b6d42552d377fefac6321603a5998d059d72e9e6626eae766d3',
    '0c9dcab925226a9f0e681db6f918af859ffd84d2092153b8cf7275e3f8b883e9'
  ],
  [
    '8a5af69f3439f27297f6e1b23692eceed5958ee543c6be1de1938c47de28af11',
    'b8831894a4ffd09537d76dc7bdf8f5b8e4e6acf500b65ae923ae993e38f78fe8'
  ],
  [
    '1086817413e45e381a699232b35567447f5fc1b135db865169740f934bb16584',
    '95946c6ea0d18ce8dcebea091e8b4dba3de888c0685335a17b948c9c19a46c37'
  ],
  [
    '3844205a324c531a27007a74801d6af9e26b35ea11bcccb1816a9176c4a5c876',
    'cd91b0ffeaac27bba4ec75f19942e06d7befcea381af9a976789e3a8ed1eba2e'
  ],
  [
    'ee5c1ed234144adafc3b3dda661f4656306ac1c74bc3109b875410f978618fec',
    '993945c0ccd37aedd6ecb9e5e547d54756e2b523d0104a6a9135bfd69553681d'
  ],
  [
    '36cce73580acf4a322c5b9183b7ff9177985e2f29033ecee2952a78f1bf3f3f3',
    'a90f3fdfcd73d7c6d686ac94d66b5378990976d5892aba92d19013d39dbe0b2a'
  ],
  [
    '2c7b71afa77bdc7ecb6ae88100bfc123670c6c9e37aaaead53fcbe314e9ca342',
    '3c733e4f5c6636f4f9873de30448bb25bd822123d02941ee1c4602bae69541b8'
  ],
  [
    '93a2f661efb950d7dc869b367f8e5875885cc962c9e79ac83f57c6fcc6fcc9eb',
    '6c09f5a899946160c4f8bc0382dd950153166f133a726fdfa48ff7b4b033f31a'
  ],
  [
    '913c6b920357be3eea463302df93d0c309fc3aa6a110dc13b1d1b4b5d9d78787',
    '33240958e1039c8b582eb2fec4f2d31c10587622ade0eef8fdb136d050dd2081'
  ],
  [
    'd0ab3321fa61e83d5e411e49e46ee28e554930eeb4aaf2100941d8a22d9b5357',
    'a28cd5e2e5cddae65474ded04019a60f6318d120f0211450115c86b17fc7793a'
  ],
  [
    '6b02d05ef5b545281fd3c443c1b6776abbb85e2ab694913d366c90ea9e6ef68a',
    '04f33dfaf906f31dde9e625a61c6c801da32a37f418314c8f84ed88f0084f56e'
  ],
  [
    '7287cadf8f0a405319f2297922d119b81cfbab3bd72b97be149dbc6452d03b20',
    '8f35abb655aef0b12ddc77d093a6b4597138f6ad7572c8ac1b1b314863a70c31'
  ],
  [
    'e097458a332be4235ee4b0bde6692d5a3cdfec45b4dffe318b0da15e0951fdaf',
    '80f6cbeb052c44ce24f2c05bb8d9d827bc82f2c901ba8132d2c6218a48ae631e'
  ],
  [
    '33d4ba3bca796b06e63e1ac2ae6582ae8071a3f5a5b3b84387c8a643db8c2e59',
    'f2544298e3c2e19d7def5893f306386d0ef65d1922fe864878ce66e15f1e6ea5'
  ]
];

test('the bundled source and assets match the original web export', () => {
  assert.equal(cart.version, '1.10');
  assert.equal(sha(cart.lua), '665474e7ef285d2ae22e66e236f4811eb9af067cf8c347b7439e7078ef10fdd1');
  assert.equal(sha(cart.map), 'ff60620b1bb1292a701a45c2d258fb148a64f085f1fb6ceff6e1ebf9ff12a1e8');
  assert.equal(sha(cart.pixels), '35c8080ed7996a1f7b937a5e7615e666252dbd722850a5d17d603385f7208d97');
  const palette = Buffer.from(cart.palette.map(hex => hex.slice(1)).join(''), 'hex');
  assert.equal(sha(palette), '7aa00441326b727b0dad355bdcf49d18f52ab6831d991b829f55973b46a35629');
  assert.equal(sha(cart.waves), '3772056bdd030f37a07bad8771de618e852cd2f008a929aabbf4565b144fa4ba');
  assert.equal(sha(cart.sfx), 'c615de8c533031050db68a94342f0da56dbd6cd6491835a3bf5da1d604cb09fd');
  assert.equal(sha(cart.patterns), 'cf1b7126dd8aa19475e3271f9f938444e658779707fe406d6004d7d0c63b7da2');
  assert.equal(sha(cart.tracks), '53b899327850c23dca7f221f16c180d72544aa9367f764b1bb3562e6d0805ded');
});

test('the opening has the web map’s winged guide, north key and slime across the gate', () => {
  const frame = context.createGameRuntime({ startInClassroom: true }).frame();
  assert.equal(frame.level, 1);
  assert.deepEqual([frame.player.x, frame.player.y], [80, 72]);
  assert.ok(frame.entities.some(e => e.kind === 'talker' && e.code === 1 && e.x === 104 && e.y === 72));
  assert.ok(frame.entities.some(e => e.kind === 'slime' && e.x === 152 && e.y === 80));
  assert.ok(frame.entities.some(e => e.kind === 'keyItem' && e.x === 96 && e.y === 40));
  assert.ok(frame.entities.some(e => e.kind === 'talker' && e.code === 0 && e.x === 200 && e.y === 72));
  assert.equal(frame.artifacts[0].owned, false);
});

function roomSnapshot(room, fixture) {
  cart.lua =
    originalLua + '\ngs=2; local simulate=TIC; function TIC() loadLevel(' + room + '); ' + fixture + ' end';
  try {
    return context.createGameRuntime().frame();
  } finally {
    cart.lua = originalLua;
  }
}

test('the native password dialog shows four digits and restores the coded room', () => {
  cart.lua = originalLua + `
    gs = 2
    local simulate = TIC
    function TIC()
      if t == 0 then loadLevel(1); CodeDialog() end
      simulate()
    end`;
  let game;
  try {
    game = context.createGameRuntime();
  } finally {
    cart.lua = originalLua;
  }
  let frame = game.frame();
  assert.equal(frame.dialog.code, '0000');
  function tap(button) {
    const buttons = [];
    buttons[button] = true;
    game.frame(buttons);
    frame = game.frame();
  }
  for (const [index, digit] of [2, 2, 7, 4].entries()) {
    for (let up = 0; up < digit; up++) tap(0);
    if (index < 3) tap(3);
  }
  assert.equal(frame.dialog.cursor, 4);
  assert.equal(frame.dialog.code, '2274');
  tap(4);
  assert.equal(frame.level, 2);
  assert.equal(frame.artifacts[0].owned, true);
});

for (const [index, [spawnHash, pixelHash]] of native.entries()) {
  const room = index + 1;
  test('room ' + room + ' preserves native placements and world pixels', () => {
    const startup = roomSnapshot(room, '');
    const inventory = startup.entities
      .map((e) => [e.kind, e.code ?? -1, e.x, e.y, e.w, e.h].join(','))
      .sort();
    assert.equal(sha(inventory.join('\n')), spawnHash);
    assert.equal(sha(startup.map.tiles), 'ff60620b1bb1292a701a45c2d258fb148a64f085f1fb6ceff6e1ebf9ff12a1e8');

    // The two interior viewpoints exercise animated hazards and the final arena.
    const pose = room === 6 ? 'pl.x=152; pl.y=80;' : room === 7 ? 'pl.x=112; pl.y=384; Trinity:init();' : '';
    const frame = roomSnapshot(room, pose + ' t=6; simulate()');
    let rgba;
    const ctx = {
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (image) => {
        rgba = image.data;
      }
    };
    context.createOriginalView({ getContext: () => ctx }).draw(frame);
    assert.equal(sha(rgba), pixelHash);
  });
}
