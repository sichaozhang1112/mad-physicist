// Plan on native tile-aligned player origins. A step occupies four tiles.
// Rocks and ice are reachable only through the same sword and relic inputs as manual play.
(() => {
  const solid = new Set([4, 20, 68, 69, 83, 113, 128, 131, 132, 145, 148, 209]);
  const arms = new Set([164, 166, 180, 182]);
  const enemies = new Set(['slime', 'ranger', 'staticRanger', 'bombMan', 'chargeElite', 'laserElite']);
  function tile(m, x, y) {
    return m.tiles[(m.y + y) * 240 + m.x + x];
  }
  function stepCost(id, f) {
    if (id === 144) return 8;
    if (id === 17) return f.artifacts[2].owned ? 12 : 0;
    if (id === 165 || id === 181) return f.keys ? 3 : 0;
    if (id === 16 || !id || solid.has(id) || (id < 160 && id % 16 >= 6)) return 0;
    if (arms.has(id)) return f.artifacts[2].owned ? 9 : 0;
    return id === 80 ? 4 : 1;
  }
  function plan(f, goal) {
    const map = f.map,
      width = map.width + 1,
      height = map.height + 1,
      size = width * height;
    const occupied = new Uint8Array(size);
    for (const e of f.entities) {
      const isBlocker = e.kind === 'fence' || (e.kind === 'portal' && !e.closed && e.id !== goal.id);
      if (!isBlocker && !enemies.has(e.kind) && e.kind !== 'bomb') continue;
      for (
        let y = Math.max(0, Math.floor(e.y / 8));
        y <= Math.min(height - 1, Math.floor((e.y + e.h - 1) / 8));
        y++
      )
        for (
          let x = Math.max(0, Math.floor(e.x / 8));
          x <= Math.min(width - 1, Math.floor((e.x + e.w - 1) / 8));
          x++
        )
          occupied[y * width + x] = isBlocker ? 255 : Math.max(occupied[y * width + x], 4);
    }
    const weights = new Uint8Array(size);
    for (let y = 0; y < height - 1; y++)
      for (let x = 0; x < width - 1; x++) {
        const at = y * width + x;
        let cost = 1;
        for (const offset of [0, 1, width, width + 1]) {
          const pos = at + offset,
            c = stepCost(tile(map, pos % width, Math.floor(pos / width)), f);
          if (!c || occupied[pos] === 255) {
            cost = 0;
            break;
          }
          cost = Math.max(cost, c + occupied[pos]);
        }
        weights[at] = cost;
      }
    const sx = Math.max(0, Math.min(width - 2, Math.round(f.player.x / 8)));
    const sy = Math.max(0, Math.min(height - 2, Math.round(f.player.y / 8)));
    const start = sy * width + sx;
    const costs = new Uint32Array(size).fill(0xffffffff),
      parent = new Int32Array(size).fill(-1);
    const buckets = [[start]];
    costs[start] = 0;
    let best = start,
      nearest = Infinity;
    for (let distance = 0; distance < buckets.length; distance++) {
      for (const at of buckets[distance] || []) {
        if (costs[at] !== distance) continue;
        const x = at % width,
          y = Math.floor(at / width);
        const miss = (x * 8 + 8 - goal.x) ** 2 + (y * 8 + 8 - goal.y) ** 2;
        if (miss < nearest) {
          nearest = miss;
          best = at;
        }
        for (const next of [at - width, at + width, at - 1, at + 1]) {
          if (!weights[next] || Math.abs((next % width) - x) > 1) continue;
          const cost = distance + weights[next];
          if (cost >= costs[next]) continue;
          costs[next] = cost;
          parent[next] = at;
          (buckets[cost] ||= []).push(next);
        }
      }
    }
    const path = [];
    for (let at = best; at !== -1; at = parent[at])
      path.push({ x: (at % width) * 8, y: Math.floor(at / width) * 8 });
    return path.reverse();
  }

  window.createAutoWalker = function createAutoWalker() {
    let route = [],
      destination = '',
      lastPlan = -Infinity,
      index = 0;
    function toward(f, goal) {
      const p = f.player,
        cx = p.x + 8,
        cy = p.y + 8;
      const signature = [f.level, goal.id || [Math.round(goal.x / 4), Math.round(goal.y / 4)], f.keys].join(
        '/'
      );
      if (signature !== destination || f.tick - lastPlan >= 48) {
        destination = signature;
        route = plan(f, goal);
        lastPlan = f.tick;
        index = 0;
      }
      const speed = f.artifacts[1].active && f.artifacts[1].mode === 0 ? 2 : 1;
      // A fast or sliding student may cross an intermediate grid line in a single tick.
      while (index < route.length) {
        const here = route[index];
        const ox = Math.floor(p.x) - here.x,
          oy = Math.floor(p.y) - here.y;
        if (ox || oy) {
          if (Math.max(Math.abs(ox), Math.abs(oy)) > 3 || index + 1 >= route.length) break;
          const next = route[index + 1];
          const nx = p.x + speed * Math.sign(next.x - Math.floor(p.x));
          const ny = p.y + speed * Math.sign(next.y - Math.floor(p.y));
          let clear = true;
          for (const x of [nx, nx + 15])
            for (const y of [ny, ny + 15])
              if (!stepCost(tile(f.map, Math.floor(x / 8), Math.floor(y / 8)), f)) clear = false;
          if (!clear) break;
        }
        index++;
      }
      const waypoint = route[index] || { x: goal.x - 8, y: goal.y - 8 };
      const vx = waypoint.x - Math.floor(p.x),
        vy = waypoint.y - Math.floor(p.y);
      const dx = Math.sign(vx),
        dy = Math.sign(vy);
      const buttons = [dy < 0, dy > 0, dx < 0, dx > 0];
      let aim;
      const nearby = f.entities.filter(
        (e) => e.kind === 'weakRock' || enemies.has(e.kind) || e.kind === 'bomb'
      );
      let closest = Infinity;
      for (const e of nearby) {
        const ex = e.x + e.w / 2 - cx,
          ey = e.y + e.h / 2 - cy;
        const gapX = Math.abs(ex) - (16 + e.w) / 2,
          gapY = Math.abs(ey) - (16 + e.h) / 2;
        const horizontal = gapY <= -1 && gapX < 9 && Math.abs(ex) >= Math.abs(ey);
        const vertical = gapX <= -1 && gapY < 9;
        // Click aiming chooses the larger axis. Aim down the actual sword rectangle,
        // including for a rock whose centre is just beyond a corner of the coat.
        let ax = 0,
          ay = 0;
        if (horizontal || (!vertical && gapY <= -1 && gapX < 9)) ax = Math.sign(ex);
        else if (vertical) ay = Math.sign(ey);
        else continue;
        const score = Math.max(gapX, gapY) + (e.kind === 'weakRock' && ax * dx + ay * dy <= 0 ? 20 : 0);
        if (score >= closest) continue;
        closest = score;
        aim = { x: cx + ax * 32, y: cy + ay * 32 };
      }
      if (aim) buttons[4] = !p.attacking && f.tick % 2 === 0;
      // Ignite ice in the corridor, and retract ice arms by shooting their moving hitbox.
      if (f.artifacts[2].owned) {
        const forwardX = dx || (dy ? 0 : Math.sign(goal.x - cx)),
          forwardY = dx ? 0 : dy;
        for (let distance = 9; distance <= 34; distance += 4) {
          const hx = cx + forwardX * distance,
            hy = cy + forwardY * distance;
          const id = tile(f.map, Math.floor(hx / 8), Math.floor(hy / 8));
          if (id === 17 || id === 164 || id === 180) {
            buttons[5] = f.artifacts[2].mode === 1 || f.tick % 2 === 0;
            aim = { x: hx, y: hy };
            break;
          }
          if (!stepCost(id, f)) break;
        }
      }
      const needKey = goal.kind === 'keyItem' && Math.hypot(goal.x - cx, goal.y - cy) < 78;
      if (needKey && f.artifacts[0].owned) {
        buttons[6] = f.artifacts[0].mode === 1 || f.tick % 2 === 0;
      }
      if (f.level >= 7 && f.artifacts[1].owned) {
        const gravity = f.artifacts[0];
        if (!needKey && gravity.owned)
          buttons[6] = !gravity.active && (gravity.mode !== 1 ? f.tick % 90 !== 0 : aim && f.tick % 2 === 0);

        buttons[7] = f.artifacts[1].mode !== 0 ? f.tick % 90 !== 0 : f.tick % 2 === 0;
        if (f.artifacts[2].owned && !f.artifacts[2].active) {
          if (f.artifacts[2].mode !== 0) buttons[5] = f.tick % 90 !== 0;
          else if (aim) buttons[5] = f.tick % 2 === 0;
        }
      }
      return { buttons, aim };
    }
    return { toward };
  };
})();
