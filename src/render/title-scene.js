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

  function hull(group, stage) {
    let wall, columns, rows;
    // Read the classroom's north window bay and its instrument bench directly from the map.
    const cart = window.MadCartridge.map;
    const windows = cart.slice(3 * 240 + 9, 3 * 240 + 16);
    const instruments = cart.slice(4 * 240 + 9, 4 * 240 + 16);

    function tile(x, z, w, h) {
      const side = Math.min(x, w - 1 - x);
      const end = Math.min(z, h - 1 - z);
      const north = z < h / 2;
      if (side === 0) return x === 0 ? 88 : 89;
      if (end === 0) return north ? 79 : 78;
      if (side + end <= 5) {
        if (side === 2 && end === 2) return 148;
        if (side + end === 5) return north ? (x === side ? 73 : 72) : (x === side ? 103 : 102);
        if (side + end === 4) return 42;
        return side === 1 ? 63 : 62;
      }
      if (end === 1) {
        const bay = (side - 4) % 9;
        if (bay < 2) return bay === 0 ? 63 : 61;
        return (north ? windows : instruments)[bay - 2];
      }
      if (side === 1) {
        const bay = (end - 4) % 12;
        if (bay === 0) return 148;
        if (bay === 1 || bay === 11) return 83;
        if (bay === 3 || bay === 7) return 107;
        // The original keyed jamb pieces leave a slit between the rail and the pressure hull.
        if (bay >= 4 && bay <= 6) return x === side ? 8 : 9;
        return x === side ? 88 : 89;
      }
      return 0;
    }

    return (width, height) => {
      const pitch = Math.max(9.5, width / 230, height / 126);
      const w = Math.round(width / pitch) + 2, h = Math.round(height / pitch) + 2;
      if (w !== columns || h !== rows) {
        if (wall) {
          wall.removeFromParent();
          for (const chunk of wall.children) chunk.geometry.dispose();
        }
        wall = stage.stationWall(w, h, tile);
        wall.name = 'Classroom bulkhead';
        wall.rotation.x = Math.PI / 2;
        group.add(wall);
        columns = w;
        rows = h;
      }
      const sx = width / (w - 1.4), sy = height / (h - 1.4);
      wall.scale.set(sx, pitch * 0.62, sy);
      wall.position.set(120 - width / 2 - 0.7 * sx, -68 + height / 2 + 0.7 * sy, -6);
    };
  }

  function word(group, stage, ids, scale) {
    const row = new T.Group();
    row.position.z = 3.7;
    group.add(row);
    const colors = { 3: '#f8df88', 5: '#dda058', 4: '#cb5644', 7: '#9c4a3e' };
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
          box(x, y, 0, scale, scale, 3.7, v === 0 ? '#ad743c' : '#804333');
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

  function dimensionMark(sign, stage) {
    // The copper faces sit at z=4.4. Each arm comes up around one casting,
    // draws a letter in the space between rows, then dives around another stroke.
    const ink = { color: '#9a6479', belly: '#da929d', highlight: '#f7cfab' };
    const three = stage.tentacle(sign, [
      [-23, -20, -3], [-25, -17, -2], [-25, -14, 4], [-22, -12, 7.4],
      [-19, -12, 8], [-15, -14, 8], [-9, -14.4, 8], [-4, -13, 7],
      [-1.5, -9, 6.4], [-2.5, -5, 7.4], [-6, -2.5, 8], [-12, -0.5, 8],
      [-6, 0.7, 8], [-1.5, 4, 7], [-1, 8.7, 7], [-5.5, 12.5, 7.5],
      [-11.5, 13.7, 7.5], [-17, 11.7, 7], [-20, 8.5, 4.5],
      [-24, 7, -2], [-29, 9, -2.5], [-30.5, 13, 2], [-28, 15.6, 7],
      [-25, 15, 7.5], [-23.4, 12.9, 2], [-24.5, 11.5, -2.5], [-29, 12, -2.5],
      [-33, 15, 1], [-35, 19.6, 7], [-39, 20, 7.2], [-41, 17, 1.2]
    ], { ...ink, radius: 2.45, tipRadius: 0.48, amplitude: 1.05, phase: 0.35, name: 'Tentacle numeral 3' });

    // The D threads up through the S and crosses the lower bowl of the 3 before rising into its spine.
    const d = stage.tentacle(sign, [
      [-18.3, 14, -3.2], [-16.6, 11.2, -1.5], [-12.7, 8.8, 5.1], [-8.7, 7.8, 7.9],
      [-5.6, 7.6, 9.5], [-2.2, 9.4, 12.3], [1.3, 13.5, 10.4], [6.2, 16, 7.3],
      [7.7, 15.5, 7.6], [7.5, 9.3, 8.0], [6.8, 1.6, 7.7], [6.5, -8.8, 8.0],
      [8, -10.4, 7.6], [13.5, -10.4, 6.9],
      [18.4, -8.4, -2], [23.5, -4.6, -2], [28, -0.5, 6.5], [28.7, 5.4, 7.4],
      [25.4, 11.1, 8], [19.9, 14.8, 8], [13.5, 16.5, 7.5], [8.5, 16.3, 7.3],
      [5.3, 15.6, 4.5], [5.5, 18.7, -2.5], [10.5, 21.3, -2.7], [14.4, 21, 3.5],
      [17.3, 19, 6.2], [17, 16.6, 5.8]
    ], {
      color: '#634c6b', belly: '#aa7098', highlight: '#edbba7',
      radius: 2.45, tipRadius: 0.55, amplitude: 0.95, phase: 2.4, name: 'Tentacle letter D'
    });
    return [three, d];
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
      const mid = h / 2;
      box(x + 5, mid - 2, 1, 2, 4, 1, '#94ba66');
      box(x + 7, mid - 1, 1, 1, 2, 1, '#d8df9d');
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
    const fitWindow = hull(group, stage);
    const planet = moon(group);
    const sign = new T.Group();
    sign.name = 'Woven copper title';
    group.add(sign);
    const mad = word(sign, stage, [167, 168, 169], 2.35);
    const physicist = word(sign, stage, [170, 183, 184, 185, 186, 200, 186, 185, 187], 2.48);
    const arms = dimensionMark(sign, stage);
    const version = stage.text(group, 'v' + window.gameVersion, 0, 0, 0, {
      color: '#c5d6cd',
      depth: 0.55,
      small: true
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
        mad.position.y = 15.5 - (madY - 28);
        physicist.position.y = -14.5 - (physicistY - 52);
        for (const arm of arms) {
          arm.position.y = -0.5 * (madY - 28 + physicistY - 52);
          arm.update(frame.tick);
        }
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
