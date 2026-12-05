// Both final tableaux use the native dialog's text, palette ramp and typewriter.
(() => {
  window.createVoxelEndingScene = function createVoxelEndingScene(stage, makeAzathoth = window.azathothArt.classic) {
    const group = new THREE.Group();
    const picture = new THREE.Group();
    const dream = new THREE.Group(),
      school = new THREE.Group();
    dream.name = 'Azathoth approach';
    const dreamLayer = new THREE.Group();
    dreamLayer.matrixAutoUpdate = false;
    group.add(picture);
    picture.add(dreamLayer, school);

    let animateAzathoth, dreamWidth;
    const localFromScreen = new THREE.Matrix4();
    const studentBasis = new THREE.Vector3();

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
    const studentScale = window.actorVoxels.presentationScale;
    const student = stage.sculpt(school, 256, 2, 2, 6, 'student', 0, -1.8, 24, studentScale, Math.PI * 0.87);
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
                { scale, depth: 1.2, overSky: true }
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
        dreamLayer.visible = lost;
        school.visible = !lost;
        const top = 68 - viewHeight / 2 + 3;
        const bottom = Math.min(68 + viewHeight / 2 - 4, promptTop - 4);
        const captionY = Math.min(portrait ? 120 : 105, bottom - (portrait ? 22 : 7));
        const imageHeight = Math.min(portrait ? 126 : 97, captionY - 5 - top);
        const schoolZoom = Math.min(imageHeight / 97, 1.2);
        school.scale.setScalar(portrait ? 1.45 : 1.5);
        if (lost) {
          if (!animateAzathoth) {
            animateAzathoth = makeAzathoth(stage, dream);
            dreamWidth = Math.max(1, new THREE.Box3().setFromObject(dream).getSize(new THREE.Vector3()).x);
            dreamLayer.add(dream);
          }
          // The cartridge draws a centered 2×2 sprite, increasing its integer magnification every four ticks.
          const sprite = frame.draws?.find((draw) =>
            draw.layer === 'hud' && draw.op === 'spr' && (draw.args[0] === 492 || draw.args[0] === 494)
          );
          const step = sprite?.args[4] ?? Math.floor(d.elapsed / 4);
          const size = 16 * step;
          const zoom = size / dreamWidth;
          const centerX = sprite ? sprite.args[1] + size / 2 : 120;
          const centerY = sprite ? sprite.args[2] + size / 2 : 68;
          picture.position.set(centerX, -centerY, 0);
          picture.scale.setScalar(1);
          // The victory student's actual rotated basis sets the visible grain in both endings.
          student.updateWorldMatrix(true, false);
          dream.userData.studentScale = studentBasis.setFromMatrixColumn(student.matrixWorld, 0).length() * schoolZoom;
          dream.visible = step > 0;
          dream.scale.setScalar(zoom);

          // Compress only the projected depth. The monster can grow past the screen edges
          // without crossing the caption, the continue prompt or the camera's near plane.
          picture.updateWorldMatrix(true, false);
          localFromScreen.copy(picture.matrixWorld).invert();
          dreamLayer.matrix.makeScale(1, 1, 1 / Math.max(1, zoom)).setPosition(0, 0, -64)
            .premultiply(localFromScreen).multiply(picture.matrixWorld);
          dreamLayer.matrixWorldNeedsUpdate = true;
          animateAzathoth(frame.tick);
        } else {
          picture.position.set(120, -(captionY - 5 - imageHeight * 0.47), 0);
          picture.scale.setScalar(schoolZoom);
          const distance = Math.min(1, d.elapsed / 150);
          student.position.x = -10 + 15 * distance;
          student.position.z = 33 - 38 * distance;
          student.geometry.userData.poseWalk(
            { tick: frame.tick, level: 7 },
            {
              x: (8 * student.position.x) / studentScale,
              y: (8 * student.position.z) / studentScale,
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
