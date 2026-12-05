// Click-to-walk sends the cartridge the same eight walking directions as the keyboard.
(() => {
  'use strict';

  const TILE = 8,
    MAP_WIDTH = 240,
    MAP_HEIGHT = 136;
  // Limit repeated searches while a creature occupies the next step (six cartridge ticks = 100 ms).
  const replanDelay = 6;
  const walls = new Set([4, 17, 20, 68, 69, 83, 113, 128, 131, 132, 144, 145, 148]);
  const hazards = new Set([16, 80, 164, 166, 180, 182]);
  const solidActors = new Set([
    'slime',
    'ranger',
    'staticRanger',
    'bombMan',
    'bomb',
    'chargeElite',
    'laserElite',
    'Newton',
    'Galileo',
    'Kelvin',
    'fence',
    'weakRock'
  ]);
  const moves = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ];
  const isDoor = (id) => id === 165 || id === 181;
  const overlaps = (x, y, w, h, r) =>
    x <= r.x + r.w - 1 && x + w - 1 >= r.x && y <= r.y + r.h - 1 && y + h - 1 >= r.y;
  const contains = (r, p) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
  const usable = (f) =>
    f?.scene === 'play' && f.level > 0 && f.player && !f.dead && !f.player.dead && !f.dialog;

  // The Lua collision code calls clipped mget(). The wrapping used to draw the map is visual only.
  function tile(map, x, y) {
    const gx = x + map.x,
      gy = y + map.y;
    return gx < 0 || gy < 0 || gx >= MAP_WIDTH || gy >= MAP_HEIGHT ? 0 : map.tiles[gy * MAP_WIDTH + gx];
  }

  function tileObstacle(frame, id, x, y, target) {
    if (!id || (id < 160 && id % 16 >= 6) || walls.has(id)) return true;
    if (id === 231) return !target.exit || target.exit.x !== x || target.exit.y !== y;
    if (!hazards.has(id)) return false;
    // If a moving arm has already reached us, allow a route out of its current footprint.
    const p = frame.player;
    return !(
      p.x < (x + 1) * TILE &&
      p.x + p.w - 1 >= x * TILE &&
      p.y < (y + 1) * TILE &&
      p.y + p.h - 1 >= y * TILE
    );
  }

  function actorObstacle(e, target) {
    if (solidActors.has(e.kind)) return true;
    // Don't cross a portal or open a conversation merely as a shortcut to another floor cell.
    // The unmarked Trinity encounter (code 7) is triggered by entering its ordinary floor.
    return (
      ((e.kind === 'talker' && e.code !== 7) || (e.kind === 'portal' && !e.closed)) && e.id !== target.trigger
    );
  }

  function destination(frame, point) {
    const x = Math.floor(point.x / TILE),
      y = Math.floor(point.y / TILE),
      id = tile(frame.map, x, y);
    if (!id || window.foregroundMapIndex(frame.level, frame.map.x + x, frame.map.y + y) < 0) return null;
    const result = { x: point.x, y: point.y, trigger: null, exit: null };
    const trigger = frame.entities.find(
      (e) => (e.kind === 'talker' || (e.kind === 'portal' && !e.closed)) && contains(e, point)
    );
    if (trigger) result.trigger = trigger.id;
    if (id === 231) result.exit = { x, y };
    if (id === 230 || id === 246 || id === 247) {
      const ex = id === 247 ? x - 1 : x,
        ey = id === 230 ? y : y - 1;
      if (
        tile(frame.map, ex, ey) === 230 &&
        tile(frame.map, ex + 1, ey) === 231 &&
        tile(frame.map, ex, ey + 1) === 246 &&
        tile(frame.map, ex + 1, ey + 1) === 247
      ) {
        result.exit = { x: ex + 1, y: ey };
        result.x = (ex + 1.5) * TILE;
        result.y = (ey + 0.5) * TILE;
      }
    }
    return result;
  }

  function bounds(frame) {
    const m = frame.map,
      c = frame.camera;
    // Some exits extend beyond the loader's spawn-scan rectangle. Include the native camera's
    // window just as the cartridge draws it, while staying inside the actual 240×136 map bank.
    const cx = Math.floor(c.x / TILE),
      cy = Math.floor(c.y / TILE);
    return {
      left: Math.max(-m.x, Math.min(0, cx)),
      top: Math.max(-m.y, Math.min(0, cy)),
      right: Math.min(MAP_WIDTH - 1 - m.x, Math.max(m.width, cx + 30)),
      bottom: Math.min(MAP_HEIGHT - 1 - m.y, Math.max(m.height, cy + 17))
    };
  }

  function plan(frame, target) {
    const p = frame.player,
      m = frame.map,
      b = bounds(frame);
    const left = b.left * TILE,
      top = b.top * TILE;
    const w = (b.right - b.left + 1) * TILE - p.w + 1,
      h = (b.bottom - b.top + 1) * TILE - p.h + 1;
    const sx = Math.floor(p.x) - left,
      sy = Math.floor(p.y) - top;
    if (w <= 0 || h <= 0 || sx < 0 || sy < 0 || sx >= w || sy >= h) return null;
    const ox = p.x - sx,
      oy = p.y - sy;
    const gx = Math.max(0, Math.min(w - 1, Math.round(target.x - p.w / 2 - ox)));
    const gy = Math.max(0, Math.min(h - 1, Math.round(target.y - p.h / 2 - oy)));
    const start = sy * w + sx,
      goal = gy * w + gx,
      size = w * h;
    if (start === goal) return null;
    // One cell represents a legal player *origin*, not a tile beneath the player's centre.
    // Rectangle differences expand each blocker by the native inclusive 16×16 footprint.
    const stride = w + 1,
      coverage = new Int16Array(stride * (h + 1)),
      doors = new Int32Array(size);
    function stamp(x, y, rw, rh, gate = 0, actor = false) {
      // mget uses floored pixel coordinates; actor hitboxes compare their last pixels directly.
      // The difference matters at a half-pixel position during a swing.
      const l = Math.max(0, Math.ceil(x - p.w + 1 - ox)),
        r = Math.min(w - 1, actor ? Math.floor(x + rw - 1 - ox) : Math.ceil(x + rw - ox) - 1);
      const t = Math.max(0, Math.ceil(y - p.h + 1 - oy)),
        d = Math.min(h - 1, actor ? Math.floor(y + rh - 1 - oy) : Math.ceil(y + rh - oy) - 1);
      if (l > r || t > d) return;
      if (gate) {
        for (let row = t; row <= d; row++) doors.fill(gate, row * w + l, row * w + r + 1);
        return;
      }
      coverage[t * stride + l]++;
      coverage[t * stride + r + 1]--;
      coverage[(d + 1) * stride + l]--;
      coverage[(d + 1) * stride + r + 1]++;
    }
    const keys = Math.max(0, p.keys || 0);
    for (let y = b.top; y <= b.bottom; y++)
      for (let x = b.left; x <= b.right; x++) {
        const id = tile(m, x, y);
        if (tileObstacle(frame, id, x, y, target) || (isDoor(id) && !keys))
          stamp(x * TILE, y * TILE, TILE, TILE);
        else if (isDoor(id)) {
          // All connected leaves in a shutter run open for a single key.
          const dx = id === 181 ? 1 : 0,
            dy = 1 - dx;
          let ax = x,
            ay = y;
          while (tile(m, ax - dx, ay - dy) === id) {
            ax -= dx;
            ay -= dy;
          }
          stamp(x * TILE, y * TILE, TILE, TILE, 1 + (ay + m.y) * MAP_WIDTH + ax + m.x);
        }
      }
    for (const e of frame.entities) if (actorObstacle(e, target)) stamp(e.x, e.y, e.w, e.h, 0, true);
    const blocked = new Uint8Array(size);
    for (let y = 0; y < h; y++) {
      let run = 0;
      for (let x = 0; x < w; x++) {
        const i = y * stride + x;
        run += coverage[i];
        coverage[i] = run + (y ? coverage[i - stride] : 0);
        blocked[y * w + x] = coverage[i] > 0 ? 1 : 0;
      }
    }

    // An 8-way shortest path has many ties. Trace the nearest pixel to the clicked
    // line on each tick so a nearly straight walk doesn't wander sideways and back.
    const length = Math.max(Math.abs(gx - sx), Math.abs(gy - sy));
    const free = (x, y) => !blocked[y * w + x] && !doors[y * w + x];
    const straight = [];
    let px = sx,
      py = sy,
      lastDx = 0,
      lastDy = 0;
    for (let tick = 1; tick <= length; tick++) {
      const x = sx + Math.round(((gx - sx) * tick) / length);
      const y = sy + Math.round(((gy - sy) * tick) / length);
      const dx = x - px,
        dy = y - py;
      // Use the same expanded footprint and diagonal corner checks as the route search.
      // Leave any key expenditure to the search, which prefers a free detour.
      if (!free(x, y) || (dx && dy && (!free(x, py) || !free(px, y)))) break;
      if (tick > 1 && (dx !== lastDx || dy !== lastDy)) straight.push({ x: ox + px, y: oy + py });
      if (tick === length) {
        straight.push({ x: ox + x, y: oy + y });
        return { path: straight, partial: false };
      }
      px = x;
      py = y;
      lastDx = dx;
      lastDy = dy;
    }

    const cost = new Uint16Array(size),
      parent = new Int8Array(size);
    const order = moves
      .map((_, i) => i)
      .sort((a, b) => {
        const rank = (i) => Math.hypot(gx - sx - moves[i][0], gy - sy - moves[i][1]);
        return rank(a) - rank(b);
      });
    let queue = [start],
      best = start,
      bestDistance = (sx - gx) ** 2 + (sy - gy) ** 2;
    cost[start] = 1;
    // Reach everything accessible without spending a key before considering a locked shortcut.
    for (let spent = 0; queue.length && spent <= keys; spent++) {
      const later = [];
      for (let head = 0; head < queue.length; head++) {
        const at = queue[head];
        if (cost[at] !== spent + 1) continue;
        const x = at % w,
          y = Math.floor(at / w),
          distance = (x - gx) ** 2 + (y - gy) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = at;
        }
        if (at === goal) break;
        for (const dir of order) {
          const [dx, dy] = moves[dir],
            nx = x + dx,
            ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const next = ny * w + nx;
          if (blocked[next]) continue;
          const crossing = doors[next] !== 0 && doors[at] !== doors[next] ? 1 : 0;
          const score = spent + crossing + 1;
          if (score > keys + 1 || (cost[next] && cost[next] <= score)) continue;
          if (dx && dy) {
            const horizontal = at + dx,
              vertical = at + dy * w;
            if (blocked[horizontal] || blocked[vertical]) continue;
            // Lua moves X before Y; don't accidentally brush an unrelated lock at a corner.
            if (doors[horizontal] && doors[horizontal] !== doors[next] && doors[horizontal] !== doors[at])
              continue;
          }
          cost[next] = score;
          parent[next] = dir;
          (crossing ? later : queue).push(next);
        }
      }
      if (best === goal) break;
      queue = later;
    }
    if (best === start) return null;
    const path = [];
    let previous = -1;
    for (let at = best; at !== start; ) {
      const dir = parent[at];
      if (dir !== previous) path.push({ x: ox + (at % w), y: oy + Math.floor(at / w) });
      at -= moves[dir][0] + moves[dir][1] * w;
      previous = dir;
    }
    return { path: path.reverse(), partial: best !== goal };
  }

  function clearStep(frame, target, dx, dy) {
    const p = frame.player;
    function fits(x, y) {
      for (let j = Math.floor(y / TILE); j <= Math.floor((y + p.h - 1) / TILE); j++)
        for (let i = Math.floor(x / TILE); i <= Math.floor((x + p.w - 1) / TILE); i++) {
          const id = tile(frame.map, i, j);
          if (tileObstacle(frame, id, i, j, target) || (isDoor(id) && !p.keys)) return false;
        }
      return !frame.entities.some((e) => actorObstacle(e, target) && overlaps(x, y, p.w, p.h, e));
    }
    const distance = Math.max(Math.abs(dx), Math.abs(dy));
    let prevY = p.y;
    for (let i = 1; i <= Math.ceil(distance); i++) {
      const increment = Math.min(i, distance);
      const x = p.x + Math.sign(dx) * increment,
        y = p.y + Math.sign(dy) * increment;
      if ((dx && dy && !fits(x, prevY)) || !fits(x, y)) return false;
      prevY = y;
    }
    return true;
  }

  window.createMouseNavigation = function createMouseNavigation() {
    let route = null;
    function cancel() {
      route = null;
    }
    function replan(frame) {
      const next = plan(frame, route.target);
      if (!next) {
        cancel();
        return false;
      }
      Object.assign(route, next, {
        index: 0,
        lastPlan: frame.tick,
        version: frame.map.version,
        keys: frame.player.keys,
        stalled: 0
      });
      return true;
    }
    function setTarget(frame, point) {
      cancel();
      if (!usable(frame) || !Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return false;
      const b = bounds(frame),
        tx = Math.floor(point.x / TILE),
        ty = Math.floor(point.y / TILE);
      if (tx < b.left || ty < b.top || tx > b.right || ty > b.bottom) return false;
      const target = destination(frame, point);
      if (!target) return false;
      route = {
        target,
        level: frame.level,
        bank: frame.map.tiles,
        lastTick: -1,
        lastX: frame.player.x,
        lastY: frame.player.y,
        retries: 0,
        stalled: 0,
        command: null
      };
      return replan(frame);
    }
    function directions(frame) {
      if (!route) return null;
      if (!usable(frame) || frame.level !== route.level || frame.map.tiles !== route.bank) {
        cancel();
        return null;
      }
      const p = frame.player;
      if (route.lastTick === frame.tick) return route.command;
      const mx = p.x - route.lastX,
        my = p.y - route.lastY;
      const moved = Math.abs(mx) + Math.abs(my) > 0.01;
      if (moved) {
        route.stalled = 0;
        route.retries = 0;
      } else if (route.command?.some(Boolean) && !p.stun) route.stalled++;
      route.lastTick = frame.tick;
      route.lastX = p.x;
      route.lastY = p.y;
      route.command = [0, 0];
      if (p.stun > 0) return route.command;
      const stateChanged = route.keys !== p.keys || (route.partial && route.version !== frame.map.version);
      const displaced = Math.max(Math.abs(mx), Math.abs(my)) > 3;
      if (stateChanged || displaced || route.stalled >= 4) {
        if (frame.tick - route.lastPlan < replanDelay) return route.command;
        if (route.stalled >= 4 && ++route.retries > 2) {
          cancel();
          return null;
        }
        if (!replan(frame)) return null;
      }
      const haste = frame.artifacts?.[1]?.active && frame.artifacts[1].mode === 0;
      const step = (p.attacking ? 0.5 : 1) * (haste ? 2 : 1);
      const tolerance = step / 2 + 0.001;
      while (route.index < route.path.length) {
        const point = route.path[route.index],
          x = point.x - p.x,
          y = point.y - p.y;
        const dx = Math.abs(x) > tolerance ? Math.sign(x) : 0,
          dy = Math.abs(y) > tolerance ? Math.sign(y) : 0;
        if (!dx && !dy) {
          route.index++;
          continue;
        }
        if (!clearStep(frame, route.target, dx * step, dy * step)) {
          if (frame.tick - route.lastPlan >= replanDelay) {
            if (++route.retries > 2) {
              cancel();
              return null;
            }
            if (!replan(frame)) return null;
          }
          return route.command;
        }
        route.command = [dx, dy];
        return route.command;
      }
      // Counter the previous step on butter so the native inertia term can settle.
      if (moved && step === 1) {
        let butter = false;
        for (let j = Math.floor(p.y / TILE); j <= Math.floor((p.y + p.h - 1) / TILE); j++)
          for (let i = Math.floor(p.x / TILE); i <= Math.floor((p.x + p.w - 1) / TILE); i++)
            butter ||= tile(frame.map, i, j) === 238;
        if (butter) {
          route.command = [-Math.sign(mx), -Math.sign(my)];
          return route.command;
        }
      }
      // A creature that initially cut off the destination may have moved while we approached.
      if (route.partial && frame.tick - route.lastPlan >= replanDelay && replan(frame)) return route.command;
      cancel();
      return null;
    }
    return { setTarget, directions, cancel };
  };
})();
