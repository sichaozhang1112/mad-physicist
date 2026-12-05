// A pixel is 1/8 world unit. World +X/+Z follow the cartridge's map columns/rows.
(() => {
  'use strict';
  const T = window.THREE;
  const cart = window.MadCartridge;
  const palette = cart.palette.map((hex) => new T.Color(hex));
  const blanks = new Set([
    208, 224, 225, 226, 227, 228, 240, 241, 242, 243, 244, 245, 144, 197, 213, 176, 177
  ]);
  const conduits = new Set([
    70, 71, 85, 98, 99, 100, 101, 114, 115, 116, 117, 118, 119, 149, 150, 153, 154, 155, 156, 157
  ]);
  const heatEmitters = new Set([16, 80, 166, 182]);
  const mapWidth = 240;
  const unit = 1 / 8;
  const baseY = -0.68;

  function tileAt(map, x, z, level) {
    const index = window.foregroundMapIndex(level, x + map.x, z + map.y);
    if (index < 0) return 0;
    const raw = map.tiles[index];
    if (blanks.has(raw)) return level === 7 ? 248 : 255;
    if (raw === 229) return 232;
    // The start marker's own mget() is a clipped read, including along the last global row.
    const floor = raw === 254 ? (map.tiles[index + mapWidth] ?? 0) : raw;
    return window.floorArtId(floor);
  }

  // These groups follow the silhouettes painted on the cartridge's metal tile sheet.
  // In particular the black hatching is ink along a deck edge, not a wall that should hide a room.
  const inkEdges = new Set([4, 20, 44, 93, 94, 95]);
  // These painted panel/vent IDs are passable in the cartridge, even next to solid controls.
  const deckPanels = new Set([37, 84, 133, 190]);
  const floorStrips = new Set([164, 166, 180, 182]);
  const perforatedRims = new Set([6, 7, 24, 25, 26, 40, 41, 42, 68, 69]);
  const coamings = new Set([
    22, 23, 27, 43, 56, 57, 59, 72, 73, 78, 79, 86, 109, 110, 111, 120, 121, 122, 125, 126, 127, 133, 139
  ]);
  const controls = new Set([37, 38, 39, 54, 55, 106, 107, 142, 143]);
  const piers = new Set([63, 83, 138, 140, 141]);
  const windowTiles = new Set([8, 9, 10, 11, 12, 74, 75, 76, 77, 84, 92, 108, 123, 124]);
  const isLockedDoor = (id) => id === 165 || id === 181;
  const isElectricBarrier = (id) => id === 113 || id === 128;
  function elevation(id) {
    if (inkEdges.has(id) || deckPanels.has(id) || id === 16 || id === 178 || id === 179) return 0;
    if (conduits.has(id)) return [118, 119, 155].includes(id) ? -0.1 : -0.3;
    if (isLockedDoor(id)) return 2.9;
    if (id === 148) return 3.28;
    if (piers.has(id)) return 2.68;
    if (windowTiles.has(id)) return 1.64;
    if (controls.has(id)) return 1.18;
    if (perforatedRims.has(id)) return 0.36;
    if (coamings.has(id)) return 0.62;
    if (id === 209 || isElectricBarrier(id)) return 0.045;
    if (id === 17) return 1.08;
    if (id === 131 || id === 132) return 1.26;
    if (id === 152) return 0.68;
    if (id === 145) return 1.35;
    if (floorStrips.has(id)) return 0.025;
    if (id < 160 && id % 16 >= 6) return 0.98;
    return 0;
  }

  function atlasTexture() {
    const rgba = cart.palette.map((hex) => [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
      255
    ]);
    const data = new Uint8Array(128 * 128 * 4);
    const electricInk = {
      4: [55, 147, 223, 255],
      13: [95, 119, 143, 255],
      14: [146, 177, 200, 255],
      15: [210, 242, 255, 255]
    };
    const panelFloors = new Set([
      2, 3, 19, 34, 35, 36, 50, 51, 52, 53, 65, 66, 67, 239, 246, 247, 248, 249, 250, 255
    ]);
    const mint = { 13: [144, 160, 156, 255], 14: [169, 187, 178, 255], 15: [186, 201, 191, 255] };
    function copy(target, source) {
      const x0 = (target % 16) * 8,
        y0 = (target >> 4) * 8;
      const art = cart.pixels.subarray(source * 64, source * 64 + 64);
      const hatch = art.includes(0) && art.includes(10) && !art.includes(14) && !art.includes(15);
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const c = art[y * 8 + x];
          const paint =
            c === 1
              ? rgba[0]
              : (isElectricBarrier(target) && electricInk[c]) ||
                (panelFloors.has(source) && mint[c]) ||
                (hatch && c === 0 ? [42, 54, 64, 255] : rgba[c]);
          data.set(paint, ((127 - y - y0) * 128 + x + x0) * 4);
        }
    }
    for (let i = 0; i < 256; i++) copy(i, i);
    // Hidden spawn markers free these atlas slots for the four pad quadrants.
    for (const [q, pixels] of window.checkpointPad.tiles.entries()) {
      for (const [i, color] of pixels.entries()) {
        data.set(rgba[color], ((15 - (i >> 3)) * 128 + q * 8 + (i & 7)) * 4);
      }
    }
    const texture = new T.DataTexture(data, 128, 128, T.RGBAFormat);
    texture.colorSpace = T.SRGBColorSpace;
    texture.magFilter = texture.minFilter = T.NearestFilter;
    texture.needsUpdate = true;
    let last = -1;
    return {
      texture,
      animate(tick) {
        const phase = Math.floor(tick / 10) + ':' + Math.floor(tick / 15);
        if (phase === last) return;
        last = phase;
        copy(80, 80 + (Math.floor(tick / 10) % 3));
        copy(171, 171 + (Math.floor(tick / 30) % 2));
        copy(113, 113 + 16 * (Math.floor(tick / 15) % 2));
        copy(128, 128 - 16 * (Math.floor(tick / 15) % 2));
        texture.needsUpdate = true;
      }
    };
  }

  // Keep the exact keyed window openings, braces and conduit silhouettes down to one TIC pixel.
  function makeStamp(id, variant = 0) {
    const mask = new Uint8Array(64),
      height = new Float32Array(64),
      rects = [];
    const base = elevation(id),
      art = cart.pixels.subarray(id * 64, id * 64 + 64);
    for (let i = 0; i < 64; i++) {
      const c = art[i];
      let emboss = 0;
      if (base > 0.35 && id !== 17 && !art.includes(0)) {
        if (c === 15) emboss = 0.052;
        if (c === 14) emboss = 0.028;
        if (c === 10 || c === 11) emboss = -0.054;
      }
      const px = i % 8,
        pz = i >> 3;
      if (id === 209) {
        // The dark atlas pixels stay visible on the deck, including through the gaps in the guard.
        const along = variant ? pz : px,
          across = variant ? px : pz;
        const slat = art[3 * 8 + along] !== 2;
        height[i] = slat && (across === 3 || across === 4) ? 0.93 : c === 2 ? 0 : 0.075;
      } else if (isElectricBarrier(id)) {
        const along = id === 113 ? pz : px,
          across = id === 113 ? px : pz;
        const terminal = (variant & 1 && along <= 2) || (variant & 2 && along >= 5);
        height[i] = terminal && across >= 2 && across <= 5 ? 1.17 : c === 4 ? 0.075 : 0.045;
      } else if (floorStrips.has(id)) {
        // Keep the deck beneath the elemental effect below the soles.
        height[i] = c === 14 ? 0 : c === 5 || c === 15 ? base : 0.012;
      } else if (conduits.has(id)) {
        let radius = 3;
        for (let d = 1; d <= 2; d++) {
          const outside = [
            [px - d, pz],
            [px + d, pz],
            [px, pz - d],
            [px, pz + d]
          ].some(([ix, iz]) => ix >= 0 && ix < 8 && iz >= 0 && iz < 8 && art[iz * 8 + ix] === 1);
          if (outside) {
            radius = d;
            break;
          }
        }
        height[i] = base + (radius - 2) * 0.08;
      } else height[i] = base + emboss;
    }
    for (let i = 0; i < 64; i++) mask[i] = id === 80 || id === 238 || cart.pixels[id * 64 + i] !== 1;
    const used = new Uint8Array(64);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        if (!mask[y * 8 + x] || used[y * 8 + x]) continue;
        let w = 1,
          h = 1;
        while (
          x + w < 8 &&
          mask[y * 8 + x + w] &&
          height[y * 8 + x + w] === height[y * 8 + x] &&
          !used[y * 8 + x + w]
        )
          w++;
        outer: while (y + h < 8) {
          for (let k = 0; k < w; k++)
            if (
              !mask[(y + h) * 8 + x + k] ||
              height[(y + h) * 8 + x + k] !== height[y * 8 + x] ||
              used[(y + h) * 8 + x + k]
            )
              break outer;
          h++;
        }
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used[(y + j) * 8 + x + i] = 1;
        rects.push([x, y, w, h, height[y * 8 + x]]);
      }
    return { mask, rects, height };
  }
  const stamps = Array.from({ length: 256 }, (_, id) => makeStamp(id));
  const fenceStamps = [stamps[209], makeStamp(209, 1)];
  const coilStamps = new Map([113, 128].map((id) => [id, [0, 1, 2, 3].map((v) => makeStamp(id, v))]));

  const floorFixtures = new Set([16, 80, 164, 166, 171, 180, 182, 238]);
  const raisedFixtures = new Set([17, 113, 128, 131, 132, 145, 165, 181, 209]);
  function fixtureRole(id, quadrant) {
    if (raisedFixtures.has(id)) return 2;
    return Number(floorFixtures.has(id) || id === 231 || quadrant >= 0);
  }

  // Lava occupies 1–256. Each liquid below reserves another 256 neighbour masks.
  const iceSurfaceCode = 258;
  const butterSurfaceCode = 259, waterSurfaceCode = 515, burningSurfaceCode = 771;
  const shoreNeighbours = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ];
  function shoreMask(map, x, z, level, id) {
    let mask = 0;
    for (let i = 0; i < shoreNeighbours.length; i++) {
      const [dx, dz] = shoreNeighbours[i];
      if (tileAt(map, x + dx, z + dz, level) !== id) mask |= 1 << i;
    }
    return mask;
  }

  function doorRun(map, level, x, z, id) {
    const dx = id === 181 ? 1 : 0,
      dz = 1 - dx,
      limit = dx ? 240 : 136;
    let before = 0,
      after = 0;
    while (before < limit && tileAt(map, x - (before + 1) * dx, z - (before + 1) * dz, level) === id)
      before++;
    while (after < limit && tileAt(map, x + (after + 1) * dx, z + (after + 1) * dz, level) === id) after++;
    return { x: x - before * dx, z: z - before * dz, length: before + after + 1, id };
  }

  const metal = [0.56, 0.69, 0.72],
    bright = [1.05, 1.25, 1.24],
    gunmetal = [0.24, 0.34, 0.39];
  const dark = [0.065, 0.11, 0.14],
    ink = [0.024, 0.039, 0.049],
    amber = [5.25, 2.15, 0.24];
  const brass = [2.1, 1.05, 0.24],
    rust = [0.7, 0.32, 0.14];

  function doorRoller(triangle, x0, x1, y, r, color, crown, underside) {
    const corners = Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 4;
      return [y + Math.cos(a) * r, Math.sin(a) * r];
    });
    for (let i = 0; i < 8; i++) {
      const [h, z] = corners[i],
        [k, v] = corners[(i + 1) % 8];
      const mid = ((i + 1) * Math.PI) / 4,
        n = [0, Math.cos(mid), Math.sin(mid)];
      const a = [x0, h, z],
        b = [x1, h, z],
        c = [x1, k, v],
        d = [x0, k, v];
      const pigment = i === 0 || i === 7 ? crown : i === 3 || i === 4 ? underside : color;
      triangle(a, c, b, n, pigment);
      triangle(a, d, c, n, pigment);
      triangle([x0, y, 0], d, a, [-1, 0, 0], dark);
      triangle([x1, y, 0], b, c, [1, 0, 0], metal);
    }
  }

  // A panel is authored in the plane of the opening. Embossed polygons appear on both faces,
  // so a door keeps the same construction on either native axis and from either approach.
  function sculptFreightDoor(run, material, featureLayer) {
    const group = new T.Group(),
      parts = [],
      half = run.length / 2;
    const alongZ = run.id === 165;
    group.name = 'keyed-door-freight';
    group.position.set(run.x + (alongZ ? 0.5 : half), 0, run.z + (alongZ ? half : 0.5));
    if (alongZ) group.rotation.y = -Math.PI / 2;
    const polar = (x, y, r, a) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
    const smooth = (n) => {
      const t = Math.max(0, Math.min(1, n));
      return t * t * (3 - 2 * t);
    };
    const late = (p) => smooth((p - 0.68) / 0.32);

    function part(name, paint, move) {
      const vertices = [],
        normals = [],
        colors = [];
      function triangle(a, b, c, n, color) {
        vertices.push(...a, ...b, ...c);
        normals.push(...n, ...n, ...n);
        colors.push(...color, ...color, ...color);
      }
      function prism(points, depth, front, edge = gunmetal) {
        // Triangulate the cargo plates and their embossed details.
        const contour = points.map(([x, y]) => new T.Vector2(x, y));
        if (T.ShapeUtils.isClockWise(contour)) contour.reverse();
        const face = (v, z) => [v.x, v.y, z],
          f = depth * 0.5,
          back = -f;
        for (const [a, b, c] of T.ShapeUtils.triangulateShape(contour, [])) {
          triangle(face(contour[a], f), face(contour[b], f), face(contour[c], f), [0, 0, 1], front);
          triangle(face(contour[c], back), face(contour[b], back), face(contour[a], back), [0, 0, -1], front);
        }
        for (let i = 0; i < contour.length; i++) {
          const a = contour[i],
            b = contour[(i + 1) % contour.length],
            dx = b.x - a.x,
            dy = b.y - a.y;
          const len = Math.hypot(dx, dy);
          if (!len) continue;
          const n = [dy / len, -dx / len, 0],
            ab = face(a, back),
            af = face(a, f),
            bb = face(b, back),
            bf = face(b, f);
          triangle(ab, bb, bf, n, edge);
          triangle(ab, bf, af, n, edge);
        }
      }
      function box(x0, y0, x1, y1, depth, front, edge) {
        prism(
          [
            [x0, y0],
            [x1, y0],
            [x1, y1],
            [x0, y1]
          ],
          depth,
          front,
          edge
        );
      }
      function disk(x, y, r, sides, depth, color, edge) {
        prism(
          Array.from({ length: sides }, (_, i) => polar(x, y, r, ((i + 0.5) * 2 * Math.PI) / sides)),
          depth,
          color,
          edge
        );
      }
      // Bold keyway rather than a floating HUD badge.
      function keyway(x, y, r, depth) {
        disk(x, y, r, 8, depth, dark, metal);
        disk(x, y, r * 0.83, 8, depth + 0.025, amber, brass);
        disk(x, y + r * 0.13, r * 0.29, 8, depth + 0.042, ink, dark);
        prism(
          [
            [x - r * 0.12, y + 0.02 * r],
            [x + r * 0.12, y + 0.02 * r],
            [x + r * 0.23, y - r * 0.49],
            [x - r * 0.23, y - r * 0.49]
          ],
          depth + 0.048,
          ink,
          dark
        );
      }
      paint({ prism, box, keyway, roller: (a, b, y, r, c) => doorRoller(triangle, a, b, y, r, c, amber, rust) });
      const g = new T.BufferGeometry(),
        positions = new T.Float32BufferAttribute(vertices, 3);
      g.setAttribute('position', positions);
      g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      const uv = new Float32Array(positions.count * 2);
      const whiteU = (15 * 8 + 1.5) / 128,
        whiteV = 1 - (15 * 8 + 1.5) / 128;
      for (let i = 0; i < positions.count; i++) {
        uv[2 * i] = whiteU;
        uv[2 * i + 1] = whiteV;
      }
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.setAttribute('fixture', new T.BufferAttribute(new Float32Array(positions.count).fill(2), 1));
      g.setAttribute('pane', new T.BufferAttribute(new Float32Array(positions.count), 1));
      g.setAttribute('shore', new T.BufferAttribute(new Float32Array(positions.count), 1));
      g.computeBoundingSphere();
      const mesh = new T.Mesh(g, material);
      mesh.frustumCulled = false;
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.layers.enable(featureLayer);
      group.add(mesh);
      const original = new Float32Array(positions.array);
      parts.push({
        mesh,
        move(p) {
          let lowX = Infinity,
            highX = -Infinity,
            lowY = Infinity,
            highY = -Infinity;
          for (let i = 0; i < positions.count; i++) {
            const k = 3 * i,
              x = original[k],
              y = original[k + 1];
            const [u, v] = move(x, y, p);
            positions.array[k] = u;
            positions.array[k + 1] = v;
            lowX = Math.min(lowX, u);
            highX = Math.max(highX, u);
            lowY = Math.min(lowY, v);
            highY = Math.max(highY, v);
          }
          mesh.visible = highX - lowX > 0.012 && highY - lowY > 0.012;
          positions.needsUpdate = true;
        }
      });
    }

    // Individual corrugated freight slats rise into a faceted roller housing.
    const stop = 2.42;
    for (let i = 0; i < 5; i++) {
      const y = 0.07 + i * 0.47;
      part(
        'lift slat ' + i,
        ({ box, prism, keyway }) => {
          box(-half + 0.12, y, half - 0.12, y + 0.43, 0.46, i % 2 ? metal : gunmetal, dark);
          box(-half + 0.16, y + 0.3, half - 0.16, y + 0.42, 0.67, i === 0 ? amber : bright, metal);
          if (i === 0) {
            const n = Math.max(3, Math.round((run.length - 0.4) / 0.6)),
              step = (run.length - 0.4) / n;
            box(-half + 0.16, y + 0.02, half - 0.16, y + 0.29, 0.7, brass, rust);
            for (let j = 0; j < n; j++) {
              const x = -half + 0.2 + j * step;
              prism(
                [
                  [x, y + 0.03],
                  [x + step * 0.36, y + 0.03],
                  [x + step * 0.72, y + 0.28],
                  [x + step * 0.36, y + 0.28]
                ],
                0.73,
                ink,
                dark
              );
            }
          }
          if (i === 1 || i === 3)
            for (const side of [-1, 1]) {
              const x = side * half * 0.6;
              box(x - 0.12, y + 0.025, x + 0.12, y + 0.29, 0.69, gunmetal, dark);
            }
          if (i === 2) keyway(0, y + 0.21, 0.41, 0.75);
        },
        (x, y, p) => [x, Math.min(stop, y + (stop + 0.1) * smooth(p / 0.8))]
      );
    }
    for (const side of [-1, 1]) {
      part(
        'roller and guide ' + side,
        ({ box, roller }) => {
          const lo = side < 0 ? -half : 0,
            hi = side < 0 ? 0 : half;
          box(lo, 2.4, hi, 2.58, 0.91, dark, metal);
          roller(lo, hi, 2.79, 0.4, brass);
          const collar = side * half * 0.62;
          roller(collar - 0.095, collar + 0.095, 2.79, 0.46, gunmetal);
          const outer = side * half;
          const u0 = Math.min(outer, outer - side * 0.17),
            u1 = Math.max(outer, outer - side * 0.17);
          box(u0, 0.08, u1, 2.45, 0.69, gunmetal, metal);
          box(u0, 2.48, u1, 3.08, 0.96, amber, brass);
        },
        (x, y, p) => [Math.max(-half, Math.min(half, x + side * (half + 0.1) * late(p))), y]
      );
    }
    return {
      group,
      open(t) {
        const p = smooth(t);
        for (const item of parts) item.move(p);
      },
      dispose() {
        for (const item of parts) item.mesh.geometry.dispose();
        group.removeFromParent();
      }
    };
  }

  // Use the exit's atlas cell so a gate seen across a room boundary keeps its own facing.
  // Most corridors enter from the west. Rooms 5 and 10 enter from the east,
  // 9 from the south, and 14 and 16 from the north.
  const checkpointFacing = new Map([
    [61 * mapWidth + 60, Math.PI / 2],
    [93 * mapWidth + 40, Math.PI / 2],
    [108 * mapWidth + 85, 0],
    [70 * mapWidth + 111, Math.PI],
    [70 * mapWidth + 164, Math.PI]
  ]);
  const palacePortalFrames = [460, 462, 428];

  function buildChunk(map, level, cx, cz, material) {
    const checkpoints = [], gateRuns = [], elementCells = [],
      fixtures = [];
    let currentFixture = 0,
      hasFixtures = false;
    const positions = [],
      colors = [],
      normals = [],
      panes = [],
      shores = [],
      uv = [],
      indices = [];
    // Tint is in linear light. Large uninterrupted faces share the same albedo.
    const quad = (corners, normal, tex, tints, pane = false, shore = 0) => {
      const i = positions.length / 3;
      positions.push(...corners);
      uv.push(...tex);
      for (let j = 0; j < 4; j++) {
        normals.push(...normal);
        panes.push(pane ? 1 : 0);
        shores.push(shore);
        fixtures.push(currentFixture);
        const c = tints[j];
        colors.push(c[0], c[1], c[2]);
      }
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    const constant = (c) => [c, c, c, c];
    function tileUV(id, px, pz, w, d) {
      const u = ((id % 16) * 8 + px) / 128, v = 1 - ((id >> 4) * 8 + pz) / 128;
      return [u, v, u, v - d / 128, u + w / 128, v - d / 128, u + w / 128, v];
    }
    const topShade = (id, h) => {
      if (h > 0) return id === 17 ? [0.95, 1.03, 1.13] : [0.86, 0.94, 1.02];
      if (h < 0) return [0.64, 0.77, 0.88];
      // The cart floor's dither is the material: keep its palette midtones behind the actors.
      return [0.87, 0.91, 0.93];
    };
    // Resolve only true assemblies from neighbours: a porthole bay, a joined grate or the
    // terminals of a coil run. Ordinary floor-facing walls keep the profile of their own material.
    const cells = new Map();
    function cell(tx, tz) {
      const index = (tz - cz * 8 + 1) * 12 + tx - cx * 8 + 1;
      if (cells.has(index)) return cells.get(index);
      const id = tileAt(map, tx, tz, level);
      let stamp = stamps[id],
        alongZ = false,
        offset = 0;
      if (isLockedDoor(id) || id === 178 || id === 179) {
        // Every doorway adjoins ordinary deck. Lua also changes its open marking to tile 255
        // when crossed. Use that floor throughout the freight door animation, only in 3D.
        stamp = stamps[255];
      } else if (id === 209) {
        const joint = (x, z) => {
          const neighbor = tileAt(map, x, z, level);
          return neighbor === 209 ? 5 : elevation(neighbor) > 0.35 ? 1 : 0;
        };
        alongZ = joint(tx, tz - 1) + joint(tx, tz + 1) > joint(tx - 1, tz) + joint(tx + 1, tz);
        stamp = fenceStamps[+alongZ];
      } else if (isElectricBarrier(id)) {
        alongZ = id === 113;
        const dx = alongZ ? 0 : 1,
          dz = alongZ ? 1 : 0;
        const terminals =
          Number(tileAt(map, tx - dx, tz - dz, level) !== id) +
          2 * Number(tileAt(map, tx + dx, tz + dz, level) !== id);
        stamp = coilStamps.get(id)[terminals];
      } else if ((controls.has(id) && !deckPanels.has(id)) || id === 60 || id === 61 || id === 62) {
        // The painted windows are on the north wall of a TIC room. The inner sill rises
        // at their exact columns while neighbouring metal panels remain low.
        const floor = tileAt(map, tx, tz + 1, level);
        if (
          floor !== 0 &&
          elevation(floor) <= 0.15 &&
          [1, 2].some((d) => windowTiles.has(tileAt(map, tx, tz - d, level)))
        )
          offset = 1.78 - elevation(id);
      }
      const info = { id, stamp, offset, alongZ };
      cells.set(index, info);
      return info;
    }
    const sample = (px, pz) => {
      const info = cell(Math.floor(px / 8), Math.floor(pz / 8));
      const i = (((pz % 8) + 8) % 8) * 8 + (((px % 8) + 8) % 8);
      return info.stamp.mask[i] ? info.stamp.height[i] + info.offset : baseY;
    };
    const wallWhite = 255;
    const whiteUv = [((wallWhite % 16) * 8 + 1.5) / 128, 1 - ((wallWhite >> 4) * 8 + 1.5) / 128];
    const flatUV = [...whiteUv, ...whiteUv, ...whiteUv, ...whiteUv];

    // A four-sided bar or an angular electrical discharge. All four faces stay inside its source cell.
    function beam(x, z, alongZ, a, ya, b, yb, radius, color, texture = flatUV) {
      const point = (at, height, side) =>
        alongZ ? [x + 0.5 + side, height, z + at] : [x + at, height, z + 0.5 + side];
      const ring = [
        [-radius, 0],
        [0, radius * 0.62],
        [radius, 0],
        [0, -radius * 0.62]
      ];
      for (let j = 0; j < 4; j++) {
        const [s0, q0] = ring[j],
          [s1, q1] = ring[(j + 1) % 4];
        const face = [
          point(a, ya + q0, s0),
          point(b, yb + q0, s0),
          point(b, yb + q1, s1),
          point(a, ya + q1, s1)
        ];
        if (!alongZ) face.reverse();
        const side = -(b - a) * (q1 - q0),
          up = (b - a) * (s1 - s0),
          along = -(yb - ya) * (s1 - s0);
        const length = Math.hypot(side, up, along);
        const normal = (alongZ ? [side, up, along] : [along, up, side]).map(
          (component) => component / length
        );
        quad(face.flat(), normal, texture, constant(color));
      }
    }

    // The cartridge erases a retracted leaf. Its original footprint still locates the fixed frame.
    function thermalDoorFrame(x, z, strip, closed) {
      const alongZ = strip === 164 || strip === 182;
      const ice = strip === 164 || strip === 180;
      const dx = alongZ ? 0 : 1, dz = alongZ ? 1 : 0;
      const original = (step) => cart.map[window.foregroundMapIndex(level, map.x + x + dx * step, map.y + z + dz * step)];
      const lamp = ice ? [0.43, 1.55, 1.95] : amber;
      const point = (u, y, v) => alongZ ? [x + 0.5 - v, y, z + u] : [x + u, y, z + 0.5 + v];
      const direction = (u, y, v) => alongZ ? [-v, y, u] : [u, y, v];
      function triangle(a, b, c, n, color) {
        quad([a, b, c, c].flatMap((v) => point(...v)), direction(...n), flatUV, constant(color));
      }
      function block(a, b, low, high, width, tint) {
        const corners = [
          point(a, low, -width), point(b, low, -width), point(b, high, -width), point(a, high, -width),
          point(a, low, width), point(b, low, width), point(b, high, width), point(a, high, width)
        ];
        function face(order, u, y, v) {
          quad(order.flatMap((i) => corners[i]), direction(u, y, v), flatUV, constant(tint));
        }
        face([0, 3, 2, 1], 0, 0, -1);
        face([4, 5, 6, 7], 0, 0, 1);
        face([0, 4, 7, 3], -1, 0, 0);
        face([1, 2, 6, 5], 1, 0, 0);
        face([3, 7, 6, 2], 0, 1, 0);
        face([0, 1, 5, 4], 0, -1, 0);
      }
      block(0, 1, 2.28, 2.4, 0.29, dark);
      doorRoller(triangle, 0, 1, 2.54, 0.23, metal, bright, gunmetal);
      if (original(-1) === strip && original(1) === strip && (alongZ ? z : x) % 3 === 0) {
        doorRoller(triangle, 0.42, 0.58, 2.54, 0.265, gunmetal, metal, dark);
      }
      for (const end of [-1, 1]) {
        if (original(end) === strip) continue;
        const a = end < 0 ? 0 : 0.76;
        block(a, a + 0.24, 0.02, 2.44, 0.27, gunmetal);
        block(a, a + 0.24, 0.1, 0.4, 0.32, metal);
        doorRoller(triangle, a, a + 0.24, 2.54, 0.31, gunmetal, metal, dark);
        const edge = end < 0 ? 0 : 1;
        block(edge - 0.055, edge + 0.055, 1.55, 2.14, 0.21, dark);
        block(edge - 0.065, edge + 0.065, 1.78, 1.97, 0.14, lamp);
        block(edge - 0.04, edge + 0.04, 0.42, 0.53, 0.26, metal);
      }
      if (!closed) return;

      // Freight slats enclose a furnace or an ice window on either face of the sliding leaf.
      for (const y of [1.53, 1.91]) {
        block(0, 1, y, y + 0.36, 0.14, gunmetal);
        block(0.015, 0.985, y + 0.21, y + 0.32, 0.18, metal);
      }
      block(0, 1, 0.04, 0.26, 0.24, dark);
      block(0.02, 0.98, 0.17, 0.26, 0.26, metal);
      block(0.92, 1, 0.26, 1.54, 0.2, gunmetal);
      block(0, 1, 1.41, 1.54, 0.22, metal);
    }

    function discharge(x, z, id, alongZ) {
      // Sample an animated pixel from the original two-phase coil texture for the brighter core.
      const artX = (id % 16) * 8,
        artZ = (id >> 4) * 8;
      const u = (artX + (alongZ ? 1.5 : 2.5)) / 128,
        v = 1 - (artZ + (alongZ ? 2.5 : 1.5)) / 128;
      const pulse = [u, v, u, v, u, v, u, v];
      for (const base of [0.54, 1.0]) {
        const main = base === 1.0;
        const path = main
          ? [
              [0, 0],
              [0.16, 0],
              [0.34, 0.24],
              [0.5, -0.17],
              [0.69, 0.15],
              [0.85, 0],
              [1, 0]
            ]
          : [
              [0, 0],
              [0.21, 0],
              [0.42, -0.07],
              [0.65, 0.1],
              [0.78, 0],
              [1, 0]
            ];
        for (let j = 1; j < path.length; j++) {
          const [a, h0] = path[j - 1],
            [b, h1] = path[j];
          beam(x, z, alongZ, a, base + h0, b, base + h1, main ? 0.105 : 0.074, [0.22, 1.06, 2.2]);
          beam(
            x,
            z,
            alongZ,
            a,
            base + 0.04 + h0,
            b,
            base + 0.04 + h1,
            main ? 0.064 : 0.04,
            [1.45, 1.85, 2.2],
            pulse
          );
        }
      }
    }

    for (let z = cz * 8; z < cz * 8 + 8; z++)
      for (let x = cx * 8; x < cx * 8 + 8; x++) {
        const { id, stamp: st, offset, alongZ } = cell(x, z);
        if (!st.rects.length) continue;
        const doorway = isLockedDoor(id) || id === 178 || id === 179;
        const quadrant = window.checkpointPad.quadrant(map.tiles, x + map.x, z + map.y, id);
        if (quadrant === 0) {
          const cell = window.foregroundMapIndex(level, x + map.x, z + map.y);
          checkpoints.push({ x: x + 1, z: z + 1, facing: checkpointFacing.get(cell) ?? -Math.PI / 2 });
        }
        currentFixture = doorway ? 0 : fixtureRole(id, quadrant);
        if (currentFixture) hasFixtures = true;
        let shore = 0;
        if (id === 16 || id === 171 || id === 238 || id === 80) {
          const base = id === 16 ? 1 : id === 171 ? waterSurfaceCode : id === 80 ? burningSurfaceCode : butterSurfaceCode;
          shore = base + shoreMask(map, x, z, level, id);
        } else if (id === 17) shore = iceSurfaceCode;
        const surface = quadrant >= 0 ? 224 + quadrant : doorway || id === 80 || id === 238 || id === 171 ? 255 : id;
        for (const [px, pz, w, d, capHeight] of st.rects) {
          const h = capHeight + offset;
          const x0 = x + px * unit,
            z0 = z + pz * unit,
            x1 = x0 + w * unit,
            z1 = z0 + d * unit;
          if (id === 17 || id === 148 || piers.has(id)) {
            // The cutaway can see down inside a pier. Continue the deck under its solid pixels.
            const deck = level === 7 ? 248 : 255;
            quad(
              [x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0],
              [0, 1, 0],
              tileUV(deck, px, pz, w, d),
              constant(topShade(deck, 0))
            );
          }
          const tint =
            id === 209 && h > 0.5
              ? [1.27, 1.43, 1.47]
              : isElectricBarrier(id) && h > 1
                ? [1.15, 1.38, 1.53]
                : topShade(id, h);
          const tints = constant(tint);
          // Contact shading lives on the same floor rectangle; it never changes a grid cell.
          if (h === 0) {
            const west = elevation(tileAt(map, x - 1, z, level)) > 0.36;
            const north = elevation(tileAt(map, x, z - 1, level)) > 0.36;
            for (let j = 0; j < 4; j++) {
              const v = (north && [0, 3].includes(j) ? 0.83 : 1) * (west && [0, 1].includes(j) ? 0.9 : 1);
              tints[j] = tint.map((c) => c * v);
            }
          }
          quad(
            [x0, h, z0, x0, h, z1, x1, h, z1, x1, h, z0],
            [0, 1, 0],
            tileUV(surface, px, pz, w, d),
            tints,
            false,
            shore
          );

          // Only exposed walls are meshed. Pixel-shaped voids in a window become actual apertures.
          for (const [dx, dz, span, startX, startZ] of [
            [0, -1, w, px, pz],
            [-1, 0, d, px, pz],
            [1, 0, d, px + w - 1, pz],
            [0, 1, w, px, pz + d - 1]
          ]) {
            let a = 0;
            while (a < span) {
              const sx = x * 8 + startX + (dx === 0 ? a : 0),
                sz = z * 8 + startZ + (dz === 0 ? a : 0);
              const low = sample(sx + dx, sz + dz);
              let run = 1;
              while (
                a + run < span &&
                low === sample(sx + dx + (dx === 0 ? run : 0), sz + dz + (dz === 0 ? run : 0))
              )
                run++;
              if (low < h - 0.001) {
                let ax = sx * unit + (dx > 0 ? unit : 0),
                  az = sz * unit + (dz > 0 ? unit : 0);
                let bx = ax + (dx === 0 ? run * unit : 0),
                  bz = az + (dz === 0 ? run * unit : 0);
                if (dx < 0 || dz > 0) {
                  [ax, bx] = [bx, ax];
                  [az, bz] = [bz, az];
                }
                const normal = [dx, 0, dz];
                const tileStart = dx === 0 ? x : z;
                const cut = (t) => {
                  const u = (dx === 0 ? ax + (bx - ax) * t : az + (bz - az) * t) - tileStart;
                  return Math.min(1, Math.max(0, Math.min(u, 1 - u) * 8));
                };
                // The middle of each panel sits behind its frame; both bevels stay inside the source cell.
                const band = (
                  bottom,
                  top,
                  color,
                  bottomInset = 0,
                  topInset = 0,
                  t0 = 0,
                  t1 = 1,
                  pattern = null,
                  pane = false
                ) => {
                  const y0 = Math.max(low, bottom),
                    y1 = Math.min(h, top);
                  if (y0 >= y1) return;
                  const point = (t, y, inset) => [
                    ax + (bx - ax) * t - dx * inset * cut(t),
                    y,
                    az + (bz - az) * t - dz * inset * cut(t)
                  ];
                  let strip = flatUV;
                  if (pattern !== null) {
                    const ux = (pattern % 16) * 8,
                      vy = (pattern >> 4) * 8;
                    const u = (t) =>
                      (ux +
                        0.06 +
                        7.88 * ((dx === 0 ? ax + (bx - ax) * t : az + (bz - az) * t) - tileStart)) /
                      128;
                    strip = [
                      u(t0),
                      1 - (vy + 0.1) / 128,
                      u(t1),
                      1 - (vy + 0.1) / 128,
                      u(t1),
                      1 - (vy + 7.9) / 128,
                      u(t0),
                      1 - (vy + 7.9) / 128
                    ];
                  }
                  const lower = color.map((v) => v * 0.8);
                  quad(
                    [
                      ...point(t0, y1, topInset),
                      ...point(t1, y1, topInset),
                      ...point(t1, y0, bottomInset),
                      ...point(t0, y0, bottomInset)
                    ],
                    normal,
                    strip,
                    [color, color, lower, lower],
                    pane,
                    id === 17 ? iceSurfaceCode : 0
                  );
                };
                if (id === 17 && h > 0.65 && low < 0.36) {
                  // Frozen water is solid, with blue facets continuing from its top onto the cut face.
                  band(low, 0.15, [0.22, 0.44, 0.55]);
                  band(0.15, h - 0.15, [0.93, 1.31, 1.47], 0, 0, 0, 1, 17);
                  band(h - 0.15, h, [0.82, 1.16, 1.29]);
                } else if (id === 145 && low < 0.36) {
                  band(low, 0.19, [0.28, 0.34, 0.39]);
                  band(0.19, h - 0.13, [1.23, 1.28, 1.24], 0, 0, 0, 1, 145);
                  band(h - 0.13, h, [0.71, 0.77, 0.78]);
                } else if (id === 209 && h > 0.6 && low < 0.32) {
                  // A narrow foot, an iron upright, and the bright cap of a single grate post.
                  band(low, 0.15, [0.2, 0.29, 0.35]);
                  band(0.15, h - 0.11, [0.41, 0.54, 0.64]);
                  band(h - 0.11, h, [0.85, 0.99, 1.02]);
                } else if (isElectricBarrier(id) && h > 0.6 && low < 0.4) {
                  band(low, 0.21, [0.22, 0.33, 0.4]);
                  band(0.21, 0.38, [0.75, 0.87, 0.86]);
                  band(0.38, 0.57, [0.16, 0.27, 0.35]);
                  band(0.57, 0.74, [0.83, 0.94, 0.97]);
                  band(0.74, h - 0.19, [0.25, 0.55, 0.72]);
                  band(h - 0.19, h, [0.76, 1.22, 1.47]);
                } else if ((h >= 2.3 || offset > 0 || windowTiles.has(id)) && low < 0.92) {
                  const u0 = (dx === 0 ? ax : az) - tileStart,
                    u1 = (dx === 0 ? bx : bz) - tileStart;
                  const boundaries = [0, 1];
                  for (const u of [0.125, 0.875]) {
                    const t = (u - u0) / (u1 - u0);
                    if (t > 0 && t < 1) boundaries.push(t);
                  }
                  boundaries.sort((a, b) => a - b);
                  const window =
                    !isLockedDoor(id) &&
                    !isElectricBarrier(id) &&
                    [0, 1, 2, 3].some((dist) =>
                      windowTiles.has(tileAt(map, x - dx * dist, z - dz * dist, level))
                    );
                  for (let n = 1; n < boundaries.length; n++) {
                    const t0 = boundaries[n - 1],
                      t1 = boundaries[n];
                    const layer = (y0, y1, c, b = 0, t = 0, tex = null, pane = false) =>
                      band(y0, y1, c, b, t, t0, t1, tex, pane);
                    layer(low, 0.19, [0.16, 0.23, 0.28]);
                    if (window || windowTiles.has(id)) {
                      const sill = Math.min(h * 0.31, 0.64),
                        bottom = h * 0.39,
                        top = h - 0.29;
                      layer(0.19, sill, [0.38, 0.48, 0.55], 0, 0.035, 61);
                      layer(sill, bottom, [0.56, 0.65, 0.67], 0.035, 0);
                      layer(bottom, bottom + 0.11, [0.16, 0.27, 0.34], 0, 0.16);
                      layer(bottom + 0.11, top - 0.1, [0.105, 0.28, 0.4], 0.16, 0.16, null, true);
                      layer(top - 0.1, top, [0.41, 0.69, 0.8], 0.16, 0.16, null, true);
                      layer(top, top + 0.11, [0.23, 0.37, 0.43], 0.16, 0);
                      layer(top + 0.11, h, [0.49, 0.59, 0.62]);
                    } else {
                      // Deep ribbing belongs on the load-bearing posts and jambs, not the coaming.
                      layer(0.19, 0.4, [0.48, 0.56, 0.59]);
                      layer(0.4, 0.58, [0.18, 0.27, 0.31], 0, 0.07);
                      layer(0.58, h - 0.48, [0.55, 0.65, 0.7], 0.07, 0.07, 61);
                      layer(h - 0.48, h - 0.27, [0.25, 0.37, 0.44], 0.07, 0);
                      layer(h - 0.27, h - 0.12, [0.14, 0.22, 0.28]);
                      layer(h - 0.12, h, [0.61, 0.69, 0.7]);
                    }
                  }
                } else {
                  const lip = Math.max(low, h - 0.075),
                    mid = Math.max(low, h - 0.29),
                    foot = Math.min(h, Math.max(low, baseY + 0.11));
                  band(low, foot, [0.065, 0.11, 0.17]);
                  band(foot, mid, [0.14, 0.21, 0.27], 0, 0, 0, 1, 61);
                  band(mid, lip, [0.17, 0.24, 0.3]);
                  band(lip, h, [0.36, 0.43, 0.47]);
                }
              }
              a += run;
            }
          }
        }
        if (id === 209) {
          beam(x, z, alongZ, 0, 0.32, 1, 0.32, 0.06, [0.39, 0.54, 0.64]);
          beam(x, z, alongZ, 0, 0.77, 1, 0.77, 0.07, [0.66, 0.77, 0.83]);
        }
        if (floorStrips.has(id) || id === 255) {
          const strip = cart.map[window.foregroundMapIndex(level, map.x + x, map.y + z)];
          if (floorStrips.has(strip)) thermalDoorFrame(x, z, strip, id === strip);
        }
        if (id === 80 || floorStrips.has(id)) elementCells.push({ x: x + 0.5, z: z + 0.5, id });
        if (isElectricBarrier(id)) discharge(x, z, id, alongZ);
        if (isLockedDoor(id)) {
          const dx = id === 181 ? 1 : 0,
            dz = 1 - dx;
          if ((dx ? x === cx * 8 : z === cz * 8) || tileAt(map, x - dx, z - dz, level) !== id)
            gateRuns.push(doorRun(map, level, x, z, id));
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('pane', new T.Float32BufferAttribute(panes, 1));
    g.setAttribute('lavaShore', new T.Uint16BufferAttribute(shores, 1));
    g.setAttribute('fixture', new T.Float32BufferAttribute(fixtures, 1));
    g.userData.hasFixtures = hasFixtures;
    g.setIndex(indices);
    g.userData.gateRuns = gateRuns;
    g.userData.elementCells = elementCells;
    g.userData.checkpoints = checkpoints;
    if (positions.length) g.computeBoundingSphere();
    const mesh = new T.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  const lavaSurfaceGLSL = `
    uniform float lavaTime;
    varying float shoreCode;

    vec2 lavaHash(vec2 p) {
      vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
      q += dot(q, q.yzx + 33.33);
      return fract((q.xx + q.yz) * q.zy);
    }
    float lavaNoise(vec2 p) {
      vec2 cell = floor(p), f = fract(p);
      f = f*f*(3.-2.*f);
      return mix(mix(lavaHash(cell).x,lavaHash(cell+vec2(1.,0.)).x,f.x),
                 mix(lavaHash(cell+vec2(0.,1.)).x,lavaHash(cell+vec2(1.)).x,f.x),f.y);
    }
    float bankDistance(vec2 p, float bits) {
      vec2 f = fract(p), r = 1.-f;
      vec4 edges = mod(floor(bits / vec4(1.,2.,4.,8.)),2.);
      vec4 corners = mod(floor(bits / vec4(16.,32.,64.,128.)),2.);
      vec4 d = mix(vec4(1.),vec4(f.x,r.x,f.y,r.y),edges);
      d = min(d,mix(vec4(1.),vec4(length(f),length(vec2(r.x,f.y)),
                  length(vec2(f.x,r.y)),length(r)),corners));
      return min(min(d.x,d.y),min(d.z,d.w));
    }
    // Chunk-independent patterns drawn in the same eight texels per tile as the cart.
    uniform int lavaStyle;
    uniform vec3 lavaInks[5];

    float fracturedLava(vec2 p, float t) {
      vec2 drift = p - vec2(.24,.085)*t;
      vec2 bend = vec2(lavaNoise(drift*.53 + vec2(3.,.06*t)),
                       lavaNoise(drift*.47 + vec2(-.05*t,9.))) - .5;
      vec2 q = (drift + 1.25*bend)*vec2(.78,1.04);
      vec2 cell = floor(q), f = fract(q);
      float first = 8., second = 8.;
      for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
        vec2 n=vec2(float(x),float(y));
        vec2 offset=n+.17+.66*lavaHash(cell+n)-f;
        float d=dot(offset,offset);
        second=min(second,max(first,d));
        first=min(first,d);
      }
      float seam=sqrt(second)-sqrt(first);
      float current=lavaNoise(drift*.84+vec2(8.,4.));
      float crack=1.-smoothstep(.018,.24,seam);
      return .11+.29*current+.50*crack+.20*smoothstep(.54,.86,current);
    }

    float ribbonLava(vec2 p, float t) {
      // Long, hooked bands recall the native diagonal stripes. Both banks share the same flow.
      float bend=.32*sin(.88*p.x+.57*p.y-.21*t)
                +.20*sin(.74*p.y-.38*p.x+.15*t);
      float lane=dot(p,vec2(.35,.67))+bend-.22*t;
      float ribbon=.5+.5*cos(6.28318*lane);
      float taper=lavaNoise(p*.69-vec2(.10*t,.018*t));
      float fold=1.-smoothstep(.04,.14,abs(fract(lane+.20)-.5));
      return .32+.47*smoothstep(.39,.76,ribbon)+.16*fold
             +.16*smoothstep(.57,.80,taper)*smoothstep(.81,.98,ribbon);
    }

    float emberLava(vec2 p, float t) {
      // Each vent rises from the same bed, opens a bright crescent, and leaves a cooling ring.
      vec2 q=mat2(.92,.39,-.39,.92)*p*.78;
      vec2 seed=lavaHash(floor(q)+vec2(7.,19.));
      vec2 local=fract(q)-(.36+.28*seed);
      local.y*=1.08;
      float age=fract(t*(.20+.12*seed.x)+seed.y);
      float radius=.045+.29*age;
      float dist=length(local);
      float envelope=smoothstep(.02,.24,age)*(1.-smoothstep(.57,.95,age));
      float dome=1.-smoothstep(radius*.55,radius+.04,dist);
      float rim=1.-smoothstep(.026,.074,abs(dist-radius));
      float glint=1.-smoothstep(.035,.13,length(local+vec2(.44,.48)*radius));
      float bed=.26+.31*lavaNoise(p*1.35-vec2(.13*t,.035*t));
      return bed+envelope*(.23*dome+.42*rim+.32*glint);
    }

    vec3 lavaSurface(vec2 world, float bits, vec3 litBase) {
      vec2 p=(floor(world*8.)+.5)/8.;
      float t=floor(lavaTime*12.)/12.;
      float heat;
      if(lavaStyle==1) heat=ribbonLava(p,t);
      else if(lavaStyle==2) heat=emberLava(p,t);
      else heat=fracturedLava(p,t);
      float shore=bankDistance(p,bits);
      heat-=.24*(1.-smoothstep(.035,.22,shore));
      if(heat<.20) return lavaInks[0]*(.90+.1*clamp(litBase.r,0.,1.));
      if(heat<.35) return lavaInks[1];
      if(heat<.62) return lavaInks[2];
      if(heat<.86) return lavaInks[3];
      return lavaInks[4];
    }
  `;

  function starBackdrop() {
    // This is the cartridge's scrolling background map from iMapManager:draw().
    const width = 240,
      height = 136,
      rgba = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const id = cart.map[(119 + (y >> 3)) * 240 + 150 + (x >> 3)];
        const idx = cart.pixels[id * 64 + (y % 8) * 8 + (x % 8)];
        const hex = cart.palette[idx === 1 ? 0 : idx],
          p = ((height - y - 1) * width + x) * 4;
        rgba[p] = parseInt(hex.slice(1, 3), 16);
        rgba[p + 1] = parseInt(hex.slice(3, 5), 16);
        rgba[p + 2] = parseInt(hex.slice(5, 7), 16);
        rgba[p + 3] = 255;
      }
    const tex = new T.DataTexture(rgba, width, height);
    tex.magFilter = tex.minFilter = T.NearestFilter;
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.needsUpdate = true;
    const scene = new T.Scene(),
      cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
    const plate = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.MeshBasicMaterial({ map: tex, depthWrite: false })
    );
    plate.position.z = -1;
    scene.add(plate);
    return { scene, cam, tex };
  }

  function splatMaterial() {
    return new T.ShaderMaterial({
      uniforms: { pixelsPerUnit: { value: 24 } },
      vertexShader: `
        attribute vec3 color;
        attribute float radius;
        uniform float pixelsPerUnit;
        varying vec3 pigment;
        varying float lighting;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.0);
          gl_Position=projectionMatrix*p;
          float size=length(modelMatrix[0].xyz);
          gl_PointSize=max(1.35,3.24*radius*pixelsPerUnit*size);
          vec3 n=normalize(mat3(modelMatrix)*normal);
          lighting=clamp(.70+.52*dot(n,normalize(vec3(-.45,.8,.57))),.56,1.22);
          pigment=color;
        }`,
      fragmentShader: `
        varying vec3 pigment;
        varying float lighting;
        void main(){
          vec2 uv=(gl_PointCoord-.5)*2.;
          float strength=exp(-2.05*dot(uv,uv));
          if(strength<.16)discard;
          float b=mod(gl_FragCoord.x,2.)*2.+mod(gl_FragCoord.y,2.);
          float ramp=floor((lighting+.055*(strength-.5))*9.0+b*.12)/9.0;
          gl_FragColor=vec4(pigment*ramp,1.);
          #include <colorspace_fragment>
        }`
    });
  }

  function contactTexture() {
    const s = 32,
      data = new Uint8Array(s * s * 4);
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const d = ((x + 0.5 - s / 2) ** 2 + (y + 0.5 - s / 2) ** 2) / ((s * s) / 4),
          p = (y * s + x) * 4;
        data[p] = 12;
        data[p + 1] = 18;
        data[p + 2] = 29;
        data[p + 3] = Math.round(Math.max(0, 1 - d) ** 2 * 180);
      }
    const tex = new T.DataTexture(data, s, s, T.RGBAFormat);
    tex.magFilter = tex.minFilter = T.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  }

  window.createVoxelRenderer = function createVoxelRenderer(canvas, { fireStyle = 'cluster', makeStoryTendrils } = {}) {
    const renderer = new T.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance'
    });
    renderer.autoClear = false;
    renderer.setPixelRatio(1);
    canvas.style.imageRendering = 'pixelated';
    const scene = new T.Scene(),
      atlas = atlasTexture(),
      back = starBackdrop();
    const wallCutaway = false;
    const pixelLook = window.createPixelLook?.(T, renderer, wallCutaway);
    const boundaries = [
      new T.Plane(new T.Vector3(1, 0, 0)),
      new T.Plane(new T.Vector3(-1, 0, 0)),
      new T.Plane(new T.Vector3(0, 0, 1)),
      new T.Plane(new T.Vector3(0, 0, -1))
    ];
    renderer.localClippingEnabled = true;
    const hullMaterial = new T.MeshLambertMaterial({
      map: atlas.texture,
      vertexColors: true,
      clippingPlanes: boundaries,
      clipShadows: true
    });
    if (wallCutaway) hullMaterial.defines = { WALL_CUTAWAY: 1 };
    const skySample = new T.Vector4();
    // Draw gameplay features alone at native art resolution to find their actual screen coverage
    // and depth. Only hull fragments in front of those features will be cut away.
    const featureLayer = 1;
    const featureDepth = new T.WebGLRenderTarget(1, 1, {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false
    });
    featureDepth.texture.generateMipmaps = false;
    const artTexel = new T.Vector2(1, 1);
    const studentDeck = new T.Vector2();
    const projectedStudent = new T.Vector3();
    const revealStudent = { value: false };
    const featureMaterial = new T.ShaderMaterial({
      clipping: true,
      clippingPlanes: boundaries,
      toneMapped: false,
      uniforms: { pixelsPerUnit: { value: 1 } },
      vertexShader: `
        #include <clipping_planes_pars_vertex>
        attribute float radius;
        attribute float fixture;
        #ifdef USE_INSTANCING
          attribute float combatCue;
        #endif
        uniform float pixelsPerUnit;
        varying float featureKind, realDepth;
        void main() {
          vec4 local = vec4(position,1.);
          #ifdef USE_INSTANCING
            local = instanceMatrix * local;
            featureKind = combatCue * 3.;
          #else
            featureKind = radius > 0. ? 4. : fixture;
          #endif
          vec4 mvPosition = modelViewMatrix * local;
          gl_Position = projectionMatrix * mvPosition;
          realDepth = .5 * gl_Position.z / gl_Position.w + .5;
          if (featureKind < .5 || realDepth < 0. || realDepth > 1.) {
            gl_Position = vec4(2.,2.,2.,1.);
          } else {
            // On the same screen pixel an actor or attack warning takes precedence
            // over a floor hazard, then over a standing fixture. Store its true depth separately.
            float priority = featureKind > 2.5 ? 0. : (featureKind < 1.5 ? 1. : 2.);
            gl_Position.z = (2. * ((priority + realDepth) / 3.) - 1.) * gl_Position.w;
          }
          gl_PointSize = max(1.35, 3.24 * radius * pixelsPerUnit * length(modelMatrix[0].xyz));
          #include <clipping_planes_vertex>
        }`,
      fragmentShader: `
        #include <clipping_planes_pars_fragment>
        varying float featureKind, realDepth;
        void main() {
          #include <clipping_planes_fragment>
          if (featureKind > 3.5) {
            vec2 r = 2. * gl_PointCoord - 1.;
            if (exp(-2.05 * dot(r,r)) < .16) discard;
          }
          float depth16 = floor(65535. * realDepth + .5);
          gl_FragColor = vec4(floor(depth16 / 256.) / 255., mod(depth16,256.) / 255.,
                              featureKind > 2.5 ? 1. : .5, 1.);
        }`
    });
    featureMaterial.defaultAttributeValues.radius = [0];
    featureMaterial.defaultAttributeValues.fixture = [0];
    const lavaTime = { value: 0 };
    const lavaStyle = { value: 0 };
    const lavaInks = { value: [new T.Color('#532731'), palette[12], palette[4], palette[5], palette[3]] };
    function setLavaStyle(id) {
      const index = ['crust', 'ribbons', 'embers'].indexOf(id);
      if (index < 0) throw new RangeError('Unknown lava style: ' + id);
      lavaStyle.value = index;
    }
    hullMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.lavaTime = lavaTime;
      shader.uniforms.lavaStyle = lavaStyle;
      shader.uniforms.lavaInks = lavaInks;
      shader.uniforms.featureDepth = { value: featureDepth.texture };
      shader.uniforms.studentDeck = { value: studentDeck };
      shader.uniforms.revealStudent = revealStudent;
      shader.uniforms.artTexel = { value: artTexel };
      shader.uniforms.stationSky = { value: back.tex };
      shader.uniforms.skySample = { value: skySample };
      shader.vertexShader =
        'attribute float pane, lavaShore, fixture; varying float glazing, shoreCode, fixtureKind; varying vec3 hullPosition;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           hullPosition=(modelMatrix*vec4(transformed,1.)).xyz; glazing=pane; shoreCode=lavaShore; fixtureKind=fixture;`
        );
      shader.fragmentShader =
        `
        ${lavaSurfaceGLSL}
        varying vec3 hullPosition;
        varying float glazing, fixtureKind;
        uniform vec2 studentDeck;
        uniform bool revealStudent;
        uniform sampler2D featureDepth, stationSky;
        uniform vec2 artTexel;
        uniform vec4 skySample;
        float hiddenFeature(vec2 uv) {
          vec4 feature = texture2D(featureDepth, uv);
          float depth = dot(feature.rg,vec2(65280.,255.)) / 65535.;
          return depth > gl_FragCoord.z + .0002 ? feature.b : 0.;
        }
      ` +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
          if (shoreCode > .5 && shoreCode <= ${iceSurfaceCode}.) diffuseColor.rgb = vec3(.40);`
          )
          .replace(
            '#include <clipping_planes_fragment>',
            `#include <clipping_planes_fragment>
          #ifdef WALL_CUTAWAY
          if (hullPosition.y > 0.12) {
            vec2 towardEye = vec2(viewMatrix[0].z, viewMatrix[2].z);
            if (revealStudent && fixtureKind != 1. && dot(hullPosition.xz - studentDeck, towardEye) > 0.)
              discard;
            vec2 uv = gl_FragCoord.xy * artTexel;
            float core = hiddenFeature(uv);
            if (core > .9) discard;
            // A light stipple preserves the line of a wall crossing a hazard or gate.
            float pattern = mod(floor(gl_FragCoord.x) + 3. * floor(gl_FragCoord.y), 8.);
            if (core > .25 && pattern > .5) discard;
            if (pattern > 3.5) {
              vec2 dx=vec2(artTexel.x,0.), dy=vec2(0.,artTexel.y);
              float rim=max(max(hiddenFeature(uv-dx),hiddenFeature(uv+dx)),
                            max(hiddenFeature(uv-dy),hiddenFeature(uv+dy)));
              if (rim > .9) discard;
            }
          }
          #endif`
          )
          .replace(
            '#include <opaque_fragment>',
            `
          if(glazing>.5) {
            vec3 sky=texture2D(stationSky,gl_FragCoord.xy*skySample.xy+skySample.zw).rgb;
            outgoingLight+=max(vec3(0.),sky-.018)*.68+vec3(.003,.012,.021);
          }
          float surfaceCode = floor(shoreCode + .5);
          if (surfaceCode >= ${burningSurfaceCode}.) {
            vec2 p = (floor(hullPosition.xz * 12.) + .5) / 12.;
            float bank = bankDistance(p,surfaceCode - ${burningSurfaceCode}.);
            float charred = lavaNoise(p * 2.3);
            outgoingLight = mix(outgoingLight,mix(vec3(.18,.067,.021),vec3(.58,.25,.045),charred),
                                smoothstep(.02,.16,bank));
          } else if (surfaceCode >= ${waterSurfaceCode}.) {
            vec2 p = (floor(hullPosition.xz * 12.) + .5) / 12.;
            float bank = bankDistance(p, surfaceCode - ${waterSurfaceCode}.);
            float swell = sin(p.y * 8. + p.x * 1.7 + 2.6 * lavaNoise(p * .85) - lavaTime * 2.);
            float crossWave = sin(dot(p,vec2(2.3,-5.)) + lavaTime * 1.4);
            outgoingLight = mix(outgoingLight, vec3(.025,.26,.37), .44 + .33 * smoothstep(.0,.65,bank));
            outgoingLight += vec3(.19,.34,.36) * smoothstep(.98,1.24,swell + .32 * crossWave);
          } else if (surfaceCode >= ${butterSurfaceCode}.) {
            vec2 p = (floor(hullPosition.xz * 12.) + .5) / 12.;
            float noise = lavaNoise(p * 2.3);
            float edge = bankDistance(p,surfaceCode - ${butterSurfaceCode}.) - .06 - .23 * noise;
            vec3 oil = mix(vec3(.70,.38,.065),vec3(.96,.74,.28),noise);
            if (edge > 0.) outgoingLight = mix(outgoingLight,oil,.79);
            if (edge > .04 && edge < .12 || noise > .77) outgoingLight += vec3(.19,.17,.09);
          } else if (surfaceCode == ${iceSurfaceCode}.) {
            vec3 p = floor(hullPosition * 12.) / 12.;
            float vein = lavaNoise(p.xz * 2. + vec2(p.y * 1.7,-p.y));
            float rim = 1. - abs(dot(normalize(vViewPosition),normal));
            float top = step(1.04,p.y + .08);
            float frost = .35 * smoothstep(.68,.84,vein) + .28 * rim;
            float fissure = 1. - smoothstep(.006,.025,abs(vein - .65));
            // Six clear samples per 4x4 art pixels leave the ice solid around the frosted veins.
            vec2 pixel = mod(floor(gl_FragCoord.xy),4.);
            bool clearSample = mod(pixel.x + pixel.y, 2.) == 0. && (mod(pixel.x, 2.) == 0. || pixel.x == pixel.y);
            if (clearSample && frost < .32 && fissure < .4) discard;
            outgoingLight = mix(vec3(.10,.48,.61),vec3(.72,.94,1.),clamp(frost + .22 * rim + .13 * top + .30 * fissure,0.,1.));
          } else if (surfaceCode > .5) outgoingLight = lavaSurface(hullPosition.xz, surfaceCode - 1., outgoingLight);
          #include <opaque_fragment>`
          );
    };
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    scene.add(new T.HemisphereLight(0xe0edfc, 0x5e6372, 1.16));
    const key = new T.DirectionalLight(0xfff0d6, 2.43);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 65 });
    key.shadow.bias = -0.0007;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 2;
    scene.add(key, key.target);
    // Bounce from the open deck separates vertical plating, gasket and glass at the coarse art grid.
    const deckFill = new T.DirectionalLight(0xafdaec, 0.88);
    deckFill.position.set(6, 2.3, 11);
    scene.add(deckFill);
    const depth = new T.ShaderMaterial({
      vertexShader: `
        attribute float radius;
        void main(){
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_PointSize=max(1.,3.24*radius*28.45*length(modelMatrix[0].xyz));
        }`,
      fragmentShader: `
        #include <packing>
        void main(){
          if(dot(gl_PointCoord-.5,gl_PointCoord-.5)>.214)discard;
          gl_FragColor=packDepthToRGBA(gl_FragCoord.z);
        }`
    });
    const spill = Array.from({ length: 5 }, () => {
      const lamp = new T.PointLight(0xffffff, 0, 3.3, 1.6);
      scene.add(lamp);
      return lamp;
    });
    const ember = new T.Color(0xff713c);
    const gold = new T.Color(0xff9950);
    let lightRegion = '';
    function locateSignals(frame, cx, cz) {
      const ix = Math.floor(cx),
        iz = Math.floor(cz),
        stamp = [frame.level, frame.map.version, ix, iz].join('/');
      if (stamp === lightRegion) return;
      lightRegion = stamp;
      const groups = new Map();
      function sample(x, z, c, power, poolCell = false) {
        const bucket = [c, Math.floor(x / 4), Math.floor(z / 4)].join(':');
        let g = groups.get(bucket);
        if (!g) {
          g = { x: 0, z: 0, count: 0, c, power, poolOnly: true };
          groups.set(bucket, g);
        }
        g.x += x;
        g.z += z;
        g.count++;
        g.poolOnly = g.poolOnly && poolCell;
      }
      for (let z = iz - 13; z <= iz + 13; z++)
        for (let x = ix - 14; x <= ix + 14; x++) {
          const id = tileAt(frame.map, x, z, frame.level);
          if (id === 165 || id === 181) sample(x + 0.5, z + 0.5, 0xffb957, 2.75);
          else if (heatEmitters.has(id)) {
            const gx = (x + frame.map.x + 240) % 240;
            const gz = (z + frame.map.y + 136) % 136;
            sample(x + 0.5, z + 0.5, 0xff7247, 2.35, frame.map.tiles[gz * 240 + gx] === 16);
          } else if (id === 113 || id === 128) sample(x + 0.5, z + 0.5, 0x78cfff, 1.65);
          else if (id === 17 || id === 171 || id === 164 || id === 180)
            sample(x + 0.5, z + 0.5, 0x70cde9, 1.75);
        }
      for (const e of frame.entities)
        if (e.kind === 'portal' && !e.closed)
          sample((e.x + e.w / 2) * unit, (e.y + e.h / 2) * unit, 0x6bbfff, 2.75);
      const lights = Array.from(groups.values());
      for (const l of lights) {
        l.x /= l.count;
        l.z /= l.count;
        l.distance = (l.x - cx) ** 2 + (l.z - cz) ** 2;
      }
      lights.sort((a, b) => a.distance - b.distance);
      spill.forEach((lamp, i) => {
        const l = lights[i];
        lamp.intensity = l ? l.power : 0;
        lamp.userData.poolPhase = l?.poolOnly ? l.x * 0.28 + l.z * 0.22 : null;
        if (l) {
          lamp.position.set(l.x, 0.84, l.z);
          lamp.color.set(l.c);
        }
      });
    }
    function reflectSignals(frame, cx, cz) {
      locateSignals(frame, cx, cz);
      for (const lamp of spill) {
        const phase = lamp.userData.poolPhase;
        if (phase == null) continue;
        // Nearby cells share a slow thermal pulse; a paused cartridge keeps exactly the same light.
        const heat = 0.5 + 0.5 * Math.sin(frame.tick * 0.017 + phase);
        lamp.intensity = 2.24 + 0.55 * heat;
        lamp.color.lerpColors(ember, gold, heat);
      }
    }
    const floorGroup = new T.Group(),
      spriteGroup = new T.Group();
    scene.add(floorGroup, spriteGroup);
    const splats = splatMaterial();
    const shadow = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: contactTexture(),
        transparent: true,
        depthWrite: false
      }),
      256
    );
    shadow.frustumCulled = false;
    shadow.count = 0;
    scene.add(shadow);
    const fx = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 1800);
    fx.count = 0;
    fx.frustumCulled = false;
    const cue = new T.InstancedBufferAttribute(new Uint8Array(fx.instanceMatrix.count), 1);
    fx.geometry.setAttribute('combatCue', cue);
    fx.layers.enable(featureLayer);
    scene.add(fx);
    const tmp = new T.Object3D(),
      spriteMeshes = [],
      geometries = new Map(),
      chunks = new Map(),
      gaits = new Map();
    const walkers = new Set([
      'player',
      'ranger',
      'staticRanger',
      'chargeElite',
      'laserElite',
      'bombMan',
      'Newton',
      'Galileo',
      'Kelvin'
    ]);
    const props = new Set(['apple', 'keyItem', 'portal', 'weakRock', 'bomb', 'torchFire', 'KelvinIceBall']);
    let oldLevel = -1,
      oldMap = null,
      fxCount = 0,
      shadowCount = 0,
      spriteCount = 0;
    let logicalWidth = 0,
      logicalHeight = 0,
      leadX = 0,
      leadZ = 0,
      lastTick = -1;
    const camera = new T.OrthographicCamera();
    camera.near = 0.1;
    camera.far = 150;

    // Preserve the original opening angle. Rotation changes projection only; the Lua world never moves.
    const orbitRadius = Math.hypot(10.7, 20.1, 18.5);
    const defaultYaw = Math.atan2(10.7, 18.5);
    const defaultPitch = Math.atan2(20.1, Math.hypot(10.7, 18.5));
    let yaw = defaultYaw,
      pitch = defaultPitch;
    let lastFrame = null;
    const visibleDeck = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
    const rayStart = new T.Vector3(),
      rayDirection = new T.Vector3();

    function orbit(dx, dy) {
      if (!Number.isFinite(dx) || !Number.isFinite(dy) || (!dx && !dy)) return;
      yaw = (yaw - dx * 0.007) % (2 * Math.PI);
      pitch = T.MathUtils.clamp(pitch + dy * 0.005, Math.PI * 0.15, Math.PI * 0.42);
      if (lastFrame) draw(lastFrame);
    }

    // Invert the orthographic projection of the deck so even a diagonal pair of
    // arrows stays diagonal on screen at a shallow pitch. Keep native walking speed.
    function walkDirection(right, down) {
      if (!right && !down) return null;
      const along = down / Math.sin(pitch);
      const scale = Math.hypot(right, down) / Math.hypot(right, along);
      const c = Math.cos(yaw), s = Math.sin(yaw);
      return { x: (right * c + along * s) * scale, y: (along * c - right * s) * scale };
    }

    function groundPoint(clientX, clientY, frame = lastFrame) {
      if (!lastFrame || !frame || frame.level !== lastFrame.level || frame.map?.tiles !== oldMap) return null;
      if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
      const rect = canvas.getBoundingClientRect();
      if (
        !rect.width ||
        !rect.height ||
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      )
        return null;
      rayStart
        .set((2 * (clientX - rect.left)) / rect.width - 1, 1 - (2 * (clientY - rect.top)) / rect.height, -1)
        .unproject(camera);
      camera.getWorldDirection(rayDirection);
      const distance = -rayStart.y / rayDirection.y;
      if (distance < 0) return null;
      return {
        x: (rayStart.x + distance * rayDirection.x) / unit,
        y: (rayStart.z + distance * rayDirection.z) / unit
      };
    }

    function sizeView() {
      const w = Math.max(1, canvas.clientWidth),
        h = Math.max(1, canvas.clientHeight),
        aspect = w / h;
      // Splat samples are composited on a fixed pixel grid, then presented with nearest scaling.
      const { width: pw, height: ph } = window.gamePixelGrid(w, h);
      if (canvas.width !== pw || canvas.height !== ph) renderer.setSize(pw, ph, false);
      if (pw !== logicalWidth || ph !== logicalHeight) {
        featureDepth.setSize(pw, ph);
        artTexel.set(1 / pw, 1 / ph);
        logicalWidth = pw;
        logicalHeight = ph;
      }
      const hh = aspect < 1 ? 9.15 / aspect : Math.min(9.1, Math.max(5.3, 12.7 / aspect));
      camera.left = -hh * aspect;
      camera.right = -camera.left;
      camera.top = hh;
      camera.bottom = -hh;
      camera.updateProjectionMatrix();
      splats.uniforms.pixelsPerUnit.value = ph / (2 * hh);
      featureMaterial.uniforms.pixelsPerUnit.value = splats.uniforms.pixelsPerUnit.value;
    }

    function renderCutawayMask() {
      const target = renderer.getRenderTarget();
      const layers = camera.layers.mask;
      const updateShadows = renderer.shadowMap.autoUpdate;
      renderer.setRenderTarget(featureDepth);
      renderer.clear();
      camera.layers.set(featureLayer);
      scene.overrideMaterial = featureMaterial;
      renderer.shadowMap.autoUpdate = false;
      renderer.render(scene, camera);
      renderer.shadowMap.autoUpdate = updateShadows;
      scene.overrideMaterial = null;
      camera.layers.mask = layers;
      renderer.setRenderTarget(target);
    }
    const doorModels = new Map();
    function clearDoorModels() {
      for (const model of doorModels.values()) model.sculpt.dispose();
      doorModels.clear();
    }
    function syncDoorModels(frame) {
      const visible = new Set();
      for (const chunk of chunks.values()) {
        for (const run of chunk.mesh.geometry.userData.gateRuns) {
          const key = [run.x, run.z, run.id, run.length].join(',');
          if (visible.has(key)) continue;
          visible.add(key);
          let model = doorModels.get(key);
          if (!model) {
            const sculpt = sculptFreightDoor(run, hullMaterial, featureLayer);
            scene.add(sculpt.group);
            model = { sculpt, run, start: null };
            doorModels.set(key, model);
          } else if (model.start !== null) {
            model.sculpt.open(0);
            model.start = null;
          }
        }
      }
      for (const [key, model] of doorModels) {
        if (visible.has(key)) continue;
        const id = tileAt(frame.map, model.run.x, model.run.z, frame.level);
        if (model.start === null && (id === 178 || id === 179 || id === 255)) model.start = frame.tick;
        if (model.start !== null && !isLockedDoor(id) && frame.tick - model.start < 14) {
          model.sculpt.open((frame.tick - model.start) / 14);
        } else {
          model.sculpt.dispose();
          doorModels.delete(key);
        }
      }
    }

    function removeChunk(c) {
      c.mesh.geometry.dispose();
      floorGroup.remove(c.mesh);
    }
    function syncGround(frame, x, z) {
      const { map, level } = frame;
      if (oldLevel !== level || oldMap !== map.tiles) {
        for (const c of chunks.values()) removeChunk(c);
        chunks.clear();
        clearDoorModels();
        gaits.clear();
        lightRegion = '';
        oldLevel = level;
        oldMap = map.tiles;
      }
      // Orthographic footprint of both the deck and its tallest structure, at the current yaw/pitch.
      // A shallow view needs additional rows behind a wall, and a quarter turn swaps the long axis.
      const along = camera.top / Math.sin(pitch) + 4 / Math.tan(pitch);
      const sx = Math.abs(Math.sin(yaw)),
        sz = Math.abs(Math.cos(yaw));
      const dx = camera.right * sz + along * sx + 1;
      const dz = camera.right * sx + along * sz + 1;
      visibleDeck.minX = x - dx;
      visibleDeck.maxX = x + dx;
      visibleDeck.minZ = z - dz;
      visibleDeck.maxZ = z + dz;
      const xmin = Math.floor(Math.max(x - dx, -boundaries[0].constant - 1) / 8),
        xmax = Math.floor(Math.min(x + dx, boundaries[1].constant + 1) / 8),
        zmin = Math.floor(Math.max(z - dz, -boundaries[2].constant - 1) / 8),
        zmax = Math.floor(Math.min(z + dz, boundaries[3].constant + 1) / 8);
      for (const [k, c] of chunks) {
        if (c.x < xmin || c.x > xmax || c.z < zmin || c.z > zmax) {
          removeChunk(c);
          chunks.delete(k);
        }
      }
      for (let cz = zmin; cz <= zmax; cz++)
        for (let cx = xmin; cx <= xmax; cx++) {
          const k = cx + ',' + cz,
            c = chunks.get(k);
          if (c && c.version === map.version) continue;
          // The wall profile reads adjacent cells and a porthole can sit three source cells behind it.
          const values = new Uint8Array(196);
          for (let j = 0; j < values.length; j++)
            values[j] = tileAt(map, cx * 8 + (j % 14) - 3, cz * 8 + Math.floor(j / 14) - 3, level);
          if (c && values.every((v, i) => v === c.values[i])) {
            c.version = map.version;
            continue;
          }
          if (c) {
            removeChunk(c);
          }
          const mesh = buildChunk(map, level, cx, cz, hullMaterial);
          if (mesh.geometry.userData.hasFixtures) mesh.layers.enable(featureLayer);
          floorGroup.add(mesh);
          chunks.set(k, { mesh, values, x: cx, z: cz, version: map.version });
        }
      atlas.animate(frame.tick);
    }

    function addShadow(x, z, w, d, y = 0.025) {
      if (shadowCount >= 256) return;
      tmp.position.set(x, y, z);
      tmp.scale.set(w, d, 1);
      tmp.rotation.set(-Math.PI / 2, 0, 0);
      tmp.updateMatrix();
      shadow.setMatrixAt(shadowCount++, tmp.matrix);
    }
    function addFx(x, y, z, w, h, d, c, angle = 0) {
      if (fxCount >= 1800 || w <= 0 || h <= 0 || d <= 0) return;
      tmp.position.set(x, y, z);
      tmp.rotation.set(0, angle, 0);
      tmp.scale.set(w, h, d);
      tmp.updateMatrix();
      fx.setMatrixAt(fxCount, tmp.matrix);
      fx.setColorAt(fxCount, palette[((Math.floor(c) % 16) + 16) % 16]);
      fxCount++;
    }
    function line(a, b, x, z, height, c, width = 0.08) {
      const dx = x - a,
        dz = z - b;
      addFx(
        (a + x) * 0.5,
        height,
        (b + z) * 0.5,
        Math.hypot(dx, dz) + width,
        width,
        width,
        c,
        -Math.atan2(dz, dx)
      );
    }

    function placeSculpt(id, wt, ht, key, shape, x, y, z, scale, flip, turn = 0, lean = 0, rot = 0) {
      if (scale <= 0) return;
      const signature = [id, wt, ht, key, shape].join('/');
      let geo = geometries.get(signature);
      if (!geo) {
        geo = window.createCartSculpt(id, wt, ht, key, shape);
        geometries.set(signature, geo);
      }
      let mesh = spriteMeshes[spriteCount];
      if (!mesh) {
        mesh = new T.Points(geo, splats);
        mesh.castShadow = true;
        mesh.customDepthMaterial = depth;
        spriteGroup.add(mesh);
        spriteMeshes.push(mesh);
      }
      mesh.visible = true;
      mesh.geometry = geo;
      mesh.position.set(x, y, z);
      mesh.scale.set(scale * (flip & 1 ? -1 : 1), scale * (flip & 2 ? -1 : 1), scale);
      mesh.rotation.set(0, turn, lean - rot * Math.PI * 0.5, 'YXZ');
      spriteCount++;
      return mesh;
    }

    // Native burn and freeze sprites leave their bottom pixel row empty.
    function terrainElement(cell, spriteId) {
      const gate = cell.id !== 80, alongZ = cell.id === 182 || cell.id === 164;
      const turn = alongZ ? -Math.PI / 2 : 0;
      function pose(id, along, across, width, height) {
        const x = cell.x + (alongZ ? -across : along);
        const z = cell.z + (alongZ ? along : across);
        // Seat the first visible row of the 8x8 sprite on the deck or the furnace sill.
        const y = (gate ? 0.27 : 0.025) - height / 8;
        const mesh = placeSculpt(id, 1, 1, 0, 'prop', x, y, z, width, 0, turn);
        mesh.scale.y = height;
        mesh.layers.set(0);
      }
      if (cell.id === 164 || cell.id === 180) {
        pose(212, 0, 0, 1, 1);
        return;
      }
      if (fireStyle === 'cluster') {
        const alternate = spriteId === 210 ? 211 : 210;
        pose(spriteId, 0, -0.12, gate ? 1 : 0.78, gate ? 1 : 1.35);
        pose(alternate, -0.24, 0.16, 0.52, gate ? 0.52 : 0.75);
        pose(alternate, 0.26, 0.12, 0.46, gate ? 0.46 : 0.9);
      } else {
        pose(spriteId, 0, 0, 1, fireStyle === 'tall' ? 1.95 : 1);
      }
    }

    function sprite(frame, cmd, owner, gait, shadowed) {
      const [raw, sx, sy, key, rawScale, rawFlip, rawRotate, rawW, rawH] = cmd.args;
      const id = raw | 0,
        wt = rawW || 1,
        ht = rawH || 1,
        scale = rawScale ?? 1,
        flip = rawFlip || 0,
        rot = rawRotate || 0;
      const left = (sx + frame.camera.x) * unit,
        top = (sy + frame.camera.y) * unit;
      let x = left + (wt * scale) / 2,
        z = top + (ht * scale) / 2,
        y = 0.025,
        angle = 0,
        lean = 0;
      let shape = owner && !props.has(owner.kind) ? 'actor' : 'prop',
        frameId = id,
        modelFlip = flip;
      if (owner) {
        const ex = owner.x * unit,
          ez = owner.y * unit,
          ox = ex + (owner.w * unit) / 2,
          oz = ez + (owner.h * unit) / 2;
        const standing = owner.kind === 'player' && id >= 256 && id <= 266;
        const stateEffect = id === 192 || id === 193 || id === 210 || id === 211 || id === 212;
        if (id === 368 && owner.kind === 'Galileo') {
          const impact = (owner.y + 16 * owner.dy) * unit;
          y = impact - top;
          z = impact + 1.5;
          shape = 'prop';
          addShadow(x, z, 2.8, 2.6);
        } else if (stateEffect) {
          y = id <= 193 ? owner.h * unit + 0.16 : 0.4;
          z = oz;
          shape = 'prop';
        } else if (owner.kind === 'torchFire') {
          x = ex + 0.5;
          z = ez + 1.5;
          y = 0.22;
        } else {
          if (owner.kind === 'player' && !owner.dead) {
            if (standing) {
              // Keep both feet at rest when the player stops. The live rig supplies the stride.
              frameId = 256;
              shape = 'student';
              angle = Math.atan2(owner.dx, owner.dy);
              modelFlip = 0;
              x = ox;
              z = oz;
            } else {
              // Large attack frames extend north/south or sideways from the original body.
              // Their pixel rectangle stays registered to the original player's footprint.
              x = left + (wt * scale) / 2;
              z = oz;
              if (id >= 288 && id < 336) z = top + (ht * scale) / 2;
            }
          } else if (['Newton', 'laserElite', 'portal'].includes(owner.kind)) {
            // Some original moves draw the sprite above its map location to represent a leap.
            y += Math.max(0, ez - top);
            z = oz;
            if (owner.kind === 'portal') angle = (1 - owner.code) * Math.PI / 2;
          }
          if (owner.kind === 'keyItem' || owner.kind === 'apple') y += 0.075;
          if (walkers.has(owner.kind) && gait && !standing) {
            y += gait.lift;
            lean = gait.lean;
          }
          if (!shadowed.has(owner.id)) {
            shadowed.add(owner.id);
            addShadow(ox, oz, Math.max(0.35, owner.w * unit * 0.92), Math.max(0.3, owner.h * unit * 0.68));
          }
        }
      }
      const mesh = placeSculpt(
        frameId,
        wt,
        ht,
        key ?? -1,
        shape,
        x,
        y,
        z,
        scale,
        modelFlip,
        angle,
        lean,
        rot
      );
      if (mesh) {
        if (shape === 'student') mesh.geometry.userData.poseWalk(frame, owner);
        mesh.layers.set(0);
        if (owner && owner.kind !== 'torchFire') mesh.layers.enable(featureLayer);
      }
    }

    function primitive(frame, command, owner) {
      const { op, args: a } = command;
      const x = (v) => (v + frame.camera.x) * unit,
        z = (v) => (v + frame.camera.y) * unit;
      if (op === 'pix') {
        addFx(x(a[0]), 0.38, z(a[1]), 0.1, 0.1, 0.1, a[2]);
        return;
      }
      if (op === 'line') {
        let h = 0.36,
          za = z(a[1]),
          zb = z(a[3]);
        if (owner && owner.maxHp > 0 && a[1] === a[3] && Math.abs(za - (owner.y - 1) * unit) < 0.002) {
          h = owner.h * unit + 0.12;
          za = zb = (owner.y + owner.h * 0.5) * unit;
        }
        line(x(a[0]), za, x(a[2]), zb, h, a[4]);
        return;
      }
      if (op === 'rect' || op === 'rectb') {
        const ax = x(a[0]),
          az = z(a[1]),
          w = a[2] * unit,
          d = a[3] * unit;
        if (op === 'rect') addFx(ax + w / 2, 0.31, az + d / 2, w, 0.115, d, a[4]);
        else {
          line(ax, az, ax + w, az, 0.2, a[4]);
          line(ax + w, az, ax + w, az + d, 0.2, a[4]);
          line(ax + w, az + d, ax, az + d, 0.2, a[4]);
          line(ax, az + d, ax, az, 0.2, a[4]);
        }
      } else if (op === 'circ' || op === 'circb') {
        const ax = x(a[0]),
          az = z(a[1]),
          r = Math.max(0, a[2]) * unit;
        if (op === 'circ') {
          const s = Math.max(0.11, r * 2);
          addFx(ax, 0.56, az, s, 0.18, 0.72 * s, a[3]);
          addFx(ax, 0.58, az, 0.72 * s, 0.14, s, a[3]);
        } else {
          const n = Math.max(8, Math.min(56, Math.round(r * 8)));
          for (let j = 0; j < n; j++) {
            const k = (j * Math.PI * 2) / n,
              l = ((j + 1) * Math.PI * 2) / n;
            line(
              ax + Math.cos(k) * r,
              az + Math.sin(k) * r,
              ax + Math.cos(l) * r,
              az + Math.sin(l) * r,
              0.39,
              a[3],
              0.07
            );
          }
        }
      }
    }

    function draw(frame) {
      if (!frame?.player || !frame.level) return;
      lastFrame = frame;
      sizeView();
      lavaTime.value = frame.tick / 60;
      const p = frame.player,
        cx = (p.x + p.w / 2) * unit,
        cz = (p.y + p.h / 2) * unit;
      const shakeX = Math.abs(frame.camera.x + 116 - p.x) < 7 ? (frame.camera.x + 116 - p.x) * unit : 0;
      const shakeZ = Math.abs(frame.camera.y + 60 - p.y) < 7 ? (frame.camera.y + 60 - p.y) * unit : 0;
      // Give the player room to see what they face while keeping the camera's motion continuous.
      const portrait = logicalWidth < logicalHeight;
      const desiredX = p.dx * (portrait ? 2.85 : 1.85),
        desiredZ = p.dy * 1.3;
      const newRun = oldMap !== null && oldMap !== frame.map.tiles;
      if (newRun) {
        yaw = defaultYaw;
        pitch = defaultPitch;
      }
      if (newRun || oldLevel !== frame.level) {
        leadX = desiredX;
        leadZ = desiredZ;
      } else if (lastTick !== frame.tick) {
        const ease = 1 - Math.pow(0.956, Math.max(1, frame.tick - lastTick));
        leadX += (desiredX - leadX) * ease;
        leadZ += (desiredZ - leadZ) * ease;
      }
      lastTick = frame.tick;
      const tx = cx + shakeX + leadX + 0.2,
        tz = cz + shakeZ + leadZ;
      // A tall portrait viewport at a low pitch can otherwise put its lowest rays below the deck.
      // Back the orthographic camera away just enough for the entire viewport; its scale stays fixed.
      const deckDepth = camera.top / Math.tan(pitch);
      const distance = Math.max(orbitRadius, deckDepth + 4 / Math.sin(pitch) + 1);
      const far = Math.max(150, distance + deckDepth + 10);
      if (camera.far !== far) {
        camera.far = far;
        camera.updateProjectionMatrix();
      }
      const horizontal = distance * Math.cos(pitch);
      camera.position.set(
        tx + horizontal * Math.sin(yaw),
        0.4 + distance * Math.sin(pitch),
        tz + horizontal * Math.cos(yaw)
      );
      camera.lookAt(tx, 0.4, tz);
      camera.updateMatrixWorld();
      key.position.set(tx - 8, 15, tz - 8);
      key.target.position.set(tx, 0, tz);
      // A tall screen can otherwise look past the level into an unrelated part of the atlas.
      // Always include every cell in the room and all cells the original TIC camera would draw.
      const mx = Math.floor(frame.camera.x / 8),
        mz = Math.floor(frame.camera.y / 8);
      boundaries[0].constant = -Math.min(0, mx);
      boundaries[1].constant = Math.max(frame.map.width + 1, mx + 31);
      boundaries[2].constant = -Math.min(0, mz);
      boundaries[3].constant = Math.max(frame.map.height + 1, mz + 18);
      studentDeck.set(cx, cz);
      syncGround(frame, tx, tz);
      syncDoorModels(frame);
      reflectSignals(frame, cx, cz);
      const owners = new Map(frame.entities.map((e) => [e.id, e]));
      for (const e of frame.entities) {
        if (!walkers.has(e.kind)) continue;
        let g = gaits.get(e.id);
        if (!g) {
          g = { tick: -1, x: e.x, z: e.y, phase: 0, lift: 0, lean: 0 };
          gaits.set(e.id, g);
        }
        if (g.tick === frame.tick) continue;
        const distance = Math.hypot(e.x - g.x, e.y - g.z) * unit;
        const moving = distance > 0.001 && distance < 2 && !frame.dialog && !e.dead && !e.stun;
        if (moving) g.phase += distance * 4.7;
        g.lift = moving ? 0.076 * Math.abs(Math.sin(g.phase)) : 0;
        g.lean = moving ? 0.034 * Math.sin(g.phase) : 0;
        g.tick = frame.tick;
        g.x = e.x;
        g.z = e.y;
      }
      for (const id of gaits.keys()) if (!owners.has(id)) gaits.delete(id);
      fxCount = shadowCount = spriteCount = 0;
      const emitted = new Set(),
        shadowed = new Set();
      for (const cmd of frame.draws) {
        if (cmd.layer !== 'world') continue;
        const owner = owners.get(cmd.owner);
        if (opOutside(owner)) continue;
        if (cmd.op === 'spr') {
          // pl is intentionally drawn twice in the Lua drawManager.
          if (owner?.kind === 'player') {
            const key = cmd.args.join(',');
            if (emitted.has(key)) continue;
            emitted.add(key);
          }
          sprite(frame, cmd, owner, gaits.get(cmd.owner), shadowed);
        } else {
          const start = fxCount;
          primitive(frame, cmd, owner);
          // Keep native bullets, enemy attack telegraphs and health indicators readable.
          // Unowned ambient dust and artifact decorations do not open holes through the hull.
          cue.array.fill(owner && owner.kind !== 'torchFire' ? 1 : 0, start, fxCount);
        }
      }
      const sparkStart = fxCount;
      const burnSprite = 210 + Math.floor(frame.tick / 30) % 2;
      for (const { mesh } of chunks.values()) {
        for (const cell of mesh.geometry.userData.elementCells) terrainElement(cell, burnSprite);
        for (const { x, z, facing } of mesh.geometry.userData.checkpoints) {
          const id = palacePortalFrames[Math.floor(frame.tick / 10) % 3];
          const lift = (Math.floor(frame.tick / 30) % 2) * 2 * unit;
          const gate = placeSculpt(id, 2, 2, 14, 'prop', x, 0.025 + lift, z, 1, 0, facing);
          gate.layers.enable(featureLayer);
          addShadow(x, z, 1.84, 1.36);
          for (let i = 0; i < 6; i++) {
            const phase = (lavaTime.value * 0.52 + i / 6) % 1;
            const angle = phase * Math.PI * 2 + i * 2.4;
            const size = 0.13 * Math.sin(phase * Math.PI);
            const lateral = Math.cos(angle) * 0.62, depth = Math.sin(angle) * 0.36;
            addFx(x + lateral * Math.cos(facing) + depth * Math.sin(facing), 0.22 + phase * 1.8,
              z - lateral * Math.sin(facing) + depth * Math.cos(facing), size, size * 1.8, size, i % 2 ? 8 : 15);
          }
        }
      }
      cue.array.fill(0, sparkStart, fxCount);
      for (let i = spriteCount; i < spriteMeshes.length; i++) spriteMeshes[i].visible = false;
      shadow.count = shadowCount;
      shadow.instanceMatrix.needsUpdate = true;
      fx.count = fxCount;
      cue.needsUpdate = true;
      fx.instanceMatrix.needsUpdate = true;
      if (fx.instanceColor) fx.instanceColor.needsUpdate = true;
      const skyRows = Math.max(1, ((camera.top - camera.bottom) * 8) / 136);
      back.tex.repeat.set((((logicalWidth / logicalHeight) * 136) / 240) * skyRows, skyRows);
      back.tex.offset.x = (-frame.tick * 3) / 240;
      skySample.set(
        back.tex.repeat.x / logicalWidth,
        back.tex.repeat.y / logicalHeight,
        back.tex.offset.x,
        0
      );
      if (wallCutaway) {
        renderCutawayMask();
        projectedStudent.set(cx, .85, cz).project(camera);
      }
      pixelLook?.begin(logicalWidth, logicalHeight, projectedStudent, splats.uniforms.pixelsPerUnit.value);
      drawWorld();
      if (wallCutaway && pixelLook) {
        pixelLook.beginReveal();
        const updateShadows = renderer.shadowMap.autoUpdate;
        renderer.shadowMap.autoUpdate = false;
        revealStudent.value = true;
        drawWorld();
        revealStudent.value = false;
        renderer.shadowMap.autoUpdate = updateShadows;
      }
      pixelLook?.present();
    }

    function drawWorld() {
      renderer.clear();
      renderer.render(back.scene, back.cam);
      renderer.clearDepth();
      renderer.render(scene, camera);
    }
    function opOutside(e) {
      if (!e) return false;
      const x = e.x * unit,
        z = e.y * unit,
        margin = 6;
      return (
        x + e.w * unit < visibleDeck.minX - margin ||
        x > visibleDeck.maxX + margin ||
        z + e.h * unit < visibleDeck.minZ - margin ||
        z > visibleDeck.maxZ + margin
      );
    }

    let presentation;
    function drawPresentation(screen, frame, promptRect) {
      if (!presentation) {
        // The observatory uses the same tile stamps, extruded sides and nearest-filtered atlas
        // as a room. Its metalwork is outside the playable map's clipping planes.
        const material = new T.MeshLambertMaterial({ map: atlas.texture, vertexColors: true });
        const stationWall = (width, height, tile) => {
          const wall = new T.Group();
          const map = { x: 0, y: 0, tiles: new Uint8Array(cart.map.length) };
          const occupied = new Set(), stride = Math.ceil(width / 8);
          for (let z = 0; z < height; z++) {
            for (let x = 0; x < width; x++) {
              const id = tile(x, z, width, height);
              if (!id) continue;
              map.tiles[z * mapWidth + x] = id;
              occupied.add((z >> 3) * stride + (x >> 3));
            }
          }
          for (const c of occupied) wall.add(buildChunk(map, 1, c % stride, Math.floor(c / stride), material));
          return wall;
        };
        presentation = window.createVoxelPresentation(splats, pixelLook, stationWall, makeStoryTendrils);
      }
      return presentation.draw(renderer, canvas, screen, frame, promptRect);
    }
    return { draw, drawPresentation, setLavaStyle, orbit, groundPoint, walkDirection };
  };
})();
