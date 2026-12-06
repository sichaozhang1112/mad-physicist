// The title lettering is built from the cartridge's individual enamel sign tiles.
(() => {
  const T = window.THREE;
  const unitCube = new T.BoxGeometry(1, 1, 1);
  const enamel = new T.MeshLambertMaterial();
  const paint = new T.Color();
  const piece = new T.Object3D();

  // Coordinates match the 240 x 136 title composition: left, top and front face.
  function blocks(parent, name, assemble) {
    const cells = [];
    assemble((x, y, z, w, h, d, color) => cells.push([x, y, z, w, h, d, color]));
    const mesh = new T.InstancedMesh(unitCube, enamel, cells.length);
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

  function hull(group) {
    const { map, pixels, palette } = window.MadCartridge;
    const frame = new T.Group();
    frame.name = 'Title bay frame';
    group.add(frame);
    // drawMenu() overlays the map at (120,119) using color 1 as its window opening.
    const xs = [0, 64, 176, 240], ys = [0, 32, 112, 136];
    const slices = [];
    function sample(x, y) {
      const id = map[(119 + (y >> 3)) * 240 + 120 + (x >> 3)];
      return pixels[id * 64 + (y & 7) * 8 + (x & 7)];
    }
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        if (row === 1 && col === 1) continue;
        const w = xs[col + 1] - xs[col], h = ys[row + 1] - ys[row];
        const lines = Array.from({ length: h }, (_, y) =>
          Uint8Array.from({ length: w }, (_, x) => sample(xs[col] + x, ys[row] + y))
        );
        const panel = blocks(frame, 'Title bay casting', (box) => {
          for (let y = 0; y < h;) {
            const line = lines[y];
            let endY = y + 1;
            while (endY < h && lines[endY].every((ink, x) => ink === line[x])) endY++;
            for (let x = 0; x < w;) {
              const ink = line[x];
              let endX = x + 1;
              while (endX < w && line[endX] === ink) endX++;
              if (ink !== 1) {
                const lip = ink === 10 ? 0 : ink === 11 ? 0.8 : 1.45;
                box(x, y, lip, endX - x, endY - y, lip + 5, palette[ink]);
              }
              x = endX;
            }
            y = endY;
          }
        });
        // The broad metal bands are lit by their relief; self-shadow dithering muddies the seams.
        panel.receiveShadow = false;
        slices.push({ panel, row, col, w, h });
      }
    }

    // Keep the stepped shoulders and fluted posts the same size on wide and tall displays.
    return (width, height) => {
      const cornerScale = 0.78;
      const x = [-width / 2, -width / 2 + 64 * cornerScale, width / 2 - 64 * cornerScale, width / 2];
      const y = [-height / 2, -height / 2 + 32 * cornerScale, height / 2 - 24 * cornerScale, height / 2];
      for (const { panel, row, col, w, h } of slices) {
        panel.position.set(120 + x[col], -(68 + y[row]), 0);
        panel.scale.set((x[col + 1] - x[col]) / w, (y[row + 1] - y[row]) / h, 1);
      }
    };
  }

  function word(group, stage, ids, scale) {
    const row = new T.Group();
    row.position.z = 3.7;
    group.add(row);
    // Match the cover artwork: glowing peach-cream top row, vibrant neon-pink/navy
    // checkerboard from cartridge indices 4 and 7, and a cool steel-blue 3D rim.
    const colors = { 3: '#ffe9bc', 5: '#f28c74', 4: '#fc589c', 7: '#243e7a' };
    const pixels = window.MadCartridge.pixels;
    const positions = [],
      normals = [],
      pigments = [],
      radii = [];
    const normal = new T.Vector3(),
      width = ids.length * 8;
    function spriteInk(u, v) {
      if (u < 0 || u >= width || v < 0 || v >= 8) return;
      return colors[pixels[ids[Math.floor(u / 8)] * 64 + v * 8 + (u % 8)]];
    }
    blocks(row, 'Cast title letters', (box) => {
      for (let v = 0; v < 8; v++) {
        for (let u = 0; u < width; u++) {
          const ink = spriteInk(u, v);
          if (!ink) continue;
          const x = (u - width / 2) * scale,
            y = (v - 4) * scale;
          const pad = scale * 0.22;
          box(x, y, 0, scale, scale, 3.7, v === 0 ? '#89a7bc' : '#5f8ba8');
          box(x - pad, y - pad, -0.35, scale + pad * 2, scale + pad * 2, 3.35, v === 0 ? '#a8c1cf' : '#85b8d4');
          // Sample a rounded lip at the outside of each stroke, like the student's copper goggles.
          for (let j = 0; j < 3; j++)
            for (let i = 0; i < 3; i++) {
              const nx =
                (i === 0 && !spriteInk(u - 1, v) ? -0.57 : 0) + (i === 2 && !spriteInk(u + 1, v) ? 0.57 : 0);
              const ny =
                (j === 0 && !spriteInk(u, v - 1) ? 0.57 : 0) - (j === 2 && !spriteInk(u, v + 1) ? 0.57 : 0);
              normal.set(nx, ny, 1).normalize();
              positions.push(
                x + ((i + 0.5) * scale) / 3,
                -y - ((j + 0.5) * scale) / 3,
                nx || ny ? 0.44 : 0.72
              );
              normals.push(normal.x, normal.y, normal.z);
              paint.set(ink);
              pigments.push(paint.r, paint.g, paint.b);
              radii.push(scale * 0.175);
            }
        }
      }
    });
    const face = new T.BufferGeometry();
    face.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    face.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    face.setAttribute('color', new T.Float32BufferAttribute(pigments, 3));
    face.setAttribute('radius', new T.Float32BufferAttribute(radii, 1));
    row.add(new T.Points(face, stage.splats));
    return row;
  }

  // A distant, slow-turning ringed body gives the observatory a second depth plane.
  function moon(parent) {
    const body = new T.Group();
    body.position.set(198, -85, -13);
    parent.add(body);
    const globe = blocks(body, 'Icy moon', (box) => {
      const bands = ['#96b8bf', '#718e9b', '#8da8ab', '#678998', '#4c697b', '#506c7a', '#5d7c86'];
      for (let y = -3; y <= 3; y++) {
        for (let x = -3; x <= 3; x++) {
          for (let z = -3; z <= 3; z++) {
            const r = x * x + y * y + z * z;
            if (r <= 12 && r >= 3)
              box(x * 1.75 - 0.875, y * 1.75 - 0.875, z * 1.75 + 0.875, 1.75, 1.75, 1.75, bands[y + 3]);
          }
        }
      }
    });
    globe.rotation.z = 0.18;
    const ring = new T.Group();
    ring.rotation.set(0.35, 0, -0.29, 'ZXY');
    body.add(ring);
    blocks(ring, 'Ice rings', (box) => {
      for (let x = -12; x <= 12; x++) {
        for (let z = -12; z <= 12; z++) {
          const r = Math.hypot(x, z);
          if (r >= 8.5 && r <= 11.6 && !(r < 10.5 && r > 9.7))
            box(x, 0, z, 1, 0.62, 1, r < 9.7 ? '#667e88' : '#a0b3b1');
        }
      }
    });
    return globe;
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
    const planet = moon(group);
    const sign = new T.Group();
    sign.name = 'Copper title';
    group.add(sign);
    const mad = word(sign, stage, [167, 168, 169], 2.35);
    const physicist = word(sign, stage, [170, 183, 184, 185, 186, 200, 186, 185, 187], 2.48);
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
        mad.position.y = 40 - madY;
        physicist.position.y = 40 - physicistY;
        const versionY = portrait ? 100 + extra : 108;
        // Reserve a line below the two tall keys when a portrait window is nearly square.
        const menuTop = portrait ? Math.min(87 + extra * 0.03, versionY - 79) : 88.5;
        let moonY = portrait ? Math.max(menuTop + 85, 92 + extra * 0.71) : 85;
        if (portrait && moonY + 12 > versionY) moonY = -sign.position.y - 25;
        planet.rotation.y = frame.tick * 0.0018;
        planet.parent.position.set(portrait ? 181 : 198, -moonY, -13);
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
