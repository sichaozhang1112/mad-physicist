// World-scale captures from the original v1.10 TIC-80 export, including the
// system font (both widths), palette, cursor and native typewriter timing.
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

function gameWith(fixture = '') {
  const cart = context.MadCartridge, source = cart.lua;
  cart.lua += '\n' + fixture;
  try {
    return context.createGameRuntime();
  } finally {
    cart.lua = source;
  }
}

function intro(page, time) {
  return `gs=2; FullScreenDialog(1); local d=uiManager[2]; d.cur=${page}; d.maxT=15;
    for _,line in ipairs(d.txtsList[d.cur]) do d.maxT=d.maxT+#line end; d.ti=${time}`;
}

function frameHash(frame) {
  let image;
  const ctx = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: result => { image = result.data; }
  };
  context.createOriginalView({ getContext: () => ctx }).draw(frame);
  return createHash('sha256').update(image).digest('hex');
}

test('the running title matches an untouched web-export capture', () => {
  const game = context.createGameRuntime();
  let frame;
  for (let i = 0; i < 458; i++) frame = game.frame();
  assert.equal(frameHash(frame), 'd6bb817164380183f890bb7eef3257bf797a091b3870af099fb8dc446be38264');
});

for (const [name, fixture, expected] of [
  ['start highlighted', 'gs=0; cs=2', '87ded86454daf0918fd40834ef482edf5b58604e0dd8b165a0cb4d91977bc077'],
  ['credits highlighted', 'gs=0; cs=1', '361f28521ddaa321c15d5cffc5f99b7ade1ee0d00d84b0fc5d0415a024785d52'],
  ['credits', 'gs=1', '58a5917b0086180c512c527b8f1138f99eec5d95b4393f5b1ae82997c844fdb1'],
  ['production card', intro(1, 'd.maxT'), '2990df6b82b7c98f60b1a98603aec77fd338f4315b9b37f76436d0717c4f7eea'],
  ['typing the letter', intro(2, 32), 'aad2a69b7a8d0321953c3b07dace49ba93e746a4af8f7a6014b08b7a9f6d727c'],
  ['complete letter', intro(2, 'd.maxT'), '1bc9ca936f7a88c286477add7a7061c538b4c7090959af9c2fba14291a5b756b'],
  ['final intro page', intro(3, 'd.maxT'), '9d01c3bec4dea933c28958ae317037cd65e1fc178669f80e1e92cc60fece41b9']
]) {
  test('native screen matches TIC-80 pixels: ' + name, () => {
    const frame = gameWith('t=29; time=function()return 800 end; ' + fixture).frame();
    assert.equal(frameHash(frame), expected);
  });
}

test('the native title offers credits, returns to start and plays all three intro pages', () => {
  const game = gameWith();
  let frame = game.frame();
  function tap(...buttons) {
    const input = [];
    for (const i of buttons) input[i] = true;
    game.frame(input);
    frame = game.frame();
  }
  assert.equal(frame.nativeScreen, 'title');
  assert.equal(frame.menuSelection, 'start');
  assert.equal(game.nextCheckpoint(), null);
  tap(1);
  assert.equal(frame.menuSelection, 'credits');
  tap(4);
  assert.equal(frame.nativeScreen, 'credits');
  tap(4);
  assert.equal(frame.nativeScreen, 'title');
  tap(0, 4);
  assert.equal(game.nextCheckpoint(), null, 'room skipping is unavailable during the opening');
  for (let page = 1; page <= 3; page++) {
    assert.equal(frame.nativeScreen, 'dialog');
    assert.equal(frame.dialog.id, 1);
    assert.equal(frame.dialog.page, page);
    tap(4);
    assert.deepEqual(frame.dialog.visible, frame.dialog.lines);
    tap(4);
  }
  assert.equal(frame.nativeScreen, null);
  assert.deepEqual([frame.level, frame.player.x, frame.player.y], [1, 80, 72]);
});

test('one manual turn advances each still-typing opening page without consuming the next', () => {
  const game = gameWith(intro(1, 0));
  let frame = game.frame();
  for (let page = 1; page <= 3; page++) {
    assert.equal(frame.dialog.page, page);
    assert.ok(frame.dialog.elapsed < frame.dialog.duration);
    const previousTick = frame.tick;
    frame = game.frame([], undefined, true);
    assert.equal(frame.tick, previousTick + 1);
    if (page < 3) {
      assert.equal(frame.dialog.page, page + 1);
      // Also cover two fresh key presses on consecutive game ticks.
      if (page === 1) frame = game.frame();
    }
  }
  assert.equal(frame.dialog, null);
  assert.deepEqual([frame.level, frame.player.x, frame.player.y], [1, 80, 72]);
});

test('Azathoth finishes its approach and returns control at the current checkpoint without input', () => {
  const game = gameWith(`
    gs=2; t=900; local simulate=TIC
    function TIC()
      if t==900 then loadLevel(7); Trinity:init(); pl.maxHp=200; pl:hpUp(300) end
      simulate()
    end`);
  let frame = game.frame();
  assert.equal(frame.dialog.id, 7);
  assert.equal(frame.dialog.elapsed, 1, 'the dream clock starts on entry even late in a run');
  for (let i = 1; i < 240; i++) frame = game.frame();
  assert.equal(frame.dialog.elapsed, 240);
  assert.deepEqual(frame.dialog.visible, frame.dialog.lines, 'the complete dream caption must be readable before respawn');
  assert.ok(frame.draws.some((d) => d.op === 'spr' && [492, 494].includes(d.args[0]) && d.args[4] === 60),
    'the automatic transition must allow the full close-up');
  const returned = game.frame();
  assert.equal(returned.scene, 'play');
  assert.equal(returned.nativeScreen, null);
  assert.equal(returned.dialog, null);
  assert.equal(returned.level, 7);
  assert.equal(returned.player.dead, false);
  assert.equal(returned.player.hp, 50);
  assert.equal(returned.player.attacking, false, 'returning must not fire a sword input');
  assert.ok(game.frame([false, false, false, true]).player.x > returned.player.x);
});

test('a manual skip at the dream timeout is consumed before the student regains control', () => {
  const game = gameWith(`
    gs=2; local simulate=TIC
    function TIC()
      if t==0 then
        loadLevel(7); Trinity:init(); pl.maxHp=200; pl:hpUp(300)
        uiManager[#uiManager].ti=239
      end
      simulate()
    end`);
  assert.equal(game.frame().dialog.elapsed, 240);
  const confirm = [false, false, false, false, true];
  assert.equal(game.frame(confirm).dialog, null);
  assert.equal(game.frame(confirm).player.attacking, false);
});

test('the ending waits for a fresh press before credits, then the title can start another game', () => {
  const game = gameWith(`
    gs=2; local simulate=TIC
    function TIC() if t==0 then loadLevel(7); Trinity:init(); Trinity:death() end; simulate() end`);
  const heldAttack = [false, false, false, false, true];
  let frame = game.frame(heldAttack);
  assert.equal(frame.nativeScreen, 'dialog');
  assert.equal(frame.dialog.id, 8);
  function confirm() {
    game.frame(heldAttack);
    frame = game.frame();
  }
  for (let i = 0; i < 300; i++) frame = game.frame(heldAttack);
  assert.equal(frame.dialog?.id, 8, 'Holding the attack that ended the fight cannot dismiss the epilogue');
  assert.equal(frame.dialog.visible.join(' '), 'The student goes back to school.');
  frame = game.frame([], undefined, true);
  assert.equal(frame.dialog?.id, 8, 'An opening page request cannot dismiss the ending');
  confirm();
  assert.equal(frame.nativeScreen, 'credits');
  confirm();
  assert.equal(frame.nativeScreen, 'title');
  confirm();
  assert.equal(frame.dialog.id, 1);
  assert.equal(frame.dialog.page, 1);
});

test('closing fullscreen dialogs stays blank instead of flashing the 2D world and HUD', () => {
  const blank = frameHash({ nativeScreen: 'dialog', draws: [{ op: 'cls', args: [0], layer: 'hud', owner: null }] });
  const pressZ = [false, false, false, false, true];

  const introGame = gameWith(intro(3, 'd.maxT'));
  introGame.frame();
  const introClose = introGame.frame(pressZ);
  assert.equal(introClose.nativeScreen, 'dialog');
  assert.equal(frameHash(introClose), blank, 'opening close must not reveal 2D classroom or HUD');
  assert.equal(introGame.frame().nativeScreen, null);

  const defeatGame = gameWith(`
    gs=2; local simulate=TIC
    function TIC() if t==0 then loadLevel(7); Trinity:init(); pl.maxHp=200; pl:hpUp(300) end; simulate() end`);
  defeatGame.frame();
  defeatGame.frame(pressZ);
  defeatGame.frame();
  const defeatClose = defeatGame.frame(pressZ);
  assert.equal(defeatClose.nativeScreen, 'dialog');
  assert.equal(frameHash(defeatClose), blank, 'boss defeat close must not reveal 2D hub or HUD');
  assert.equal(defeatGame.frame().nativeScreen, null);

  const victoryGame = gameWith(`
    gs=2; local simulate=TIC
    function TIC() if t==0 then loadLevel(7); Trinity:init(); Trinity:death() end; simulate() end`);
  victoryGame.frame();
  victoryGame.frame(pressZ);
  victoryGame.frame();
  const victoryClose = victoryGame.frame(pressZ);
  assert.equal(victoryClose.nativeScreen, 'dialog');
  assert.equal(frameHash(victoryClose), blank, 'ending close must not reveal 2D hub before credits');
  assert.equal(victoryGame.frame().nativeScreen, 'credits');
});
