// The title lettering is built from the cartridge's individual sign tiles, bent into neon tubes.
(() => {
  const T = window.THREE;
  const unitCube = new T.BoxGeometry(1, 1, 1);
  const enamel = new T.MeshLambertMaterial();
  // Lit gas ignores the stage lights; only the glass, backer and hardware are shaded.
  const glow = new T.MeshBasicMaterial();
  const paint = new T.Color();
  const piece = new T.Object3D();

  // Coordinates match the 240 x 136 title composition: left, top and front face.
  function blocks(parent, name, assemble, material = enamel) {
    const cells = [];
    assemble((x, y, z, w, h, d, color) => cells.push([x, y, z, w, h, d, color]));
    const mesh = new T.InstancedMesh(unitCube, material, Math.max(1, cells.length));
    mesh.count = cells.length;
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    cells.forEach(([x, y, z, w, h, d, color], i) => {
      piece.position.set(x + w / 2, -y - h / 2, z - d / 2);
      piece.scale.set(w, h, d);
      piece.updateMatrix();
      mesh.setMatrixAt(i, piece.matrix);
      mesh.setColorAt(i, paint.set(color));
    });
    parent.add(mesh);
    return mesh;
  }

  // Share the title neon tubes' exact voxel pitch (2.48 / 4 = 0.62) across the border architecture.
  const voxel = 2.48 / 4;

  function hull(group) {
    const frame = new T.Group();
    frame.name = 'Title bay frame';
    group.add(frame);
    // In-game space-station palette: broad smooth steel slabs, deep recessed shadow walls,
    // external clamped pipes, warm brass pier caps and tiny classroom-console indicator pips.
    const topLight = '#96a7a5',
      slab = '#8d9599',
      steel = '#73868b',
      wall = '#536971',
      shadow = '#394e56',
      deep = '#243039',
      seam = '#171a28',
      brass = '#b48645',
      amber = '#dd9d58',
      pipGreen = '#afcf70',
      pipCream = '#eff0dc';

    let built = [];
    let geometries = [];
    let lastW = 0,
      lastH = 0;

    function clear() {
      for (const mesh of built) frame.remove(mesh);
      for (const geo of geometries) geo.dispose();
      built = [];
      geometries = [];
    }

    // Build unscaled 1:1 voxel architecture sized to the current viewport so voxels stay square.
    function rebuild(width, height) {
      clear();
      const bleed = 4;
      const W = Math.ceil(width / voxel) + bleed * 2;
      const H = Math.ceil(height / voxel) + bleed * 2;
      const ox = 120 - (W * voxel) / 2;
      const oy = 68 - (H * voxel) / 2;

      const recessedCells = [];
      const solidCells = [];
      const put = (list) => (x, y, z, w, h, d, color) => {
        if (w <= 0 || h <= 0 || d <= 0) return;
        list.push([ox + (x + w / 2) * voxel, -(oy + (y + h / 2) * voxel), (z - d / 2) * voxel, w * voxel, h * voxel, d * voxel, 0, color]);
      };
      const putBar = (list) => (cx, cy, z, len, thick, d, angle, color) => {
        if (len <= 0 || thick <= 0 || d <= 0) return;
        list.push([ox + cx * voxel, -(oy + cy * voxel), (z - d / 2) * voxel, len * voxel, thick * voxel, d * voxel, -angle, color]);
      };
      const base = put(recessedCells);
      const cap = put(solidCells);
      const baseBar = putBar(recessedCells);
      const capBar = putBar(solidCells);

      const matCache = new Map();
      const slabMat = (color) => {
        if (!matCache.has(color)) matCache.set(color, new T.MeshLambertMaterial({ color }));
        return matCache.get(color);
      };
      function extrudePoly(name, pts, z, d, color, cast, receive) {
        const shape = new T.Shape();
        pts.forEach(([x, y], i) => {
          const wx = ox + x * voxel,
            wy = -(oy + y * voxel);
          if (i === 0) shape.moveTo(wx, wy);
          else shape.lineTo(wx, wy);
        });
        shape.closePath();
        const geo = new T.ExtrudeGeometry(shape, { depth: d * voxel, bevelEnabled: false });
        geometries.push(geo);
        const mesh = new T.Mesh(geo, slabMat(color));
        mesh.name = name;
        mesh.position.z = (z - d) * voxel;
        mesh.castShadow = cast;
        mesh.receiveShadow = receive;
        frame.add(mesh);
        built.push(mesh);
      }

      const xL = bleed,
        xR = W - bleed,
        yT = bleed,
        yB = H - bleed;

      // 1. TOP BULKHEAD SPAN — overhanging smooth parapet over a recessed ribbed shadow beam.
      const topLeftEnd = xL + 52,
        topRightStart = xR - 52;
      if (topRightStart > topLeftEnd) {
        const sw = topRightStart - topLeftEnd;
        // Deep recessed lower hull girder with horizontal shadow channel and rhythmic ribs.
        base(topLeftEnd, 0, 2, sw, yT + 16, 16, shadow);
        base(topLeftEnd, yT + 11, 2, sw, 4, 6, deep);
        base(topLeftEnd, yT + 15, 2.5, sw, 1, 14, wall);
        for (let rx = topLeftEnd + 8; rx <= topRightStart - 10; rx += 16)
          base(rx, yT + 11, 3.5, 3, 4, 4, wall);
        // Broad smooth overhanging upper parapet slab (calm clean plane).
        cap(topLeftEnd, 0, 8, sw, yT + 10, 7, slab);
        cap(topLeftEnd, yT + 9, 8.5, sw, 2, 3, topLight);
        cap(topLeftEnd, yT + 10.5, 7, sw, 1, 6, wall);
        // Subtle vertical panel expansion seams along the broad steel parapet.
        for (let sx = topLeftEnd + 44; sx < topRightStart - 28; sx += 48)
          cap(sx, 0, 8.2, 1, yT + 9, 1.5, wall);

        // One compact telemetry console bay on the upper-left deck (classroom motif).
        if (sw >= 110) {
          const cx = topLeftEnd + 16;
          cap(cx - 2, yT + 3, 9.8, 42, 8, 3, wall);
          cap(cx - 1, yT + 3, 10.4, 40, 1.5, 1.5, topLight);
          cap(cx, yT + 4.5, 9.3, 38, 5, 1.8, deep);
          // Recessed horizontal louver bars + three crisp 2v indicator pips.
          cap(cx + 18, yT + 5.5, 9.9, 8, 1, 1.2, steel);
          cap(cx + 18, yT + 7.5, 9.9, 8, 1, 1.2, wall);
          cap(cx + 29, yT + 5.5, 9.9, 7, 1, 1.2, steel);
          cap(cx + 29, yT + 7.5, 9.9, 7, 1, 1.2, wall);
          cap(cx + 3, yT + 6, 10.1, 2, 2, 1.2, pipCream);
          cap(cx + 7, yT + 6, 10.1, 2, 2, 1.2, pipGreen);
          cap(cx + 11, yT + 6, 10.1, 2, 2, 1.2, amber);
          // Balanced structural clamp bracket toward the right side of the top girder.
          const bx = topRightStart - 34;
          cap(bx, yT + 1, 10, 14, 11, 4, wall);
          cap(bx + 2, yT + 1, 11, 10, 10, 2.5, slab);
          cap(bx + 2, yT + 9, 11.4, 10, 1.5, 1.2, topLight);
          cap(bx + 3, yT + 5, 11.5, 2, 2, 1.2, topLight);
          cap(bx + 9, yT + 5, 11.5, 2, 2, 1.2, topLight);
        }
      }

      // 2. BOTTOM DECK PARAPET — grounded two-tier station wall with twin shadow grooves.
      const botLeftEnd = xL + 52,
        botRightStart = xR - 52;
      if (botRightStart > botLeftEnd) {
        const sw = botRightStart - botLeftEnd;
        const sillY = yB - 16;
        // Deep hull foundation & recessed lower wall with twin horizontal grooves.
        base(botLeftEnd, sillY, 3, sw, H - sillY, 15, shadow);
        base(botLeftEnd, sillY + 6, 3.5, sw, 3, 5, deep);
        base(botLeftEnd, sillY + 11, 3.5, sw, 3, 5, deep);
        for (let rx = botLeftEnd + 8; rx <= botRightStart - 10; rx += 16) {
          base(rx, sillY + 6, 4.5, 3, 3, 3, wall);
          base(rx, sillY + 11, 4.5, 3, 3, 3, wall);
        }
        // Calm smooth overhanging top sill slab catching light along its upper edge.
        cap(botLeftEnd, sillY, 8, sw, 6, 6, slab);
        cap(botLeftEnd, sillY, 9, sw, 2, 3, topLight);
        cap(botLeftEnd, sillY + 5, 7, sw, 2, 4, wall);
        // Heavy baseboard girder along the lower edge.
        cap(botLeftEnd, yB - 2, 7.5, sw, bleed + 2, 5, wall);
        // Subtle panel seams + two symmetric deck anchor clamp brackets.
        for (let sx = botLeftEnd + 44; sx < botRightStart - 28; sx += 48)
          cap(sx, sillY + 2, 8.2, 1, 4, 1.2, wall);
        if (sw >= 120) {
          for (const bx of [botLeftEnd + 24, botRightStart - 38]) {
            cap(bx, sillY + 1, 10, 14, 15, 5, wall);
            cap(bx + 2, sillY + 1, 11, 10, 13, 3, slab);
            cap(bx + 2, sillY + 1, 11.5, 10, 2, 1.5, topLight);
            cap(bx + 3, sillY + 10, 11.5, 2, 2, 1.2, topLight);
            cap(bx + 9, sillY + 10, 11.5, 2, 2, 1.2, topLight);
          }
        }
      }

      // 3. LEFT & RIGHT SIDE WALLS + EXTERNAL FLANGED SPACE-STATION CONDUIT PIPES!
      const sideTop = yT + 40,
        sideBot = yB - 40;
      if (sideBot > sideTop) {
        const sh = sideBot - sideTop;
        for (const right of [0, 1]) {
          // Outer armored bulkhead strut hugging the viewport edge.
          const wx = right ? xR - 6 : 0;
          const ww = bleed + 6;
          base(wx, sideTop, 2, ww, sh, 16, shadow);
          cap(wx, sideTop, 7, ww, sh, 6, slab);
          cap(right ? xR - 6 : xL + 4, sideTop, 7.5, 2, sh, 4, topLight);
          base(right ? xR - 7 : xL + 6, sideTop, 3, 1, sh, 14, deep);

          // External flanged conduit pipe running parallel over the starfield!
          const px = right ? xR - 11 : xL + 8;
          // Pipe elbow stubs plugging cleanly into the top and bottom corner bastions.
          cap(right ? xR - 11 : xL + 6, sideTop - 2, 3.5, 5, 4, 6, wall);
          cap(right ? xR - 11 : xL + 6, sideBot - 2, 3.5, 5, 4, 6, wall);
          // Main vertical pipe barrel (3v wide, stepped cylindrical shading).
          cap(px, sideTop, 2.5, 3, sh, 5, wall);
          cap(px + (right ? 0 : 1), sideTop, 3.2, 2, sh, 3, steel);
          cap(px + 1, sideTop, 3.8, 1, sh, 1.5, slab);

          // Periodic chunky 3D pipe clamp collars + mounting strut back to the hull wall.
          const pitch = 34;
          const count = Math.max(1, Math.floor((sh - 16) / pitch));
          const first = sideTop + Math.floor((sh - (count - 1) * pitch) / 2) - 2;
          for (let i = 0; i < count; i++) {
            const cy = first + i * pitch;
            // Strut arm anchoring the pipe collar to the side wall.
            base(right ? xR - 9 : xL + 5, cy + 1, 2.5, 4, 3, 4, deep);
            // Chunky 5v x 5v x 8v flanged joint collar.
            cap(px - 1, cy, 4.5, 5, 5, 8, wall);
            cap(px - 1, cy, 5.2, 5, 1, 3, topLight);
            cap(px, cy + 2, 5.0, 3, 1, 2, seam);
            cap(px - 1, cy + 4, 4.8, 5, 1, 3, steel);
          }
        }
      }

      // 4. FOUR CHUNKY 3D CORNER BASTION PIERS — angled diagonally across the inner corner.
      for (const [right, bottom] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1]
      ]) {
        const mx = (x) => (right ? xR - x : xL + x);
        const my = (y) => (bottom ? yB - y : yT + y);
        // Local corner coordinates: (0, 0) is the visible viewport corner, positive moves inward.
        const cBase = (x, y, z, w, h, d, color) =>
          base(right ? xR - x - w : xL + x, bottom ? yB - y - h : yT + y, z, w, h, d, color);
        const cCap = (x, y, z, w, h, d, color) =>
          cap(right ? xR - x - w : xL + x, bottom ? yB - y - h : yT + y, z, w, h, d, color);
        const cBar = (fn, x1, y1, x2, y2, z, thick, d, color) => {
          const ax = mx(x1),
            ay = my(y1),
            bx = mx(x2),
            by = my(y2);
          const dx = bx - ax,
            dy = by - ay;
          fn((ax + bx) / 2, (ay + by) / 2, z, Math.hypot(dx, dy), thick, d, Math.atan2(dy, dx), color);
        };

        // Deep hull foundation with a clean diagonal inner corner receding 18v into space.
        extrudePoly(
          'Title bay corner foundation',
          [
            [mx(-bleed), my(-bleed)],
            [mx(54), my(-bleed)],
            [mx(54), my(23)],
            [mx(37), my(40)],
            [mx(-bleed), my(40)]
          ],
          2,
          18,
          shadow,
          true,
          true
        );

        // Deep horizontal hull rib channels & trim lip following the foundation's diagonal cut.
        cBase(0, 26, 3, 47, 3, 5, deep);
        cBase(0, 32, 3, 41, 3, 5, deep);
        for (let rx = 8; rx <= 38; rx += 10) {
          if (rx <= 40) cBase(rx, 26, 4.2, 3, 3, 3, wall);
          if (rx <= 34) cBase(rx, 32, 4.2, 3, 3, 3, wall);
        }
        cBase(0, 38, 3.5, 37, 2, 15, wall);
        cBar(baseBar, 54, 22.8, 36.8, 39.2, 3.5, 2.0, 15, wall);

        // Broad smooth overhanging parapet cap (z = +9) with a clean diagonal inner slope!
        extrudePoly(
          'Title bay corner parapet',
          [
            [mx(-bleed), my(-bleed)],
            [mx(52), my(-bleed)],
            [mx(52), my(21)],
            [mx(33), my(36)],
            [mx(-bleed), my(36)]
          ],
          9,
          8,
          slab,
          true,
          false
        );
        // Crisp 2v bright catchlight bevels tracing the right, diagonal, and bottom edges.
        cCap(50, 0, 9.8, 2, 21, 3, topLight);
        cBar(capBar, 51.2, 20.6, 32.8, 35.2, 9.8, 2.0, 3, topLight);
        cCap(0, 34, 9.8, 33, 2, 3, topLight);
        // Under-lip vertical skirt casting a crisp dark edge under the diagonal & bottom overhang.
        cBar(capBar, 52, 21.8, 33.4, 36.6, 7.5, 2.0, 6, wall);
        cCap(0, 36, 7.5, 34, 2, 6, wall);

        // Recessed architectural machinery pocket on the horizontal shoulder (clean + focused).
        cBase(26, 5, 7, 20, 12, 4, deep);
        cCap(27, 6, 8, 18, 10, 3, wall);
        for (const sx of [29, 34, 39]) {
          cCap(sx, 8, 9, 3, 6, 2, steel);
          cCap(sx, 8, 9.5, 3, 1, 1, topLight);
        }

        // Signature freight-gate pier turret cap at the bastion corner (z = +12)!
        cCap(4, 4, 11.5, 18, 20, 4, wall);
        cCap(5, 5, 12.2, 16, 18, 2.5, slab);
        cCap(5, bottom ? 21 : 5, 12.8, 16, 2, 1.2, topLight);
        cCap(5, bottom ? 5 : 21, 12.5, 16, 2, 1.2, steel);
        // Recessed warm copper/brass docking socket cap (direct nod to the in-game gate piers!).
        cCap(8, 9, 12.0, 10, 9, 2, deep);
        cCap(9, 10, 12.8, 8, 7, 1.8, brass);
        cCap(10, bottom ? 14 : 11, 13.3, 6, 2, 1.0, amber);
        cCap(10, bottom ? 11 : 15, 12.6, 6, 1, 1.0, shadow);

        // Crisp 2v corner studs/rivets matching the in-game parapet corners.
        for (const [rx, ry] of [
          [46, 16],
          [29, 29],
          [8, 29]
        ]) {
          cCap(rx, ry, 9.8, 2, 2, 1.2, deep);
          cCap(rx, ry, 10.3, 2, 1, 0.8, topLight);
        }
      }

      // Assemble into two instanced meshes: recessed walls receive shadows; protruding caps cast them.
      const buildMesh = (name, cells, cast, receive) => {
        const mesh = new T.InstancedMesh(unitCube, enamel, Math.max(1, cells.length));
        mesh.count = cells.length;
        mesh.name = name;
        mesh.castShadow = cast;
        mesh.receiveShadow = receive;
        cells.forEach(([x, y, z, w, h, d, rot, color], i) => {
          piece.position.set(x, y, z);
          piece.rotation.set(0, 0, rot);
          piece.scale.set(w, h, d);
          piece.updateMatrix();
          mesh.setMatrixAt(i, piece.matrix);
          mesh.setColorAt(i, paint.set(color));
        });
        piece.rotation.set(0, 0, 0);
        frame.add(mesh);
        built.push(mesh);
      };
      buildMesh('Title bay recessed hull', recessedCells, true, true);
      buildMesh('Title bay architecture', solidCells, true, false);
    }

    return (width, height) => {
      if (width === lastW && height === lastH) return;
      lastW = width;
      lastH = height;
      rebuild(width, height);
    };
  }

  // The cover's own colors as neon: peach-cream top lights over electric-pink tubes, with the
  // navy squares and steel-blue rims kept as the backer behind them. Ramps run rim -> core.
  const neon = {
    lit: ['#b83068', '#fc589c', '#ff9cc6', '#ffe4f0', '#de7153', '#f28c74', '#ffcf9e', '#ffe9bc'],
    off: ['#42334c', '#694769', '#694769', '#995581', '#59452d', '#785835', '#785835', '#996c39'],
    halo: ['#8a2a60', '#5a1f45']
  };
  // Each sprite pixel is cut into 4 x 4 voxels, so a two-pixel stroke becomes a round eight-voxel tube.
  const sub = 4,
    margin = 6,
    reach = [];
  for (let dy = -margin; dy <= margin; dy++)
    for (let dx = -margin; dx <= margin; dx++) {
      const d = Math.hypot(dx, dy);
      if (d && d <= margin) reach.push([dx, dy, d]);
    }
  reach.sort((a, b) => a[2] - b[2]);

  function word(group, stage, ids, scale) {
    const row = new T.Group();
    row.position.z = 3.7;
    group.add(row);
    const pixels = window.MadCartridge.pixels,
      width = ids.length * 8;
    const cols = width * sub + margin * 2,
      rows = 8 * sub + margin * 2,
      cell = scale / sub;
    const inside = new Uint8Array(cols * rows),
      depth = new Float32Array(cols * rows),
      owner = new Int8Array(cols * rows);
    for (let gy = 0; gy < rows; gy++)
      for (let gx = 0; gx < cols; gx++) {
        const u = Math.floor((gx - margin) / sub),
          v = Math.floor((gy - margin) / sub);
        if (u < 0 || u >= width || v < 0 || v >= 8) continue;
        const ink = pixels[ids[u >> 3] * 64 + v * 8 + (u & 7)];
        inside[gy * cols + gx] = ink !== 0 && ink !== 1 ? 1 : 0;
      }
    // Distance to the other side of the tube wall: inward it shapes the glass, outward the glow.
    for (let gy = 0; gy < rows; gy++)
      for (let gx = 0; gx < cols; gx++) {
        const i = gy * cols + gx,
          inner = inside[i];
        depth[i] = margin + 1;
        owner[i] = -1;
        for (const [dx, dy, d] of reach) {
          const x = gx + dx,
            y = gy + dy;
          const other = x >= 0 && y >= 0 && x < cols && y < rows ? inside[y * cols + x] : 0;
          if (other !== inner) {
            depth[i] = d;
            owner[i] = Math.floor(((inner ? gx : x) - margin) / (sub * 8));
            break;
          }
        }
        if (inner) owner[i] = Math.floor((gx - margin) / (sub * 8));
      }
    const left = (-width / 2) * scale - margin * cell,
      top = -4 * scale - margin * cell;
    // Merge horizontal runs that share a key into one voxel bar.
    function runs(box, keyOf, place) {
      for (let gy = 0; gy < rows; gy++)
        for (let gx = 0; gx < cols; ) {
          const key = keyOf(gy * cols + gx, gx, gy);
          let end = gx + 1;
          while (end < cols && key !== null && keyOf(gy * cols + end, end, gy) === key) end++;
          if (key !== null) place(box, key, left + gx * cell, top + gy * cell, (end - gx) * cell, cell);
          gx = end;
        }
    }
    const level = (d) => (d < 1.5 ? 0 : d < 2.5 ? 1 : d < 3.5 ? 2 : 3);
    const swell = [0.8, 1.3, 1.6, 1.75];
    const standoff = 1.7;
    const theme = neon;
    // Extend the cream-peach top light slightly further down the upper stroke of each letter.
    const lit = (i) => level(depth[i]) + (Math.floor(i / cols) - margin < 7 ? 4 : 0);

    // The contour-cut backer: a dark acrylic slab whose outline follows the letters.
    const sign = new T.Group();
    sign.name = 'Cast title letters';
    row.add(sign);
    const backer = blocks(sign, 'Neon backer', (box) =>
      runs(
        box,
        (i) => (inside[i] || depth[i] <= 5.2 ? (inside[i] || depth[i] <= 4.2 ? 'face' : 'rim') : null),
        (box, key, x, y, w, h) =>
          key === 'face' ? box(x, y, 0, w, h, 4.2, '#172954') : box(x, y, -0.35, w, h, 3.85, '#5f8ba8')
      )
    );
    backer.receiveShadow = true;

    const letters = ids.map((_, n) => {
      const letter = new T.Group();
      letter.name = 'Neon letter';
      sign.add(letter);
      const mine = (i) => owner[i] === n;
      // Light spill on the backer, stippled where it fades into the dark acrylic.
      const halo = blocks(
        letter,
        'Neon glow',
        (box) =>
          runs(
            box,
            (i, gx, gy) => {
              if (!mine(i) || depth[i] > 3.6) return null;
              if (inside[i] || depth[i] < 1.6) return 0;
              return depth[i] < 2.6 || (gx + gy) % 2 ? 1 : null;
            },
            (box, key, x, y, w, h) => box(x, y, 0.08, w, h, 0.1, theme.halo[key])
          ),
        glow
      );
      const tube = (palette, material, name) =>
        blocks(
          letter,
          name,
          (box) => {
            runs(
              box,
              (i) => (inside[i] && mine(i) ? lit(i) : null),
              (box, key, x, y, w, h) => box(x, y, standoff + swell[key & 3], w, h, swell[key & 3], palette[key])
            );
          },
          material
        );
      const glowing = tube(theme.lit, glow, 'Lit neon tube');
      const off = tube(theme.off, enamel, 'Unlit neon tube');
      off.visible = false;
      glowing.castShadow = off.castShadow = true;
      glowing.receiveShadow = off.receiveShadow = false;
      halo.castShadow = halo.receiveShadow = false;
      return { lit: glowing, off, halo };
    });

    // Two insulating posts per letter carry the tube off the backer.
    blocks(sign, 'Neon standoffs', (box) => {
      for (let n = 0; n < ids.length; n++)
        for (const half of [0, 1]) {
          let best = -1,
            bestDepth = 0;
          for (let gy = margin + half * sub * 4; gy < margin + (half + 1) * sub * 4; gy++)
            for (let gx = margin + n * sub * 8; gx < margin + (n + 1) * sub * 8; gx++) {
              const i = gy * cols + gx;
              if (inside[i] && depth[i] > bestDepth) (best = i), (bestDepth = depth[i]);
            }
          if (best < 0) continue;
          const x = left + (best % cols) * cell,
            y = top + Math.floor(best / cols) * cell;
          box(x - cell * 0.5, y - cell * 0.5, standoff, cell * 2, cell * 2, standoff, '#536971');
        }
    });
    return { row, letters };
  }

  function menu(group, stage, tall) {
    const rack = new T.Group();
    group.add(rack);
    const x = tall ? 43 : 79,
      w = tall ? 154 : 82;
    const h = tall ? 34 : 9,
      pitch = tall ? 38 : 10;
    blocks(rack, 'Menu key housing', (box) => {
      box(x - 2, -2, -1.5, w + 4, pitch + h + 4, 4, '#213441');
      box(x - 3, -1, -1.5, w + 6, pitch + h + 2, 4, '#213441');
      for (const y of [0, pitch]) {
        box(x, y, 0, w, h, tall ? 3 : 2, '#2a3c46');
        box(x + 1, y, 0.3, w - 2, 1, 1, '#465963');
      }
    });
    const indicator = new T.Group();
    rack.add(indicator);
    blocks(indicator, 'Selected key', (box) => {
      box(x + 1, 1, 1, 2, h - 2, 1, '#a5ce70');
    });
    const scale = tall ? 1.85 : 1.1;
    const labels = ['start game', 'credits'].map((label, i) =>
      ['#c5d0c8', '#d7f497'].map((color) =>
        stage.text(rack, label, x + (tall ? 17 : 10), pitch * i + (h - 6 * scale) / 2, 1.3, {
          color,
          scale,
          depth: 0.85
        })
      )
    );
    let bounds;
    return {
      rack,
      get bounds() { return bounds; },
      update(top, selection) {
        if (!bounds || rack.position.y !== -top) {
          rack.position.y = -top;
          bounds = labels.map((_, i) => [x, top + i * pitch - 0.5, w, h + 1]);
        }
        labels.forEach(([normal, active], i) => {
          normal.visible = i !== selection;
          active.visible = i === selection;
        });
        indicator.position.y = -selection * pitch;
      }
    };
  }

  window.createVoxelTitleScene = function createVoxelTitleScene(stage) {
    const group = new T.Group();
    group.name = 'Title observatory';
    const fitWindow = hull(group);
    const sign = new T.Group();
    sign.name = 'Copper title';
    group.add(sign);
    const madSign = word(sign, stage, [167, 168, 169], 2.35);
    const physicistSign = word(sign, stage, [170, 183, 184, 185, 186, 200, 186, 185, 187], 2.48);
    const mad = madSign.row,
      physicist = physicistSign.row;
    // One tired tube stutters now and then, like an old shop sign warming up.
    const tired = physicistSign.letters[5];
    function stutter(t) {
      const p = t % 480;
      return (p >= 300 && p < 304) || (p >= 309 && p < 312) || (p >= 320 && p < 338) || (p >= 343 && p < 346);
    }
    // Each sign drifts on all three axes at unrelated slow rates, so the pose never repeats exactly.
    const wave = (t, rate, phase) => Math.sin(t * rate + phase);
    const version = stage.text(group, 'v' + window.gameVersion, 0, 0, 0, {
      color: '#c5d6cd',
      depth: 0.55,
      small: true, overSky: true
    });
    const wide = menu(group, stage, false),
      tall = menu(group, stage, true);
    let activeMenu = wide;
    return {
      group,
      get menuBounds() {
        return activeMenu.bounds;
      },
      update(frame, screen, portrait = false, visibleHeight = 320, promptTop, visibleWidth = 240) {
        const extra = portrait ? Math.max(0, (visibleHeight - 136) / 2) : 0;
        fitWindow(visibleWidth, visibleHeight);
        // Read both rows' one-pixel bob directly from the sprites drawn by the cartridge.
        const madY = frame.draws?.find((draw) => draw.op === 'spr' && draw.args[0] === 167)?.args[2] ?? 28;
        const physicistY = frame.draws?.find((draw) => draw.op === 'spr' && draw.args[0] === 170)?.args[2] ?? 52;
        sign.position.set(121, -(portrait ? 46 - extra * 0.28 : 46), 0);
        sign.scale.setScalar(portrait ? 1.1 : 1);
        mad.position.y = 42 - madY;
        physicist.position.y = 36 - physicistY;
        // The two signs lean in opposite directions and drift gently around x, y and z.
        const t = frame.tick || 0;
        mad.rotation.set(
          0.08 + 0.09 * wave(t, 0.0131, 0.4),
          -0.3 + 0.16 * wave(t, 0.0089, 0),
          -0.05 + 0.05 * wave(t, 0.0113, 1.9)
        );
        physicist.rotation.set(
          -0.08 + 0.07 * wave(t, 0.0117, 2.6),
          0.14 + 0.1 * wave(t, 0.0077, 1.1),
          0.045 + 0.025 * wave(t, 0.0103, 4.2)
        );
        const dark = stutter(t);
        tired.lit.visible = tired.halo.visible = !dark;
        tired.off.visible = dark;
        const versionY = portrait ? 100 + extra : 108;
        // Reserve a line below the two tall keys when a portrait window is nearly square.
        const menuTop = portrait ? Math.min(87 + extra * 0.03, versionY - 79) : 88.5;
        const versionScale = portrait ? 1.35 : 1;
        version.scale.setScalar(versionScale);
        const versionRight = 120 + visibleWidth / 2 - 41;
        version.position.set(versionRight - version.name.length * 4 * versionScale, -versionY, 0);
        activeMenu = portrait ? tall : wide;
        wide.rack.visible = !portrait;
        tall.rack.visible = portrait;
        activeMenu.update(menuTop, frame.menuSelection === 'credits' ? 1 : 0);
      }
    };
  };
})();
