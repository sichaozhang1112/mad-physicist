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
    const ink = '#1a2734',
      iron = '#344a55',
      steel = '#57707a',
      silver = '#90a3a2';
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
      box(42, 3, 2, 156, 1, 2, steel);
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
        paired(box, 2, 1, 5, 2, 1, 1, silver);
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

  function word(group, ids, x, y, scale) {
    const row = new T.Group();
    row.position.set(x, -y, 5);
    // The top and right walls of the thick letters are visible even from the title's fixed camera.
    row.rotation.set(0.19, -0.15, 0.015, 'YXZ');
    group.add(row);
    const colors = { 3: '#ffdc78', 5: '#f1ad54', 4: '#ef624b', 7: '#9c4e4b' };
    const pixels = window.MadCartridge.pixels;
    blocks(row, 'Cast title letters', (box) => {
      ids.forEach((id, index) => {
        for (let v = 0; v < 8; v++) {
          for (let u = 0; u < 8; u++) {
            const color = colors[pixels[id * 64 + v * 8 + u]];
            if (!color) continue;
            const px = (index * 8 + u - 4 * ids.length) * scale,
              py = (v - 4) * scale;
            box(px, py, 0, scale, scale, 5.5, v === 0 ? '#ae7038' : '#633941');
            box(px, py, 0.85, scale, scale, 0.85, color);
          }
        }
      });
    });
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
    const mad = word(group, [167, 168, 169], 119.5, 28, 2.42);
    const physicist = word(group, [170, 183, 184, 185, 186, 200, 186, 185, 187], 120, 55, 2.55);
    const version = stage.text(group, 'v1.10', 198, 108, 0, { color: '#c5d6cd', depth: 0.55, small: true });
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
        // The two rows step on halves of the native clock, independently of the room framing.
        mad.position.y = -(portrait ? 30 - extra * 0.4 : 28) - (Math.floor((frame.tick + 30) / 60) % 2);
        physicist.position.y = -(portrait ? 61 - extra * 0.29 : 55) - (Math.floor(frame.tick / 60) % 2);
        mad.scale.setScalar(portrait ? 1.28 : 1);
        physicist.scale.setScalar(portrait ? 1.12 : 1);
        const menuTop = portrait ? 72 + extra * 0.05 : 81;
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
