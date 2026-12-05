// The TIC-80 world framebuffer. All coordinates come from the same cartridge draw
// calls used by the 3D view, including camera offsets, shakes and held weapons.
(() => {
  const WIDTH = 240,
    HEIGHT = 136,
    TILE = 8;
  const hiddenMarkers = new Set([
    208, 224, 225, 226, 227, 228, 240, 241, 242, 243, 244, 245, 144, 197, 213, 176, 177
  ]);

  // Six rows per printable ASCII glyph, regular then small. TIC-80 0.70.6 config.tic,
  // copyright Vadim Grigoruk (MIT, see vendor/tic80-font.LICENSE).
  const font = Uint8Array.from(
    atob(
      'AAAAAAAAMDAwADAAUFAAAAAAUPhQ+FAAeKBwKPAAiBAgQIgAQKBokGgAIEAAAAAAECAgIBAAQCAgIEAAIKhwqCAAACBwIAAAAAAAYCBAAABwAAAAAAAAYGAACBAgQIAAcNjoyHAAMHAwMHgA8BhwwPgA+BgwmHAAMHDQ+BAA+MDwGPAAcMDwyHAA+BgwYMAAcMhwyHAAcMh4CHAAYGAAYGAAYGAAYCBAECBAIBAAAHAAcAAAQCAQIEAAeBgwADAAcKi4gHAAcMjI+MgA8MjwyPAAcMjAyHAA8MjIyPAA+MDwwPgA+MDwwMAAeMDYyHgAyMj4yMgAeDAwMHgA+BgY2HAAyNDg0MgAwMDAwPgA2Pj4qIgAyOj42MgAcMjIyHAA8MjI8MAAcMjIyHAI8MjI8MgAeOBwOPAAeDAwMDAAyMjIyHAAyMjIcCAAiKj4+NgAyMhwyMgAaGh4MDAA+DBgwPgAMCAgIDAAgEAgEAgAYCAgIGAAIFCIAAAAAAAAAHgAQCAAAAAAAHiYmHgAwPDIyPAAAHjg4HgAGHiYmHgAAHDY4HAAOGD4YGAAAHCY+BhwwPDIyMgAMAAwMDAAGAAYGJhwwMjwyMgAYGBgYDgAAND4qKgAAPDIyMgAAHDIyHAAAPDIyPDAAHiYmHgYAPDIwMAAAHjgOPAAYPhgYDgAAMjIyHAAAMjIcCAAAIio+NgAANhwcNgAAJiYeBhwAPgwYPgAMCBgIDAAICAgICAAYCAwIGAAAChQAAAAAAAAAAAAQEBAAEAAoKAAAAAAoOCg4KAAYMBgwEAAgCBAgCAAwMDgoGAAQEAAAAAAIEBAQCAAgEBAQIAAAKBAoAAAAEDgQAAAAAAAAECAAADgAAAAAAAAAEAAACBAgAAAYKCgoMAAQMBAQOAAwCBAgOAAwCBAIMAAoKDgICAA4IDAIMAAYIDgoOAA4CBAgIAA4KDgoOAA4KDgICAAAEAAQAAAAEAAQIAAIECAQCAAAOAA4AAAgEAgQIAA4CBAAEAAYKDggGAAQKDgoKAAwKDAoMAAYICAgGAAwKCgoMAA4IDAgOAA4IDAgIAAYIDgoGAAoKDgoKAA4EBAQOAAICAgoEAAoKDAoKAAgICAgOAA4OCgoKAAwKCgoKAAQKCgoEAAwKDAgIAAQKCg4GAAwKDgwKAAYIBAIMAA4EBAQEAAoKCgoGAAoKCgQEAAoKCg4OAAoKBAoKAAoKBAQEAA4CBAgOAAYEBAQGAAAIBAIAAAwEBAQMAAQKAAAAAAAAAAAOAAQCAAAAAAAMBgoOAAgMCgoMAAAGCAgGAAIGCgoGAAAGCgwGAAIEDgQEAAAGCg4CBAgMCgoKAAQABAQEAAIAAgIKBAgKDAwKAAwEBAQOAAAODgoKAAAMCgoKAAAECgoEAAAMCgoMCAAGCgoGAgAGCAgIAAAGDAYMAAQOBAQCAAAKCgoGAAAKCg4EAAAKCg4OAAAKBAQKAAAKCgYCBAAOBgwOAAYEDAQGAAQEAAQEAAwEBgQMAAAGDAAAAA'
    ),
    (ch) => ch.charCodeAt(0)
  );
  window.ticFontRows = font;

  // Equivalent to MadPhysicist.lua's redraw callback, for the foreground map only.
  function remap(id, x, y, frame) {
    const t = frame.tick;
    if (hiddenMarkers.has(id)) return frame.level === 7 ? 248 : 255;
    if (id === 16) return 16 + 16 * (Math.floor(t / 10) % 4);
    if (id === 80) return 80 + (Math.floor(t / 10) % 3);
    if (id === 171) return 171 + (Math.floor(t / 30) % 2);
    if (id === 113) return 113 + 16 * (Math.floor(t / 15) % 2);
    if (id === 128) return 128 - 16 * (Math.floor(t / 15) % 2);
    if (id === 229) return 232;
    if (id === 254) return y + 1 < HEIGHT ? frame.map.tiles[(y + 1) * WIDTH + x] : 0;
    return id;
  }

  // Sample the voxel game's ember vents at the centers of the cartridge pixels.
  const fract = (n) => n - Math.floor(n);
  function smoothstep(lo, hi, value) {
    const v = Math.min(1, Math.max(0, (value - lo) / (hi - lo)));
    return v * v * (3 - 2 * v);
  }
  function lavaHash(x, y, second = false) {
    const a = fract(x * .1031), b = fract(y * .1030), c = fract(x * .0973);
    const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    return second ? fract((a + c + 2 * d) * (b + d)) : fract((a + b + 2 * d) * (c + d));
  }
  function lavaNoise(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    const u = smoothstep(0, 1, fract(x)), v = smoothstep(0, 1, fract(y));
    const a = (1 - u) * lavaHash(i, j) + u * lavaHash(i + 1, j);
    const b = (1 - u) * lavaHash(i, j + 1) + u * lavaHash(i + 1, j + 1);
    return (1 - v) * a + v * b;
  }
  function emberInk(x, y, time, bank) {
    const u = (.92 * x - .39 * y) * .78, v = (.39 * x + .92 * y) * .78;
    const i = Math.floor(u) + 7, j = Math.floor(v) + 19;
    const seedX = lavaHash(i, j), seedY = lavaHash(i, j, true);
    const dx = fract(u) - (.36 + .28 * seedX), dy = (fract(v) - (.36 + .28 * seedY)) * 1.08;
    const age = fract(time * (.20 + .12 * seedX) + seedY), radius = .045 + .29 * age;
    const distance = Math.hypot(dx, dy);
    const dome = 1 - smoothstep(radius * .55, radius + .04, distance);
    const rim = 1 - smoothstep(.026, .074, Math.abs(distance - radius));
    const glint = 1 - smoothstep(.035, .13, Math.hypot(dx + .44 * radius, dy + .48 * radius));
    const pulse = smoothstep(.02, .24, age) * (1 - smoothstep(.57, .95, age));
    const bed = .26 + .31 * lavaNoise(x * 1.35 - .13 * time, y * 1.35 - .035 * time);
    const heat = bed + pulse * (.23 * dome + .42 * rim + .32 * glint) - .24 * (1 - smoothstep(.035, .22, bank));
    if (heat < .35) return 12;
    if (heat < .62) return 4;
    return heat < .86 ? 5 : 3;
  }

  window.createOriginalView = function createOriginalView(canvas, checkpointPad, useGameFloorArt = false) {
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d', { alpha: false });
    const image = ctx.createImageData(WIDTH, HEIGHT);
    const buffer = new Uint32Array(image.data.buffer);
    const paletteBytes = new Uint8Array(16 * 4);
    const { pixels, palette } = window.MadCartridge;
    palette.forEach((hex, index) => {
      const rgb = parseInt(hex.slice(1), 16);
      paletteBytes.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255], index * 4);
    });
    const colors = new Uint32Array(paletteBytes.buffer);

    function pixel(x, y, color) {
      if (x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT) buffer[y * WIDTH + x] = colors[color & 15];
    }
    function rect(x, y, w, h, color) {
      const left = Math.max(0, x),
        right = Math.min(WIDTH, x + w);
      if (left >= right) return;
      const rgba = colors[color & 15];
      for (let row = Math.max(0, y); row < Math.min(HEIGHT, y + h); row++) {
        buffer.fill(rgba, row * WIDTH + left, row * WIDTH + right);
      }
    }
    function tile(id, x, y, transparent, scale, flip) {
      const size = TILE * scale;
      if (id < 0 || id >= 512 || x >= WIDTH || x + size <= 0 || y >= HEIGHT || y + size <= 0) return;
      const start = id * 64;
      for (let py = 0; py < TILE; py++) {
        const row = y + py * scale;
        if (row >= HEIGHT || row + scale <= 0) continue;
        const src = start + (flip & 2 ? 7 - py : py) * TILE;
        for (let px = 0; px < TILE; px++) {
          const col = x + px * scale;
          if (col >= WIDTH || col + scale <= 0) continue;
          const c = pixels[src + (flip & 1 ? 7 - px : px)];
          if (c === transparent) continue;
          if (scale === 1) buffer[row * WIDTH + col] = colors[c];
          else rect(col, row, scale, scale, c);
        }
      }
    }
    function sprite(id, x, y, transparent = -1, scale = 1, flip = 0, rotation = 0, w = 1, h = 1) {
      // The cartridge uses horizontal and vertical flips. Every sprite call has rotation zero.
      for (let ty = 0; ty < h; ty++) {
        for (let tx = 0; tx < w; tx++) {
          const sourceX = flip & 1 ? w - 1 - tx : tx;
          const sourceY = flip & 2 ? h - 1 - ty : ty;
          tile(
            id + sourceX + sourceY * 16,
            x + tx * TILE * scale,
            y + ty * TILE * scale,
            transparent,
            scale,
            flip
          );
        }
      }
    }
    function floorId(frame, index) {
      if (index < 0) return 0;
      const tiles = frame.map.tiles;
      const id = tiles[index] === 254 ? (tiles[index + WIDTH] || 0) : tiles[index];
      return window.floorArtId(id);
    }
    function drawFloor(id, x, y, sx, sy, scale, frame) {
      const connected = (dx, dy) => floorId(frame, window.foregroundMapIndex(frame.level, x + dx, y + dy)) === id;
      const left = connected(-1, 0), right = connected(1, 0), top = connected(0, -1), bottom = connected(0, 1);
      if (id !== 16) tile(255, sx, sy, -1, scale, 0);
      const time = Math.floor(frame.tick / 5) / 12;
      const atlasX = ((x % WIDTH) + WIDTH) % WIDTH, atlasY = ((y % HEIGHT) + HEIGHT) % HEIGHT;
      for (let py = 0; py < TILE; py++) {
        for (let px = 0; px < TILE; px++) {
          const side = Math.min(left ? TILE : px, right ? TILE : 7 - px);
          const end = Math.min(top ? TILE : py, bottom ? TILE : 7 - py);
          if (id === 16) {
            const ink = emberInk(atlasX + (px + .5) / TILE, atlasY + (py + .5) / TILE, time, (Math.min(side, end) + .5) / TILE);
            rect(sx + px * scale, sy + py * scale, scale, scale, ink);
            continue;
          }
          if (Math.min(side, end) === 0 || side + end <= 2) continue;
          const gx = x * TILE + px, gy = y * TILE + py;
          let ink;
          if (id === 238) {
            const glint = gy % 7 === 2 && (gx + 5 * Math.floor(gy / 4)) % 19 < 3;
            ink = glint || (!top && py === 1) ? 15 : !bottom && py === 6 ? 5 : 3;
          } else {
            ink = (gx + 3 * gy) % 7 < 2 ? 12 : 2;
          }
          rect(sx + px * scale, sy + py * scale, scale, scale, ink);
        }
      }
      if (id !== 80) return;
      // The active rows of the two enemy-burn sprites form the three tufts of the cluster.
      const pose = Math.floor(frame.tick / 30) % 2;
      function tuft(u, v, w, h, phase) {
        const start = (210 + phase) * 64;
        for (let j = 0; j < h; j++) {
          const row = 3 + Math.floor((j + 0.5) * 4 / h);
          for (let i = 0; i < w; i++) {
            const ink = pixels[start + row * TILE + Math.floor((i + 0.5) * TILE / w)];
            if (ink) rect(sx + (u + i) * scale, sy + (v + j) * scale, scale, scale, ink);
          }
        }
      }
      tuft(1, 0, 6, 4, pose);
      tuft(0, 3, 4, 3, 1 - pose);
      tuft(4, 4, 4, 3, 1 - pose);
    }
    function map(args, frame) {
      const [mx, my, w, h, sx, sy, transparent, scale = 1] = args;
      const size = TILE * scale;
      // Only the foreground call supplies the ninth argument (the Lua redraw callback).
      const useRemap = args.length > 8;
      for (let row = 0; row < h; row++) {
        const y = (((my + row) % HEIGHT) + HEIGHT) % HEIGHT;
        for (let col = 0; col < w; col++) {
          const index = useRemap
            ? window.foregroundMapIndex(frame.level, mx + col, my + row)
            : y * WIDTH + (((mx + col) % WIDTH) + WIDTH) % WIDTH;
          if (index < 0) continue;
          const x = index % WIDTH, id = frame.map.tiles[index];
          if (useRemap && useGameFloorArt) {
            const material = floorId(frame, index);
            if (material === 16 || material === 80 || material === 238) {
              drawFloor(material, mx + col, my + row, sx + col * size, sy + row * size, scale, frame);
              continue;
            }
          }
          const quadrant = useRemap && checkpointPad ? checkpointPad.quadrant(frame.map.tiles, x, y, id) : -1;
          if (quadrant >= 0) {
            const pixels = checkpointPad.tiles[quadrant];
            for (let i = 0; i < 64; i++) {
              rect(sx + col * size + (i & 7) * scale, sy + row * size + (i >> 3) * scale, scale, scale, pixels[i]);
            }
            continue;
          }
          tile(
            useRemap ? remap(id, x, y, frame) : id,
            sx + col * size,
            sy + row * size,
            transparent,
            scale,
            0
          );
        }
      }
    }
    function line(x, y, x1, y1, c) {
      const dx = Math.abs(x1 - x),
        dy = Math.abs(y1 - y);
      const sx = x < x1 ? 1 : -1,
        sy = y < y1 ? 1 : -1;
      let err = Math.trunc((dx > dy ? dx : -dy) / 2);
      for (;;) {
        pixel(x, y, c);
        if (x === x1 && y === y1) break;
        const e = err;
        if (e > -dx) {
          err -= dy;
          x += sx;
        }
        if (e < dy) {
          err += dx;
          y += sy;
        }
      }
    }
    function circle(cx, cy, radius, c, fill) {
      let x = -radius,
        y = 0,
        error = 2 - 2 * radius;
      do {
        if (fill) {
          for (const [half, row] of [
            [-x, cy + y],
            [-x, cy - y],
            [y, cy + x],
            [y, cy - x]
          ])
            rect(cx - half, row, half * 2 + 1, 1, c);
        } else {
          pixel(cx - x, cy + y, c);
          pixel(cx - y, cy - x, c);
          pixel(cx + x, cy - y, c);
          pixel(cx + y, cy + x, c);
        }
        const prev = error;
        if (prev <= y) error += ++y * 2 + 1;
        if (prev > x || error > y) error += ++x * 2 + 1;
      } while (x < 0);
    }

    function print(value, x = 0, y = 0, color = 15, fixed = false, scale = 1, small = false) {
      const width = small ? 4 : 6;
      const startX = Math.trunc(x);
      let cursor = startX;
      y = Math.trunc(y);
      scale = Math.trunc(scale);
      color = Math.trunc(color);
      if (scale <= 0) return;
      for (const ch of String(value)) {
        if (ch === '\n') {
          cursor = startX;
          y += 6 * scale;
          continue;
        }
        const code = ch.charCodeAt(0);
        const offset = ((code >= 32 && code <= 126 ? code - 32 : 0) + (small ? 95 : 0)) * 6;
        let columns = 0;
        for (let row = 0; row < 6; row++) columns |= font[offset + row];
        let first = 0,
          end = width;
        // Lua treats even a numeric zero as true in the fixed-width argument.
        const proportional = fixed === false || fixed === null;
        if (proportional) {
          while (first < end && !(columns & (128 >> first))) first++;
          while (end > first && !(columns & (128 >> (end - 1)))) end--;
        }
        const origin = proportional ? cursor - first * scale : cursor + (8 - width) * (scale - 1);
        for (let row = 0; row < 6; row++) {
          const bits = font[offset + row];
          for (let col = first; col < end; col++) {
            if (bits & (128 >> col)) rect(origin + col * scale, y + row * scale, scale, scale, color);
          }
        }
        cursor += (proportional ? (columns ? end - first + 1 : width - 2) : width) * scale;
      }
    }

    function draw(frame) {
      buffer.fill(colors[0]);
      for (const command of frame.draws) {
        // The game HUD lives in HTML. Title, credits and fullscreen story screens
        // instead replay the complete cartridge draw list, including native text.
        if (!frame.nativeScreen && command.layer !== 'world') continue;
        if (command.op === 'print') {
          print(...command.args);
          continue;
        }
        const a = command.args.map(Math.trunc);
        switch (command.op) {
          case 'cls':
            buffer.fill(colors[a[0] & 15]);
            break;
          case 'map':
            map(a, frame);
            break;
          case 'spr':
            sprite(...a);
            break;
          case 'pix':
            pixel(...a);
            break;
          case 'line':
            line(...a);
            break;
          case 'rect':
            rect(...a);
            break;
          case 'rectb': {
            const [x, y, w, h, c] = a;
            rect(x, y, w, 1, c);
            rect(x, y + h - 1, w, 1, c);
            rect(x, y, 1, h, c);
            rect(x + w - 1, y, 1, h, c);
            break;
          }
          case 'circ':
            circle(...a, true);
            break;
          case 'circb':
            circle(...a, false);
            break;
        }
      }
      ctx.putImageData(image, 0, 0);
    }
    return { draw };
  };
})();
