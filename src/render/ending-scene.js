// Both final tableaux use the native dialog's text, palette ramp and typewriter.
(() => {
  window.createVoxelEndingScene = function createVoxelEndingScene(stage) {
    const group = new THREE.Group();
    const picture = new THREE.Group();
    const dream = new THREE.Group(),
      school = new THREE.Group();
    group.add(picture);
    picture.add(dream, school);

    const carmine = '#aa3b3e',
      darkFlesh = '#663341',
      warmEdge = '#d57662';
    const arms = [];
    function limb(path, radius, phase) {
      arms.push(
        stage.tentacle(dream, path, {
          radius,
          tipRadius: 0.45,
          amplitude: radius * 0.98,
          phase,
          color: carmine,
          belly: darkFlesh,
          highlight: warmEdge,
          name: 'Azathoth tendril'
        })
      );
    }
    // Wide loops, crossed depth planes and a few tightly hooked tips follow the
    // original brown-red, single-eyed creature's eight-pixel coils.
    limb(
      [
        [-7, -9, -4],
        [-22, -26, -7],
        [-46, -31, -8],
        [-74, -24, -7],
        [-93, -35, -4],
        [-87, -44, 2],
        [-72, -39, 5]
      ],
      3.9,
      0.7
    );
    limb(
      [
        [7, -11, -6],
        [22, -24, -8],
        [49, -20, -7],
        [71, -32, -8],
        [90, -30, -4],
        [98, -15, 0],
        [91, -12, 3]
      ],
      4.0,
      3.4
    );
    limb(
      [
        [-15, -2, -2],
        [-32, -13, -5],
        [-52, -3, -4],
        [-80, 2, -1],
        [-96, -11, 1],
        [-110, -8, 3],
        [-113, 4, 5]
      ],
      4.3,
      1.2
    );
    limb(
      [
        [14, -1, -3],
        [37, -10, -6],
        [61, 0, -4],
        [88, 2, 1],
        [100, -7, 3],
        [109, -3, 4],
        [106, 7, 5]
      ],
      4.7,
      4.7
    );
    limb(
      [
        [-12, 6, 1],
        [-34, 22, 2],
        [-56, 21, 4],
        [-72, 10, 3],
        [-92, 15, 3],
        [-100, 28, 5],
        [-88, 30, 7]
      ],
      4.8,
      2.8
    );
    limb(
      [
        [11, 7, 1],
        [30, 19, 4],
        [48, 16, 7],
        [65, 9, 4],
        [87, 20, 3],
        [94, 31, 5],
        [83, 34, 7]
      ],
      4.4,
      5.7
    );
    limb(
      [
        [-6, 10, 0],
        [-17, 27, 3],
        [-37, 37, 1],
        [-52, 31, -1],
        [-60, 32, 0],
        [-59, 39, 2]
      ],
      3.5,
      0.1
    );
    limb(
      [
        [6, 10, 0],
        [20, 29, 3],
        [39, 35, 2],
        [53, 26, 1],
        [66, 28, 2],
        [64, 38, 4]
      ],
      3.8,
      4.2
    );
    const heads = [492, 494].map((id) => stage.sculpt(dream, id, 2, 2, 1, 'actor', 0, 22, 6, 23));

    // An open cargo shutter, steel coaming and amber inlay echo the classroom
    // tiles. The student walks along a raised catwalk into the school.
    const steel = '#506874',
      iron = '#293b49',
      silver = '#91a6a5',
      gold = '#cb9457';
    const cast = (x, y, z, w, h, d, color) => stage.box(school, x, y, z, w, h, d, color);
    cast(-55, 0, 12, 110, 4, 42, iron);
    cast(-54, -1.6, 12, 108, 2, 42, '#80918c');
    cast(-20, 1, 42, 40, 4, 34, iron);
    cast(-20, -1.5, 42, 40, 2.5, 34, '#9fa99c');
    for (const side of [-1, 1]) {
      cast(side < 0 ? -20 : 18, -1.8, 42, 2, 1.1, 34, gold);
      cast(side < 0 ? -47 : 21, -27, -18, 26, 27, 6, steel);
      cast(side < 0 ? -46 : 22, -26, -15, 24, 2, 4, silver);
      cast(side < 0 ? -46 : 22, -22, -16.4, 24, 11, 2.5, '#27485c');
      cast(side < 0 ? -46 : 22, -12, -16, 24, 2.5, 3, '#8aa4a8');
      cast(side < 0 ? -34 : 34, -22, -15.7, 1.3, 11, 2.5, steel);
      const sill = side < 0 ? -48 : 21;
      cast(sill, -7, -14.6, 27, 3, 4, iron);
      for (let x = sill + 4; x < sill + 26; x += 7) cast(x, -7, -14.2, 3, 1, 1, silver);
      const pillar = side < 0 ? -23 : 17;
      cast(pillar, -35, -11, 6, 35, 11, iron);
      cast(pillar + 1, -33, -10.7, 4, 24, 2.5, steel);
      cast(pillar + 1, -7, -10.4, 4, 2, 2.5, gold);
    }
    cast(-17, -28, -22, 34, 28, 4, '#92654b');
    cast(-15, -27, -21.5, 30, 25, 1.5, '#e5b66e');
    cast(-14, -25, -21, 25, 22, 1, '#f5d796');
    cast(-24, -38, -11, 48, 8, 12, iron);
    cast(-24, -38, -10.5, 48, 1.6, 12, silver);
    stage.text(school, 'S.H.I.F.T.', -17, -36, -10, {
      small: true,
      scale: 0.85,
      depth: 0.48,
      color: '#f2deb0'
    });
    for (const z of [-8, 5, 18, 31]) cast(-14, -1.82, z, 28, 0.23, 0.55, '#738888');
    const student = stage.sculpt(school, 256, 2, 2, 6, 'student', 0, -1.8, 24, 13, Math.PI * 0.87);
    school.rotation.set(0.43, -0.32, 0, 'YXZ');
    school.position.y = -14;

    let cachedScreen, cachedPortrait;
    let caption, ink;
    let lastShade;
    const captions = new Map();
    function showCaption(d, screen, portrait, y) {
      if (screen !== cachedScreen || portrait !== cachedPortrait) {
        if (caption) caption.visible = false;
        cachedScreen = screen;
        cachedPortrait = portrait;
        const key = screen + (portrait ? '-portrait' : '');
        caption = captions.get(key);
        if (!caption) {
          caption = new THREE.Group();
          for (let i = 0; i < d.lines.length; i++) {
            const line = d.lines[i],
              count = portrait ? 20 : 40,
              scale = portrait ? 1.5 : 1.03;
            for (let start = 0; start < line.length; ) {
              let end = line.length;
              if (end - start > count) {
                const boundary = line.lastIndexOf(' ', start + count);
                end = boundary > start ? boundary + 1 : start + count;
              }
              const chunk = line.slice(start, end).trimEnd();
              const text = stage.text(
                caption,
                chunk,
                120 - (chunk.length * 6 * scale) / 2,
                caption.children.length * (portrait ? 12 : 9),
                4,
                { scale, depth: 1.2 }
              );
              if (!ink) ink = text.children[0].material.clone();
              text.children[0].material = ink;
              text.children[0].receiveShadow = false;
              text.userData.line = i;
              text.userData.offset = start;
              start = end;
            }
          }
          group.add(caption);
          captions.set(key, caption);
        }
        caption.visible = true;
      }
      caption.position.y = -y;
      const shade = Math.min(15, Math.floor(13 + (2 * d.elapsed) / Math.max(1, d.duration)));
      if (lastShade !== shade) {
        ink.color.set(window.MadCartridge.palette[shade]);
        lastShade = shade;
      }
      for (const text of caption.children)
        text.setVisibleCharacters(d.visible[text.userData.line].length - text.userData.offset);
    }

    return {
      group,
      update(frame, screen, portrait, viewHeight, promptTop) {
        const d = frame.dialog;
        if (!d) return;
        const lost = screen === 'defeat';
        dream.visible = lost;
        school.visible = !lost;
        const top = 68 - viewHeight / 2 + 3;
        const bottom = Math.min(68 + viewHeight / 2 - 4, promptTop - 4);
        const captionY = Math.min(portrait ? 120 : 105, bottom - (portrait ? 22 : 7));
        const imageHeight = Math.min(portrait ? 126 : 97, captionY - 5 - top);
        const imageScale = Math.min(imageHeight / 97, lost ? 0.91 : 1.2);
        picture.position.set(120, -(captionY - 5 - imageHeight * 0.47), 0);
        picture.scale.setScalar(imageScale);
        if (lost) {
          const age = Math.min(d.elapsed / 80, 1);
          const breath = 1 + 0.025 * Math.sin(frame.tick / 18);
          dream.scale.setScalar((0.5 + 0.5 * (1 - (1 - age) ** 2)) * breath);
          dream.position.y = 1.6 * Math.sin(frame.tick / 31);
          heads[0].visible = Math.floor(frame.tick / 30) % 2 === 0;
          heads[1].visible = !heads[0].visible;
          for (const arm of arms) arm.update(frame.tick);
        } else {
          school.scale.setScalar(portrait ? 1.45 : 1.5);
          const distance = Math.min(1, d.elapsed / 150);
          student.position.x = -10 + 15 * distance;
          student.position.z = 33 - 38 * distance;
          student.geometry.userData.poseWalk(
            { tick: frame.tick, level: 7 },
            {
              x: (8 * student.position.x) / 13,
              y: (8 * student.position.z) / 13,
              dx: Math.sin(student.rotation.y),
              dy: Math.cos(student.rotation.y)
            }
          );
        }
        showCaption(d, screen, portrait, captionY);
      }
    };
  };
})();
