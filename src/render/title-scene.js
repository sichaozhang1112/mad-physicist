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
    const palette = window.MadCartridge.palette;
    const ink = '#202a35',
      iron = '#394e56',
      steel = palette[11],
      silver = palette[13];
    // Stamp the station's inset wall plates and amber jamb caps into the window casting.
    function tileRelief(box, id, x, y, z, w, h) {
      const art = window.MadCartridge.pixels;
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; ) {
          const start = col++;
          const shade = art[id * 64 + row * 8 + start];
          while (col < 8 && art[id * 64 + row * 8 + col] === shade) col++;
          if (shade === 1) continue;
          const face = shade === 0 ? ink : palette[shade];
          const relief = shade >= 13 ? 0.5 : 0;
          box(x + (start * w) / 8, y + (row * h) / 8, z + relief, ((col - start) * w) / 8, h / 8, 1, face);
        }
      }
    }
    const paired = (box, x, y, z, w, h, d, c) => {
      box(x, y, z, w, h, d, c);
      box(240 - x - w, y, z, w, h, d, c);
    };
    const crown = blocks(group, 'Window lintel', (box) => {
      box(-4, -7, 1, 248, 14, 8, iron);
      box(-4, 5, -2, 248, 4, 6, ink);
      for (let i = 0; i < 4; i++)
        paired(box, -3, 6 + i * 2, 2 - i * 0.8, 38 - i * 6, 2, 8, i < 2 ? steel : iron);
      paired(box, 10, 3, 3, 19, 2, 2, ink);
      for (let i = 0; i < 4; i++) paired(box, 11 + 4 * i, 3, 4, 2, 1, 1, '#d49b53');
      for (const x of [55, 99, 141, 185]) {
        box(x, -2, 2, 1, 8, 2, ink);
        box(x + 1, -2, 2, 1, 8, 2, steel);
      }
      for (let i = 0; i < 5; i++) tileRelief(box, 60, 41 + i * 32, -0.5, 1.8, 30, 5.3);
      box(41, 5, 2.3, 158, 1.2, 2, silver);
    });
    const sill = blocks(group, 'Window sill', (box) => {
      box(-4, 121, -2, 248, 5, 8, ink);
      box(-4, 125, 2, 248, 16, 9, steel);
      box(0, 125, 3, 240, 1.5, 2, silver);
      for (let i = 0; i < 4; i++)
        paired(box, -3, 123 - i * 2, 3 - i * 0.8, 42 - i * 6, 2, 8, i < 2 ? silver : steel);
      paired(box, 12, 128, 3, 22, 4, 2, iron);
      for (let i = 0; i < 5; i++) paired(box, 14 + i * 4, 129, 4, 2, 2, ink);
      paired(box, 38, 130, 2.5, 3, 2, 2, silver);
      box(85, 127, 3, 70, 5, 2, iron);
      box(89, 128, 4, 62, 1, 1, ink);
      box(110, 128, 4.5, 20, 1, 1, '#657f88');
      for (const x of [42, 67, 151, 176]) tileRelief(box, 61, x, 128, 3.6, 22, 6);
    });
    const columns = blocks(group, 'Window jambs', (box) => {
      paired(box, -4, 0, 1, 11, 136, 11, iron);
      paired(box, -1, 0, 2, 2, 136, 3, steel);
      paired(box, 6, 0, -2, 2, 136, 7, ink);
    });
    const clamps = Array.from({ length: 5 }, () =>
      blocks(group, 'Window latches', (box) => {
        paired(box, -1, 0, 3, 8, 5, 4, ink);
        paired(box, 0, 1, 4, 6, 2, 2, steel);
        for (const x of [0.5, 234.5]) tileRelief(box, 148, x, -0.3, 4.4, 5, 5);
      })
    );
    return (extension, tall) => {
      // Only the two continuous jambs lengthen. Rivets, lights and castings retain their size.
      crown.position.y = extension;
      sill.position.y = -extension;
      columns.scale.y = 1 + extension / 68;
      columns.position.y = extension;
      clamps.forEach((mesh, i) => {
        mesh.visible = tall || i % 2 === 0;
        mesh.position.y = -(26 - extension + (i * (78 + 2 * extension)) / 4);
      });
    };
  }

  function word(group, stage, ids, scale) {
    const row = new T.Group();
    row.position.set(121, 0, 3.7);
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

  function dimensionMark(group, stage) {
    const label = new T.Group();
    label.name = 'Moving 3D suffix';
    group.add(label);
    // The upper and lower bowls share a narrow waist. The return stroke of the D
    // curls back to the foot of its spine while keeping its counter open.
    const ink = { color: '#935770', belly: '#c47886', highlight: '#f0bb9b' };
    const three = stage.tentacle(
      label,
      [
        [-18, -6, 1],
        [-15, -9, 2],
        [-9, -9.5, 2],
        [-4, -7, 2],
        [-4, -4, 2],
        [-7, -1.8, 3],
        [-12, 0, 3],
        [-7, 0.8, 2],
        [-3, 4, 1],
        [-3.5, 7, 2],
        [-7, 9.5, 2],
        [-12, 10, 2],
        [-16, 8, 1],
        [-18, 6, 1],
        [-20.5, 6.8, 1],
        [-21.1, 9, 1],
        [-19.5, 10.2, 1]
      ],
      { ...ink, radius: 1.95, tipRadius: 0.38, amplitude: 1.18, phase: 0.35, name: 'Tentacle numeral 3' }
    );
    const d = stage.tentacle(
      label,
      [
        [4, 10, 1],
        [4, 4, 1],
        [4, -3, 1],
        [4, -9, 1],
        [10, -9.5, 2],
        [14, -8.5, 3],
        [18, -5.5, 2],
        [19, 0, 2],
        [18, 5.5, 3],
        [14, 9, 2],
        [9, 10, 1],
        [5, 9.5, 1],
        [2.7, 10, 1],
        [1.1, 12, 1],
        [1.7, 13.4, 0.8]
      ],
      { ...ink, radius: 2.05, tipRadius: 0.42, amplitude: 1.12, phase: 2.4, name: 'Tentacle letter D' }
    );
    return { label, three, d };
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
    const fitWindow = hull(group);
    const planet = moon(group);
    const mad = word(group, stage, [167, 168, 169], 2.23);
    const physicist = word(group, stage, [170, 183, 184, 185, 186, 200, 186, 185, 187], 2.48);
    const mark = dimensionMark(group, stage);
    const version = stage.text(group, 'v' + window.gameVersion, 195, 108, 0, {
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
      update(frame, screen, portrait = false, visibleHeight = 320) {
        const extra = portrait ? Math.max(0, (visibleHeight - 136) / 2) : 0;
        fitWindow(extra, portrait);
        mad.position.y = -(portrait ? 14 - extra * 0.46 : 21);
        physicist.position.y = -(portrait ? 40 - extra * 0.32 : 43.5);
        mad.scale.setScalar(portrait ? 1.28 : 1);
        physicist.scale.setScalar(portrait ? 1.12 : 1);
        mark.label.position.set(121, -(portrait ? 66 - extra * 0.17 : 69.3), 5);
        mark.label.scale.setScalar(portrait ? 1.23 : 1.04);
        mark.three.update(frame.tick);
        mark.d.update(frame.tick);
        const menuTop = portrait ? 87 + extra * 0.03 : 88.5;
        // Keep the moon clear of both keys on tall phones and nearly-square tablets.
        const moonY = portrait ? Math.max(menuTop + 85, 92 + extra * 0.71) : 85;
        planet.rotation.y = frame.tick * 0.0018;
        planet.parent.position.set(portrait ? 176 : 198, -moonY, -13);
        version.position.y = -108 - extra;
        version.scale.setScalar(portrait ? 1.35 : 1);
        activeMenu = portrait ? tall : wide;
        wide.rack.visible = !portrait;
        tall.rack.visible = portrait;
        activeMenu.update(menuTop, frame.menuSelection === 'credits' ? 1 : 0);
      }
    };
  };
})();
