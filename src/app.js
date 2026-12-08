(() => {
  const $ = (id) => document.getElementById(id);
  const canvas = $('world');
  const flatCanvas = $('original');
  const modal = $('modal');
  const audio = window.createGameAudio();
  const original = window.createOriginalView(flatCanvas, window.checkpointPad, true);
  const navigation = window.createMouseNavigation();
  let autoPlayer = null;
  let storyConfirmed = false;
  let creditsConfirmed = false;
  let creditsExitKey = null;
  let pendingStrike = null;
  const keys = { ArrowUp: 0, ArrowDown: 1, ArrowLeft: 2, ArrowRight: 3, KeyZ: 4, KeyX: 5, KeyA: 6, KeyS: 7 };
  // Preserve quick taps and releases between two 60 Hz cartridge frames.
  const inputs = Array.from({ length: 8 }, () => ({ sources: new Set(), edges: [], down: false }));
  function setInput(index, source, down) {
    if (autoPlayer) return;
    const input = inputs[index];
    const wasDown = input.sources.size > 0;
    if (down) input.sources.add(source);
    else input.sources.delete(source);
    if (wasDown !== input.sources.size > 0) input.edges.push(!wasDown);
  }
  let titleChoice = null;
  let titleBounds;
  function frameInput() {
    const result = inputs.map((input) => {
      if (input.edges.length) input.down = input.edges.shift();
      return input.down;
    });
    if (titleChoice !== null && result[4] && frame.scene === 'menu') {
      result[0] = titleChoice === 'start';
      result[1] = titleChoice === 'credits';
      titleChoice = null;
    }
    return result;
  }
  const speakers = [
    'Truth lost',
    'S.H.I.F.T.',
    'Newton',
    'Guide',
    'Galileo',
    'Kelvin',
    'Trinity',
    'Truth',
    'Epilogue',
    'Guide',
    'Mysterious code',
    'Level code',
    'Portal clear code'
  ];
  const gravity = "Newton's classroom",
    time = "Galileo's classroom",
    heat = "Kelvin's classroom";
  const hub = 'Trial hall';
  const entrance = (n) => 'Trial ' + n + ' / Entry';
  const passage = (n) => 'Trial ' + n + ' / Passage';
  const depths = (n) => 'Trial ' + n + ' / Depths';
  const locations = [
    '',
    gravity,
    'Gravity trial I',
    'Gravity trial II',
    time,
    'Time trial',
    heat,
    hub,
    entrance('I'),
    passage('I'),
    depths('I'),
    entrance('II'),
    passage('II'),
    depths('II'),
    entrance('III'),
    passage('III'),
    depths('III')
  ];
  const modes = [
    ['Pull', 'Push'],
    ['Haste', 'Slow'],
    ['Heat', 'Cold']
  ];
  const relics = [
    { key: 'A', button: 6, sprite: 384, name: 'Gravity' },
    { key: 'S', button: 7, sprite: 392, name: 'Time' },
    { key: 'X', button: 5, sprite: 388, name: 'Heat' }
  ];
  // The cartridge names TIC-80 controller buttons. The browser binds them to these keys.
  const keyboard = { A: 'Z', B: 'X', X: 'A', Y: 'S' };
  function keyboardLine(line) {
    return line.replace(/'([ABXY])'/g, (_, button) => "'" + keyboard[button] + "'");
  }
  const portraits = {
    0: [268, 14],
    1: [256, 6],
    2: [448, 1],
    3: [396, 1],
    4: [416, 1],
    5: [486, 1],
    6: [448, 1],
    7: [492, 1],
    8: [256, 6],
    9: [396, 1]
  };
  let runtime,
    frame,
    renderer,
    panel = '',
    muted = false,
    flat = false,
    fatal = false;
  let accumulator = 0,
    lastTime = 0,
    creditsOpenedAt = 0,
    locationUntil = 0,
    hintUntil = 0;
  let priorLevel = -1,
    priorDialog = '',
    priorLoadout = '',
    needsDraw = true;
  let gesture = null;
  function tap(index, source) {
    setInput(index, source, true);
    setInput(index, source, false);
  }
  function releaseGesture() {
    const previous = gesture;
    gesture = null;
    canvas.classList.remove('orbiting');
    if (previous?.surface.hasPointerCapture(previous.id)) previous.surface.releasePointerCapture(previous.id);
  }
  const creditsLabel = 'Credits. ' + window.voxelCredits.map(([role, names]) => role + ': ' + names.join(', ')).join('. ') + '. Press any key or click to return.';
  function paintMeter(canvas, value, max, fill, light) {
    const context = canvas.getContext('2d');
    const width = canvas.width,
      height = canvas.height;
    const pixels = Math.round((width - 2) * Math.max(0, Math.min(1, value / max)));
    context.fillStyle = '#100c1c';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#394652';
    context.fillRect(1, 1, width - 2, height - 2);
    context.fillStyle = fill;
    context.fillRect(1, 1, pixels, height - 2);
    context.fillStyle = light;
    context.fillRect(1, 1, pixels, 1);
    context.fillStyle = '#100c1c';
    for (let x = 11; x < width - 1; x += 10) context.fillRect(x, height - 2, 1, 1);
    canvas.setAttribute('aria-valuenow', value);
    canvas.setAttribute('aria-valuemax', max);
  }
  function setText(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }
  function resetInput() {
    navigation.cancel();
    pendingStrike = null;
    storyConfirmed = false;
    creditsConfirmed = false;
    releaseGesture();
    titleChoice = null;
    for (const input of inputs) {
      input.sources.clear();
      input.edges.length = 0;
      input.down = false;
    }
    accumulator = 0;
    document.querySelectorAll('.held').forEach((el) => el.classList.remove('held'));
  }
  function unlockOnGesture() {
    audio.unlock();
    window.removeEventListener('pointerdown', unlockOnGesture, true);
    window.removeEventListener('keydown', unlockOnGesture, true);
  }
  window.addEventListener('pointerdown', unlockOnGesture, true);
  window.addEventListener('keydown', unlockOnGesture, true);

  function beginGame() {
    autoPlayer = null;
    resetInput();
    runtime = window.createGameRuntime();
    frame = runtime.frame([]);
    playSounds(frame);
    priorLevel = -1;
    priorDialog = '';
    priorLoadout = '';
    hintUntil = 0;
    flat = false;
    needsDraw = true;
    closePanel();
    updateHud(performance.now());
    drawFrame();
  }
  function playSounds(snapshot) {
    for (const event of snapshot.sounds) audio[event.op](...event.args);
  }
  function presentationScreen() {
    if (panel === 'credits') return 'credits';
    const native = frame?.nativeScreen;
    if (native === 'title' || native === 'credits') return native;
    if (native === 'dialog') {
      if (frame.dialog?.id === 1) return 'intro';
      if (frame.dialog?.id === 7) return 'defeat';
      if (frame.dialog?.id === 8) return 'victory';
    }
    return null;
  }
  function activeCanvas() {
    return !presentationScreen() && (frame?.nativeScreen || flat) ? flatCanvas : canvas;
  }
  function drawFrame() {
    const screen = presentationScreen();
    if (screen) {
      const display = panel === 'credits'
        ? { tick: frame.tick + Math.floor((performance.now() - creditsOpenedAt) * 0.06) }
        : frame;
      const prompt = $('storyContinue').hidden ? null : $('storyContinue').getBoundingClientRect();
      const bounds = renderer.drawPresentation(screen, display, prompt);
      if (bounds && bounds !== titleBounds) {
        titleBounds = bounds;
        Array.from($('titleChoices').children).forEach((button, index) => {
          const [x, y, w, h] = bounds[index];
          Object.assign(button.style, {
            left: (100 * x / 240) + '%', top: (100 * y / 136) + '%',
            width: (100 * w / 240) + '%', height: (100 * h / 136) + '%'
          });
        });
      }
    } else if (frame.nativeScreen || flat) original.draw(frame);
    else if (frame.level) renderer.draw(frame);
    needsDraw = false;
  }
  function updateHud(now) {
    const native = panel === 'credits' ? 'credits' : frame.nativeScreen;
    const inRoom = !native && frame.scene === 'play' && frame.level > 0;
    const active = activeCanvas();
    canvas.hidden = active !== canvas;
    flatCanvas.hidden = active !== flatCanvas;
    $('titleChoices').hidden = native !== 'title' || frame.scene !== 'menu' || !!panel;
    if (!$('titleChoices').hidden) {
      for (const button of $('titleChoices').children) {
        if (button.dataset.titleChoice === frame.menuSelection) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      }
    }
    $('creditsReturn').hidden = native !== 'credits';
    const story = frame.dialog;
    const canContinue = story?.id === 1 || (story?.id === 8 && story.elapsed >= story.duration);
    $('storyContinue').hidden = native !== 'dialog' || !!panel || !canContinue;
    $('statusBar').hidden = !inRoom;
    $('autoStatus').hidden = !autoPlayer || !!panel || story?.id === 1;
    $('touch').hidden = !inRoom || !!panel;
    if (native) {
      const label =
        native === 'title'
          ? 'Mad Physicist title screen. Use the arrow keys to select, then press Space or Enter.'
          : native === 'credits'
            ? creditsLabel
            : frame.dialog?.lines.join(' ') || 'Opening story. Click to continue.';
      active.setAttribute('aria-label', label);
    } else {
      active.setAttribute('aria-label', flat ? 'Original top-down game view' : '3D game view');
    }
    if (!inRoom) {
      for (const id of ['loadout', 'boss', 'hint', 'dialog']) $(id).hidden = true;
      priorDialog = '';
      return;
    }
    const player = frame.player;
    const hp = Math.max(0, Math.ceil(player.hp));
    setText($('healthNum'), hp + ' / ' + player.maxHp);
    const meter = $('healthMeter');
    if (
      Number(meter.getAttribute('aria-valuenow')) !== hp ||
      Number(meter.getAttribute('aria-valuemax')) !== player.maxHp
    ) {
      paintMeter(meter, hp, player.maxHp, '#8dc244', '#b5da70');
    }
    $('inventory').hidden = !player.keys;
    setText($('keys'), String(player.keys));
    if (priorLevel !== frame.level) {
      if (priorLevel === -1) hintUntil = now + 6500;
      releaseGesture();
      navigation.cancel();
      pendingStrike = null;
      priorLevel = frame.level;
      locationUntil = now + 2100;
      setText($('location'), locations[frame.level]);
    }
    $('location').classList.toggle('show', now < locationUntil && !frame.dialog && !frame.boss && !panel);
    $('hint').hidden = !!autoPlayer || now >= hintUntil || !!frame.dialog || !!panel;
    const stamp = frame.artifacts.map((a) => [a.owned, a.mode, a.active, a.cooldown > 0].join()).join('|');
    if (priorLoadout !== stamp) {
      priorLoadout = stamp;
      frame.artifacts.forEach((a, i) => {
        const relic = relics[i];
        const slot = $('loadout').children[i];
        const touch = $('touch').querySelector('[data-btn="' + relic.button + '"]');
        slot.hidden = touch.hidden = !a.owned;
        if (!a.owned) return;
        const label = relic.name + ': ' + modes[i][a.mode];
        for (const el of [slot, touch]) el.setAttribute('aria-label', label);
        slot.classList.toggle('active', a.active);
        slot.classList.toggle('cooldown', !a.active && a.cooldown > 0);
        window.drawCartIcon(slot.querySelector('canvas'), relic.sprite + 2 * a.mode);
        setText(slot.querySelector('.slot-caption'), label);
      });
    }
    $('loadout').hidden = !!frame.dialog;
    $('boss').hidden = !frame.boss || !!frame.dialog;
    if (frame.boss) {
      const bossMeter = $('bossMeter');
      if (
        Number(bossMeter.getAttribute('aria-valuenow')) !== frame.boss.hp ||
        Number(bossMeter.getAttribute('aria-valuemax')) !== frame.boss.maxHp
      ) {
        paintMeter(bossMeter, frame.boss.hp, frame.boss.maxHp, '#c85f49', '#e9a266');
      }
    }
    const d = frame.dialog;
    $('dialog').hidden = !d;
    $('dialog').toggleAttribute('data-code', Boolean(d?.code));
    if (!d) {
      priorDialog = '';
      return;
    }
    const stampDialog = d.id + '/' + d.page;
    const name = speakers[d.id] || 'S.H.I.F.T.';
    if (priorDialog !== stampDialog) {
      releaseGesture();
      navigation.cancel();
      pendingStrike = null;
      priorDialog = stampDialog;
      const [id, key] = portraits[d.id] || [256, 6];
      window.drawCartIcon($('speakerPortrait'), id, 2, 2, key);
      setText($('speaker'), name);
    }
    if (d.code) {
      const digits = [...d.code]
        .map((digit, i) => (i === d.cursor - 1 ? '[' + digit + ']' : digit))
        .join(' ');
      const prompt = 'Up/down: edit. Left/right: select. Z: enter. ' + digits;
      setText($('dialogLine'), prompt);
      $('advance').hidden = false;
      $('dialog').setAttribute('aria-label', name + '. ' + prompt);
      return;
    }
    // Preserve the original script, pagination and character-by-character timing.
    // The speaker's name is already displayed above the text.
    const start = d.lines.length > 1 && d.lines[0].trim().endsWith(':') ? 1 : 0;
    const lines = d.lines.slice(start).map(keyboardLine);
    const visible = lines.map((line, i) => line.slice(0, d.visible[i + start].length).trim()).filter(Boolean);
    setText($('dialogLine'), visible.join(' '));
    $('advance').hidden = d.elapsed < d.duration;
    $('dialog').setAttribute(
      'aria-label',
      name + '. ' + lines.map((line) => line.trim()).join(' ') + ' Press Z to continue.'
    );
  }
  function switchView() {
    if (!renderer || frame.nativeScreen || !frame.level) return;
    releaseGesture();
    flat = !flat;
    canvas.hidden = flat;
    flatCanvas.hidden = !flat;
    drawFrame();
  }
  function menuButton(action, label, hint = '', primary = false) {
    return (
      '<button type="button" data-action="' +
      action +
      '"' +
      (primary ? ' class="primary"' : '') +
      '><span>' +
      label +
      '</span><small>' +
      hint +
      '</small></button>'
    );
  }
  function list(rows) {
    return '<dl>' + rows.map(([key, val]) => '<dt>' + key + '</dt><dd>' + val + '</dd>').join('') + '</dl>';
  }
  function buildPanel(name, focusAction) {
    const wasCredits = panel === 'credits';
    panel = name;
    resetInput();
    audio.setPaused(true);
    if (wasCredits || name === 'credits') updateHud(performance.now());
    $('touch').hidden = true;
    $('pause').hidden = true;
    $('hint').hidden = true;
    $('autoStatus').hidden = true;
    $('location').classList.remove('show');
    modal.hidden = name === 'credits';
    if (name === 'credits') {
      creditsOpenedAt = performance.now();
      $('creditsReturn').focus({ preventScroll: true });
      needsDraw = true;
      return;
    }
    const back = '<button class="back" type="button" data-action="pause">Back</button>';
    let title, body;
    switch (name) {
      case 'controls':
        title = 'Controls';
        body = list([
          ['Arrow keys', 'Move with view'],
          ['Z', 'Interact / attack'],
          ['Right-click', 'Walk to a point'],
          ['Left-click', 'Turn and attack'],
          ['Left-drag', 'Orbit camera'],
          ['A / S / X', 'Gravity / Time / Heat'],
          ['Tap / hold', 'Cast / change mode'],
          ['V', 'Switch view'],
          ['Esc', 'Pause / resume']
        ]) + back;
        break;
      case 'restart':
        title = 'Restart game?';
        body =
          '<p>Return to the title screen and start a new game?</p><div class="menu-list">' +
          menuButton('resume', 'Keep playing', '', true) +
          menuButton('new', 'Start again') +
          '</div>';
        break;
      default:
        title = 'Paused';
        body =
          '<div class="menu-list">' +
          menuButton('resume', 'Resume', 'Esc', true) +
          menuButton('controls', 'Controls') +
          menuButton('sound', muted ? 'Unmute sound' : 'Mute sound') +
          menuButton('credits', 'Credits') +
          menuButton('restart', 'Restart game') +
          '</div>';
    }
    setText($('panelTitle'), title);
    $('panelBody').classList.toggle('controls', name === 'controls');
    $('panelBody').innerHTML = body;
    const first =
      modal.querySelector('[data-action="' + (focusAction || 'resume') + '"]') ||
      modal.querySelector('[data-action]');
    if (first) first.focus({ preventScroll: true });
    needsDraw = true;
  }
  function closePanel() {
    panel = '';
    modal.hidden = true;
    $('touch').hidden = false;
    $('pause').hidden = false;
    resetInput();
    audio.setPaused(document.hidden);
    activeCanvas().focus({ preventScroll: true });
    needsDraw = true;
  }
  function panelBack() {
    if (panel === 'pause') closePanel();
    else buildPanel('pause', panel);
  }
  function canSkip() {
    return (
      frame?.scene === 'play' &&
      frame.level > 0 &&
      !frame.boss &&
      (!frame.nativeScreen || frame.dialog?.id === 7) &&
      frame.dialog?.id !== 8
    );
  }
  function nextCheckpoint() {
    if (!canSkip()) return;
    const next = runtime.nextCheckpoint();
    if (!next) return;
    autoPlayer = null;
    resetInput();
    frame = next;
    if (panel) closePanel();
    playSounds(next);
    hintUntil = 0;
    updateHud(performance.now());
    drawFrame();
  }
  function resizeInterface() {
    const { width, height } = $('game').getBoundingClientRect();
    const grid = window.gamePixelGrid(width, height);
    document.documentElement.style.setProperty('--unit', grid.step + 'px');
    $('game').classList.toggle('narrow-grid', grid.width < 280);
    needsDraw = true;
  }
  resizeInterface();
  window.addEventListener('resize', resizeInterface);
  $('pause').addEventListener('click', () => buildPanel('pause'));
  $('closePanel').addEventListener('click', panelBack);
  function leaveCredits() {
    if (panel === 'credits') panelBack();
    else if (!panel && frame.nativeScreen === 'credits' && frame.scene === 'credits') creditsConfirmed = true;
  }
  $('creditsReturn').addEventListener('click', leaveCredits);
  modal.addEventListener('click', (e) => {
    const act = e.target.closest('[data-action]')?.dataset.action;
    if (act === 'resume') closePanel();
    else if (act === 'pause') panelBack();
    else if (act === 'new') beginGame();
    else if (act === 'sound') {
      muted = !muted;
      audio.setMuted(muted);
      buildPanel('pause', 'sound');
    } else if (act) buildPanel(act);
  });
  for (const button of $('titleChoices').querySelectorAll('button')) {
    const option = button.dataset.titleChoice;
    button.addEventListener('focus', () => {
      if (frame.scene === 'menu') tap(option === 'start' ? 0 : 1, 'menu-focus');
    });
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse' && frame.scene === 'menu')
        tap(option === 'start' ? 0 : 1, 'menu-hover');
    });
    button.addEventListener('click', () => {
      if (frame.scene !== 'menu' || panel) return;
      titleChoice = option;
      tap(4, 'title-choice');
    });
  }

  function deckPoint(g) {
    if (!flat) return renderer.groundPoint(g.x, g.y, frame);
    const rect = flatCanvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 240, rect.height / 136);
    const x = (g.x - rect.left - (rect.width - 240 * scale) / 2) / scale;
    const y = (g.y - rect.top - (rect.height - 136 * scale) / 2) / scale;
    return x >= 0 && x < 240 && y >= 0 && y < 136 ? { x: x + frame.camera.x, y: y + frame.camera.y } : null;
  }
  function canAct() {
    return (
      frame &&
      !panel &&
      !autoPlayer &&
      frame.scene === 'play' &&
      frame.level > 0 &&
      !frame.nativeScreen &&
      !frame.dialog &&
      !frame.player.dead
    );
  }
  function clickSword(point) {
    if (frame.dialog?.id === 1 || frame.dialog?.id === 7) {
      confirmStory();
      return;
    }
    navigation.cancel();
    if (!canAct()) {
      tap(4, 'canvas-click');
      return;
    }
    if (!point || frame.player.stun > 0 || frame.player.attacking) return;
    const p = frame.player;
    const dx = point.x - (p.x + p.w / 2),
      dy = point.y - (p.y + p.h / 2);
    const horizontal = Math.abs(dx) >= Math.abs(dy);
    const turn =
      (dx || dy) && (p.dx !== (horizontal ? Math.sign(dx) : 0) || p.dy !== (horizontal ? 0 : Math.sign(dy)));
    pendingStrike = { point, turn: Boolean(turn || inputs[4].down) };
    hintUntil = 0;
  }
  function advanceFrame(buttons, aim, turnIntroPage = false, walk) {
    const previousDialog = frame.dialog?.id;
    const wasCredits = frame.scene === 'credits';
    frame = runtime.frame(buttons, aim, turnIntroPage, walk);
    playSounds(frame);
    const dialog = frame.dialog?.id;
    if (wasCredits !== (frame.scene === 'credits') ||
        (dialog !== previousDialog && (previousDialog === 7 || dialog === 1 || dialog === 7 || dialog === 8))) {
      if (dialog === 8) autoPlayer = null;
      resetInput();
    }
  }
  function confirmStory() {
    if (frame.dialog?.id === 7 || !$('storyContinue').hidden) storyConfirmed = true;
  }
  $('storyContinue').addEventListener('click', confirmStory);
  function simulate() {
    if (frame.scene === 'credits') {
      const pressed = creditsConfirmed;
      creditsConfirmed = false;
      advanceFrame([false, false, false, false, pressed]);
      return pressed;
    }
    const dialog = frame.dialog?.id;
    if (dialog === 8 || ((dialog === 1 || dialog === 7) && storyConfirmed)) {
      const pressed = storyConfirmed;
      storyConfirmed = false;
      advanceFrame([false, false, false, false, pressed], undefined, dialog === 1);
      return pressed;
    }
    if (autoPlayer) {
      const { buttons, aim } = autoPlayer.step(frame);
      advanceFrame(buttons, aim);
      return false;
    }
    const buttons = frameInput();
    if (!canAct()) {
      pendingStrike = null;
      navigation.cancel();
    }
    const strike = pendingStrike;
    let walk;
    if (strike) {
      buttons.fill(false, 0, 4);
      buttons[4] = !strike.turn;
    } else if (!buttons.slice(0, 4).some(Boolean)) {
      const direction = navigation.directions(frame);
      if (direction) {
        const [dx, dy] = direction;
        buttons[0] = dy < 0;
        buttons[1] = dy > 0;
        buttons[2] = dx < 0;
        buttons[3] = dx > 0;
      }
    } else if (!flat && canAct()) {
      // Only manual arrows are in screen space. The mouse route above already follows the map.
      const right = Number(buttons[3]) - Number(buttons[2]);
      const down = Number(buttons[1]) - Number(buttons[0]);
      walk = renderer.walkDirection(right, down);
      if (!walk) buttons.fill(false, 0, 4);
    }
    advanceFrame(buttons, strike?.point, false, walk);
    if (strike?.turn && canAct() && !frame.player.stun) {
      strike.turn = false;
      return true; // Present the turned standing pose before consuming the sword press.
    }
    pendingStrike = null;
    return false;
  }
  function worldPointer(event) {
    if (fatal || panel || frame.dialog?.id === 8) return;
    const surface = event.currentTarget;
    if (!gesture) {
      if (event.type !== 'pointerdown' || !(event.buttons & 3)) return;
      gesture = {
        id: event.pointerId,
        surface,
        x: event.clientX,
        y: event.clientY,
        buttons: 0,
        primary: null
      };
      surface.setPointerCapture(event.pointerId);
      surface.focus({ preventScroll: true });
    }
    const g = gesture;
    if (g.id !== event.pointerId || g.surface !== surface) return;
    event.preventDefault();
    const was = g.buttons;
    g.buttons = event.buttons;
    const x = event.clientX,
      y = event.clientY;
    if (!(was & 2) && g.buttons & 2 && canAct()) {
      const destination = deckPoint({ x, y });
      if (destination) {
        pendingStrike = null;
        navigation.setTarget(frame, destination);
        hintUntil = 0;
      }
    }
    if (!(was & 1) && g.buttons & 1) {
      g.primary = {
        startX: x,
        startY: y,
        dragged: false,
        canOrbit: surface === canvas && !frame.dialog && !frame.nativeScreen
      };
    }
    if (was & 1 && g.primary) {
      const down = g.primary;
      if (Math.hypot(x - down.startX, y - down.startY) >= 5) down.dragged = true;
      if (down.dragged && down.canOrbit && (x !== g.x || y !== g.y)) {
        renderer.orbit(x - g.x, y - g.y);
        canvas.classList.add('orbiting');
        needsDraw = true;
        hintUntil = 0;
      }
      if (!(g.buttons & 1)) {
        if (!down.dragged) clickSword(canAct() ? deckPoint({ x, y }) : null);
        g.primary = null;
        canvas.classList.remove('orbiting');
      }
    }
    g.x = x;
    g.y = y;
    if (!(g.buttons & 3)) releaseGesture();
  }
  for (const surface of [canvas, flatCanvas]) {
    for (const type of ['pointerdown', 'pointermove', 'pointerup'])
      surface.addEventListener(type, worldPointer);
    surface.addEventListener('pointercancel', (e) => {
      if (gesture?.id === e.pointerId && gesture.surface === surface) releaseGesture();
    });
    surface.addEventListener('lostpointercapture', (e) => {
      if (gesture?.id !== e.pointerId || gesture.surface !== surface) return;
      if (e.pointerType === 'mouse' && e.buttons & 3 && document.hasFocus()) {
        try {
          surface.setPointerCapture(e.pointerId);
          return;
        } catch {
          /* Released outside the window. */
        }
      }
      releaseGesture();
    });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  $('dialog').addEventListener('click', () => {
    if (!panel) {
      tap(4, 'dialog');
      activeCanvas().focus({ preventScroll: true });
    }
  });
  // These buttons are stable throughout a hold, even when the artifact changes mode.
  for (const relic of relics) {
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = 'slot';
    slot.dataset.btn = relic.button;
    slot.hidden = true;
    slot.innerHTML =
      '<canvas aria-hidden="true"></canvas><kbd>' + relic.key + '</kbd><span class="slot-caption"></span>';
    $('loadout').append(slot);
    slot.addEventListener('click', (event) => {
      if (!panel && event.detail === 0) tap(relic.button, 'accessible-slot');
    });
  }
  for (const el of document.querySelectorAll('[data-btn]')) {
    const i = Number(el.dataset.btn);
    el.addEventListener('pointerdown', (e) => {
      if (panel || e.button !== 0) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      if (i <= 4) {
        navigation.cancel();
        pendingStrike = null;
      }
      setInput(i, e.pointerId, true);
      el.classList.add('held');
      hintUntil = 0;
    });
    const release = (e) => {
      setInput(i, e.pointerId, false);
      el.classList.toggle('held', inputs[i].sources.size > 0);
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
  }
  window.addEventListener('keydown', (e) => {
    if (fatal) return;
    // Returning from the plaque restores focus to a menu button. A held key must not click it again.
    if (e.repeat && (e.code || e.key) === creditsExitKey) {
      e.preventDefault();
      return;
    }
    if (panel === 'credits' || (!panel && frame?.scene === 'credits')) {
      if (!e.altKey && !e.metaKey && !e.ctrlKey) e.preventDefault();
      if (!e.repeat) {
        creditsExitKey = e.code || e.key;
        leaveCredits();
      }
      return;
    }
    if (!panel && (frame?.dialog?.id === 1 || frame?.dialog?.id === 8 ||
        (frame?.dialog?.id === 7 && e.code !== 'KeyN'))) {
      if (!e.altKey && !e.metaKey && !e.ctrlKey) e.preventDefault();
      if (!e.repeat) confirmStory();
      return;
    }
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const confirmTitle = !panel && frame?.scene === 'menu' && (e.code === 'Space' || e.key === 'Enter');
    if (confirmTitle) {
      e.preventDefault();
      if (!e.repeat) tap(4, e.code);
      return;
    }
    if (!panel && frame?.scene === 'menu' && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
      e.preventDefault();
      if (!e.repeat) {
        const target = frame.menuSelection === 'credits' ? 'start' : 'credits';
        const choice = $('titleChoices').querySelector('[data-title-choice="' + target + '"]');
        if (choice && $('titleChoices').contains(document.activeElement)) choice.focus({ preventScroll: true });
        else tap(target === 'start' ? 0 : 1, e.code);
      }
      return;
    }
    if (e.code === 'KeyP' && !panel && frame?.scene !== 'credits') {
      e.preventDefault();
      if (!e.repeat) {
        resetInput();
        autoPlayer = autoPlayer ? null : window.createAutoPlayer();
        updateHud(performance.now());
      }
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) {
        if (panel) panelBack();
        else if (frame?.level && !frame.nativeScreen) buildPanel('pause');
      }
      return;
    }
    if (e.code === 'KeyN' && (!panel || panel === 'pause')) {
      e.preventDefault();
      if (!e.repeat) nextCheckpoint();
      return;
    }
    if (e.code === 'KeyV' && !panel && !frame.nativeScreen) {
      e.preventDefault();
      if (!e.repeat) switchView();
      return;
    }
    if (panel) {
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        const choices = Array.from($('panelBody').querySelectorAll('button:not([hidden]),summary'));
        if (choices.length) {
          e.preventDefault();
          const step = e.code === 'ArrowDown' ? 1 : -1;
          const index = choices.indexOf(document.activeElement);
          const next =
            index < 0 ? (step > 0 ? 0 : choices.length - 1) : (index + step + choices.length) % choices.length;
          choices[next].focus({ preventScroll: true });
        }
      } else if (e.code === 'KeyZ') {
        const active = document.activeElement;
        if (active && modal.contains(active) && active.matches('button:not([hidden]),summary')) {
          e.preventDefault();
          if (!e.repeat) active.click();
        }
      } else if (e.code === 'Tab') {
        const choices = modal.querySelectorAll('button:not([hidden]),summary'),
          first = choices[0],
          last = choices[choices.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }
    const i = keys[e.code];
    if (i !== undefined) {
      e.preventDefault();
      if (!e.repeat) {
        if (i <= 4) {
          navigation.cancel();
          pendingStrike = null;
        }
        setInput(i, e.code, true);
      }
      hintUntil = 0;
    }
  });
  window.addEventListener('keyup', (e) => {
    if ((e.code || e.key) === creditsExitKey) {
      creditsExitKey = null;
      e.preventDefault();
    }
    if (keys[e.code] !== undefined) setInput(keys[e.code], e.code, false);
  });
  window.addEventListener('blur', () => {
    creditsExitKey = null;
    resetInput();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resetInput();
      if (!panel && !fatal && frame?.level && !frame.nativeScreen) buildPanel('pause');
    }
    audio.setPaused(document.hidden || !!panel);
  });
  function fail(error) {
    fatal = true;
    console.error(error);
    resetInput();
    audio.setPaused(true);
    modal.hidden = true;
    $('error').hidden = false;
    $('error').textContent = 'The game could not start. ' + error.message;
  }
  function tick(time) {
    try {
      if (!panel) {
        accumulator += Math.min(lastTime ? time - lastTime : 0, 85);
        while (accumulator >= 1000 / 60) {
          accumulator -= 1000 / 60;
          if (simulate()) break;
        }
        updateHud(time);
      }
      if (!panel || panel === 'credits' || needsDraw) drawFrame();
      lastTime = time;
      requestAnimationFrame(tick);
    } catch (error) {
      fail(error);
    }
  }
  try {
    const fireStyle = new URLSearchParams(window.location.search).get('fire') || undefined;
    renderer = window.createVoxelRenderer(canvas, { fireStyle });
    beginGame();
    requestAnimationFrame(tick);
  } catch (error) {
    fail(error);
  }
})();
