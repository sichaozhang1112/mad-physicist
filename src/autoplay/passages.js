// The lower laboratory has three fixed firing lanes. Follow the gaps between
// the turret columns on the way back from the guarded key.
(() => {
  const turretLane = [
    [96, 55],
    [144, 55],
    [144, 125],
    [184, 125],
    [184, 47],
    [222, 46],
    [225, 90],
    [225, 150],
    [235, 165],
    [238, 180]
  ];
  const swordTargets = new Set(['weakRock', 'staticRanger', 'slime', 'ranger']);
  const directions = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  function relicButton(frame, index, mode) {
    const relic = frame.artifacts[index];
    if (!relic.owned || relic.active) return false;
    return relic.mode === mode ? !relic.cooldown && frame.tick % 2 === 0 : frame.tick % 90 !== 0;
  }

  function swordAim(frame, vx, vy) {
    const p = frame.player;
    // Check the cartridge's exact 10-pixel sword rectangles. An adjacent rock
    // above the path must not distract the student from the rock blocking the way.
    let aim,
      best = -Infinity;
    for (const [dx, dy] of directions) {
      const score = dx * vx + dy * vy;
      if (score <= best) continue;
      const x = p.x + (dx > 0 ? 16 : dx * 10),
        y = p.y + (dy > 0 ? 16 : dy * 10);
      const w = dx ? 10 : 16,
        h = dy ? 10 : 16;
      const hit = frame.entities.some(
        (e) =>
          swordTargets.has(e.kind) &&
          x + w - 1 >= e.x &&
          y + h - 1 >= e.y &&
          e.x + e.w - 1 >= x &&
          e.y + e.h - 1 >= y
      );
      if (hit) {
        best = score;
        aim = { x: p.x + 8 + dx * 20, y: p.y + 8 + dy * 20 };
      }
    }
    return aim;
  }

  function iceAhead(frame, vx, vy) {
    const { player, map } = frame;
    for (let distance = 9; distance <= 28; distance += 2) {
      const x = player.x + 8 + vx * distance,
        y = player.y + 8 + vy * distance;
      // Wait until the whole 16-pixel body can pass a shrinking ice arm.
      for (const side of [-7, 0, 7]) {
        const col = map.x + Math.floor((x + vy * side) / 8),
          row = map.y + Math.floor((y + vx * side) / 8);
        const tile = map.tiles[row * 240 + col];
        if (tile === 164 || tile === 180) return { x, y };
      }
    }
  }

  window.createPassagePilot = function createPassagePilot(walker) {
    let lane = null;
    return {
      step(frame) {
        if (frame.level !== 12 && frame.level !== 15) return null;
        const p = frame.player,
          x = p.x + 8,
          y = p.y + 8;
        const keys = frame.entities.filter((e) => e.kind === 'keyItem');
        const key = keys.reduce((first, next) => (!first || next.y < first.y ? next : first), null);
        let goal = key
          ? { x: key.x + 4, y: key.y + 4, id: key.id }
          : frame.level === 12
            ? { x: 532, y: 124 }
            : { x: 268, y: 188 };
        let waypoint;
        if (frame.level === 15 && !key) {
          if (lane === null) {
            lane = 0;
            for (let i = 1; i < turretLane.length; i++) {
              const distance = ([a, b]) => Math.hypot(a - p.x, b - p.y);
              if (distance(turretLane[i]) < distance(turretLane[lane])) lane = i;
            }
          }
          waypoint = turretLane[lane];
          if (waypoint) goal = { x: waypoint[0] + 8, y: waypoint[1] + 8 };
        } else lane = null;

        const action = walker.toward(frame, goal);
        if (waypoint) {
          const dx = waypoint[0] - p.x,
            dy = waypoint[1] - p.y;
          action.buttons = [dy < -0.8, dy > 0.8, dx < -0.8, dx > 0.8];
          if (Math.abs(dx) < 2 && Math.abs(dy) < 2) lane++;
        }
        const buttons = action.buttons;
        const vx = Number(!!buttons[3]) - Number(!!buttons[2]),
          vy = Number(!!buttons[1]) - Number(!!buttons[0]);
        const strike = swordAim(frame, vx, vy);
        if (strike) action.aim = strike;
        buttons[4] = !!strike && !p.attacking && frame.tick % 2 === 0;
        buttons[7] = relicButton(frame, 1, 0);
        const pull = key && Math.hypot(key.x + 4 - x, key.y + 4 - y) < (frame.level === 12 ? 35 : 78);
        buttons[6] = relicButton(frame, 0, pull ? 0 : 1);
        if (frame.level === 12) {
          const ice = iceAhead(frame, vx, vy);
          if (ice) {
            buttons.fill(false, 0, 5);
            action.aim = ice;
          }
          if (ice || frame.artifacts[2].mode !== 0) buttons[5] = relicButton(frame, 2, 0);
        }
        return action;
      }
    };
  };
})();
