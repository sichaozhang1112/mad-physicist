// The first thermal lesson has two fast fire arms on either side of a persistent ice arm.
(() => {
  function relicButton(relic, mode, tick, trigger) {
    if (!relic.owned || relic.active) return false;
    if (relic.mode !== mode) return tick % 90 !== 0;
    return relic.cooldown === 0 && trigger;
  }
  // Rangers lead a stationary student. Compare a short forward run with the two diagonal sidesteps.
  function dodge(frame, buttons) {
    const p = frame.player;
    const bullets = frame.entities.filter(
      (e) => e.kind === 'tinyBullet' && Math.hypot(e.x - p.x - 8, e.y - p.y - 8) < 45
    );
    if (!bullets.length) return;
    const dx = Number(!!buttons[3]) - Number(!!buttons[2]);
    const desired = Number(!!buttons[1]) - Number(!!buttons[0]);
    const speed = (frame.artifacts[1].active ? 2 : 1) * (p.attacking ? 0.5 : 1);
    let best = desired,
      lowest = Infinity;
    for (const dy of [desired, 0, -1, 1]) {
      let risk = Math.abs(dy - desired) * 0.8;
      for (let t = 1; t < 16; t += 2) {
        const x = p.x + dx * speed * t,
          y = p.y + dy * speed * t;
        if (y < 40 || y > 102) risk += 2;
        for (const e of bullets) {
          const bx = e.x + e.dx * t,
            by = e.y + e.dy * t;
          const gap = Math.hypot(Math.max(0, x - bx, bx - x - 15), Math.max(0, y - by, by - y - 15));
          risk += Math.max(0, 4 - gap) * (1 - t / 18);
        }
      }
      if (risk < lowest) {
        lowest = risk;
        best = dy;
      }
    }
    buttons[0] = best < 0;
    buttons[1] = best > 0;
  }

  function crossRange(frame) {
    const p = frame.player;
    const key = frame.entities.find((e) => e.kind === 'keyItem');
    const buttons = [];
    const modes = [p.x < 570 || frame.keys ? 1 : 0, 0, 0];
    for (const [i, button] of [6, 7, 5].entries()) {
      buttons[button] = relicButton(frame.artifacts[i], modes[i], frame.tick, frame.tick % 2 === 0);
    }
    // Prepare repulsion and heat out of the first archer's range; the ice wall needs a hot shot.
    if (p.x < 148 && (frame.artifacts[0].mode !== 1 || frame.artifacts[2].mode !== 0)) return { buttons };
    const gx = !key ? 688 : p.x > 520 ? key.x : 695;
    const gy = !key ? 60 : p.x > 520 ? key.y : 56;
    buttons[0] = p.y > gy + 1;
    buttons[1] = p.y < gy - 1;
    buttons[2] = p.x > gx + 2;
    buttons[3] = p.x < gx - 1;
    let aim = { x: p.x + 140, y: p.y + 8 };
    let nearest = Infinity;
    for (const e of frame.entities) {
      if (!['slime', 'ranger'].includes(e.kind) || Math.abs(e.x - p.x) >= 24 || Math.abs(e.y - p.y) >= 20)
        continue;
      const distance = Math.hypot(e.x - p.x, e.y - p.y);
      if (distance >= nearest) continue;
      nearest = distance;
      aim = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
    }
    buttons[4] = Number.isFinite(nearest) && !p.attacking && frame.tick % 2 === 0;
    if (p.x > 152) dodge(frame, buttons);
    return { buttons, aim };
  }

  window.createThermalPilot = function createThermalPilot() {
    let previousHeight = 0;
    function step(frame) {
      if (frame.level !== 6 || !frame.artifacts[2].owned) return null;
      const p = frame.player;
      const arm = frame.entities.find((e) => e.kind === 'fireTentacle' && p.x < e.x + e.w);
      if (!arm) return crossRange(frame);
      const ice = frame.entities.find((e) => e.kind === 'iceTentacle');
      const relic = frame.artifacts[2];
      const buttons = [];
      const aim = { x: p.x + 40, y: p.y + p.h / 2 };
      function approach(x, y) {
        if (Math.abs(x - p.x) > 0.75) buttons[x < p.x ? 2 : 3] = true;
        if (Math.abs(y - p.y) > 0.75) buttons[y < p.y ? 0 : 1] = true;
        return !buttons.some(Boolean);
      }
      function cast(mode, ready) {
        buttons[5] = relicButton(relic, mode, frame.tick, ready);
      }
      if (ice && !ice.fire && ice.h > 24) {
        // The hot shot passes under the first retracted fire arm to melt the middle arm.
        if (approach(77, 88)) cast(0, frame.tick % 7 === 0);
      } else if (!arm.ice) {
        // At this distance a cold shot reaches a contracting arm three ticks after its release.
        if (approach(arm.x - 18, 56)) cast(1, arm.h === 40 && previousHeight > arm.h);
      } else if (p.y < 88) {
        buttons[1] = true;
      } else {
        buttons[3] = true;
      }
      previousHeight = arm.h;
      return { buttons, aim };
    }
    return { step };
  };

  // The upper ledge shelters the student while the sword and gravity free the key.
  function finishTrial(frame, state) {
    const { player: p, artifacts, entities, tick } = frame;
    const buttons = [];
    let aim = { x: p.x + 8, y: p.y + 60 };
    function go(x, y, tolerance = 1) {
      if (Math.abs(x - p.x) > tolerance) buttons[x > p.x ? 3 : 2] = true;
      if (Math.abs(y - p.y) > tolerance) buttons[y > p.y ? 1 : 0] = true;
    }
    const pulse = tick % 2 === 0;
    const key = entities.find((e) => e.kind === 'keyItem');
    const upGun = entities.find((e) => e.kind === 'staticRanger' && e.x === 80 && e.y === 176);
    if (key && upGun && !upGun.fire) {
      const heat = artifacts[2];
      if (heat.active || heat.cooldown > 0 || heat.mode !== 0) {
        go(59, 125);
        buttons[5] = relicButton(heat, 0, tick, false);
      } else {
        go(77, 125);
        buttons[5] = Math.abs(p.x - 77) < 2 && p.y > 122 && pulse;
      }
    } else if (key) {
      const rock = entities.some((e) => e.kind === 'weakRock' && e.x === 16 && e.y === 160);
      const sideGun = entities.some((e) => e.kind === 'staticRanger' && e.x === 48 && e.y === 160);
      if (rock || sideGun) {
        const x = rock ? 14 : 45;
        go(x, 136, 0.75);
        buttons[4] = Math.abs(p.x - x) < (rock ? 8 : 3) && p.y > 135 && !p.attacking && pulse;
      } else if (key.x < 43) {
        go(49, 135);
        if (p.x > 44) buttons[6] = relicButton(artifacts[0], 0, tick, pulse);
      } else {
        state.stalled = p.x === state.approachX && p.y === state.approachY ? state.stalled + 1 : 0;
        state.approachX = p.x;
        state.approachY = p.y;
        const blockingBomb =
          state.stalled > 20 &&
          entities.find(
            (e) => e.kind === 'bomb' && e.x > p.x && e.x - p.x < 24 && e.y <= p.y + 8 && e.y + e.h >= p.y + 8
          );
        if (Math.hypot(p.x - 67, p.y - 149) > 2) {
          if (state.keyId !== key.id || tick % 30 === 0) {
            state.nav.setTarget(frame, { x: 75, y: 157 });
            state.keyId = key.id;
          }
          const dir = state.nav.directions(frame);
          if (dir) {
            buttons[0] = dir[1] < 0;
            buttons[1] = dir[1] > 0;
            buttons[2] = dir[0] < 0;
            buttons[3] = dir[0] > 0;
          } else if (tick % 30 < 10) go(83, 143);
        }
        if (blockingBomb) {
          // Pulling the key can bring a dormant bomb against the ledge. Ignite it from the side.
          aim = { x: p.x + 40, y: p.y + 8 };
          buttons[5] = relicButton(artifacts[2], 0, tick, pulse);
        }
        if (p.x >= 63) buttons[6] = relicButton(artifacts[0], 0, tick, pulse);
      }
    } else if (p.y < 188) {
      state.clearTick = null;
      state.running = false;
      go(65, 195);
      buttons[6] = relicButton(artifacts[0], 1, tick, pulse);
      buttons[7] = relicButton(artifacts[1], 0, tick, pulse);
    } else {
      const bomb = entities.find((e) => e.kind === 'bomb' && e.y > 224);
      const lowerGuns = entities.some((e) => e.kind === 'staticRanger' && e.y >= 232);
      if (bomb && lowerGuns) {
        // Start between gun lanes. Gravity can displace shots vertically, so wait out the old volley.
        if (state.clearTick == null) state.clearTick = tick;
        if (!state.running) {
          const offset = 188.5 - p.y;
          if (Math.abs(offset) > 0.01) {
            if (Math.abs(offset) === 0.5 && !p.attacking) buttons[4] = pulse;
            else buttons[offset < 0 ? 0 : 1] = true;
          } else if (tick - state.clearTick >= 190 + state.phaseDelay && !p.attacking) {
            buttons[7] = relicButton(artifacts[1], 0, tick, pulse);
            state.running = artifacts[1].active && artifacts[1].mode === 0;
          }
          return { buttons, aim };
        }
        // A half-step during a sword swing fits the native hitbox between the opposing gun lanes.
        const lane = 236.5;
        const retry = state.lostCrossings >= 2;
        const laneX = retry ? 53 : 65;
        if (Math.abs(p.x - laneX) > 1) go(laneX, lane, 0.01);
        // On retries approach with the volley, then repel it clear of the firing position.
        if (retry && Math.abs(p.y - 218.5) < 1) buttons[6] = true;
        if (Math.abs(p.y - lane) > 0.01) {
          if (Math.abs(p.y - lane) === 0.5 && !p.attacking) buttons[4] = pulse;
          else buttons[p.y < lane ? 1 : 0] = true;
        }
        if (p.y > 233 && p.y < 242) {
          aim = { x: bomb.x + 3, y: p.y + 8 };
          buttons[5] = relicButton(artifacts[2], 0, tick, pulse);
        }
      } else {
        // The blast clears four sentries; their earlier projectiles still cross the corridor.
        if (p.x < 163) buttons[3] = true;
        else go(172, 290);
        buttons[6] = relicButton(artifacts[0], 1, tick, pulse);
        buttons[7] = relicButton(artifacts[1], 0, tick, pulse);
      }
    }
    return { buttons, aim };
  }

  window.createTrialThermalPilot = function createTrialThermalPilot() {
    let previousWidth = 0;
    const state = {
      nav: window.createMouseNavigation(),
      keyId: null,
      clearTick: null,
      running: false,
      lostCrossings: 0,
      phaseDelay: 0
    };
    function step(frame) {
      const p = frame.player;
      if (frame.level !== 14) return null;
      if (p.x === 40 && p.y === 32 && state.running) {
        // The sentries fire every 15 ticks. Vary the departure phase after two lost crossings.
        state.running = false;
        state.lostCrossings++;
        if (state.lostCrossings >= 2) state.phaseDelay = 3 + ((state.lostCrossings - 2) % 15);
      }
      if (p.y >= 112) return finishTrial(frame, state);
      const ice = frame.entities.find((e) => e.kind === 'iceTentacle');
      const arm = frame.entities.find((e) => e.kind === 'fireTentacle');
      if (!arm || !ice) return null;
      const b = [],
        { artifacts, tick } = frame;
      const pulse = tick % 2 === 0;
      let aim = { x: p.x + 8, y: p.y + 100 };
      function go(x, y) {
        if (Math.abs(x - p.x) > 0.75) b[x > p.x ? 3 : 2] = true;
        if (Math.abs(y - p.y) > 0.75) b[y > p.y ? 1 : 0] = true;
      }
      if (ice.w > 8 && p.y < 72) {
        // Move down only after the ice arm has finished retracting.
        if (p.y < 50) go(43, 41);
        b[5] = relicButton(artifacts[2], 0, tick, tick % 3 === 0);
      } else {
        b[6] = relicButton(artifacts[0], 1, tick, pulse);
        const atLaunch = Math.abs(p.x - 35) <= 0.75 && Math.abs(p.y - 75) <= 0.75;
        if (arm.ice > 0 || p.y > 88) {
          b[7] = relicButton(artifacts[1], 0, tick, pulse);
          if (p.x < 56) {
            // The clear side of the last tile starts at x=56, including half-pixel positions.
            b[3] = true;
            if (p.y < 82) b[1] = true;
            if (p.y > 84) b[0] = true;
          } else if (arm.w <= 24 || p.y > 88) {
            b[1] = true;
          }
        } else if (atLaunch) {
          b[5] = relicButton(artifacts[2], 1, tick, arm.w === 24 && previousWidth > arm.w);
        } else {
          go(35, 75);
        }
        if (!atLaunch || arm.ice > 0) {
          let distance = arm.ice > 0 ? 20 : 25;
          for (const e of frame.entities) {
            if (e.kind !== 'slime') continue;
            const gap = Math.hypot(e.x - p.x, e.y - p.y);
            if (gap >= distance) continue;
            distance = gap;
            b[4] = !p.attacking && pulse;
            aim = { x: e.x + 4, y: e.y + 4 };
          }
        }
      }
      previousWidth = arm.w;
      return { buttons: b, aim };
    }
    return { step };
  };
})();
