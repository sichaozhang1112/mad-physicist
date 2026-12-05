// The opening letter and the credits are physical props on the station.
(() => {
  const credits = [
    ['Program', ['RATTAR', 'Playground']],
    ['Visual Art', ['Hustree', 'M!']],
    ['Producer', ['GANAH']],
    ['Game Design', ['Roku', 'Timechaser', 'GANAH']],
    ['Sound Effect', ['Roku', 'Playground']],
    ['Music', ['Roku']]
  ];
  window.voxelCredits = credits;

  window.createVoxelStoryScene = function createVoxelStoryScene(stage) {
    const group = new THREE.Group();
    const closed = new THREE.Group(),
      letter = new THREE.Group(),
      plaque = new THREE.Group();
    group.add(closed, letter, plaque);
    const mail = new THREE.Group(),
      mailPivot = new THREE.Group();
    mailPivot.position.set(118, -51, 0);
    mail.position.set(-118, 51, 0);
    mailPivot.rotation.set(0.12, -0.09, -0.055);
    mailPivot.add(mail);
    closed.add(mailPivot);
    const paperHinge = new THREE.Group(),
      paper = new THREE.Group(),
      stock = new THREE.Group();
    const envelope = new THREE.Group(),
      flap = new THREE.Group();
    paper.add(stock);
    paperHinge.add(paper);
    envelope.add(flap);
    letter.add(paperHinge, envelope);
    const { box, text } = stage;

    // The broad roots disappear underneath each prop. Only the hooked tips cross its outline.
    function borderArms(parent, x, y, w, h) {
      const right = x + w,
        bottom = y + h;
      const paths = [
        [
          [x + w * 0.36, y + 5, -7],
          [x + w * 0.23, y - 2, -5],
          [x + w * 0.14, y - 7, 0],
          [x + w * 0.07, y - 4, 1],
          [x + 4, y - 12, 3],
          [x + 10, y - 16, 3]
        ],
        [
          [right - 10, y + 9, -8],
          [right + 2, y + 6, -4],
          [right + 7, y + 13, 0],
          [right + 5, y + 22, 2],
          [right + 13, y + 27, 2],
          [right + 16, y + 20, 1]
        ],
        [
          [x + 8, y + h * 0.43, -7],
          [x - 3, y + h * 0.41, -3],
          [x - 11, y + h * 0.49, 1],
          [x - 6, y + h * 0.6, 2],
          [x - 9, y + h * 0.7, 1],
          [x - 16, y + h * 0.68, 3]
        ],
        [
          [right - 8, bottom - 17, -7],
          [right + 2, bottom - 15, -3],
          [right + 9, bottom - 7, 0],
          [right + 6, bottom + 4, 2],
          [right - 7, bottom + 7, 2],
          [right - 13, bottom + 3, 3]
        ],
        [
          [x + w * 0.28, bottom - 6, -6],
          [x + w * 0.23, bottom + 2, -3],
          [x + w * 0.17, bottom + 8, 0],
          [x + w * 0.09, bottom + 5, 2],
          [x + 5, bottom + 11, 0]
        ]
      ];
      return paths.map((path, i) =>
        stage.tentacle(parent, path, {
          radius: i === 2 ? 2.65 : 2.25,
          tipRadius: 0.38,
          amplitude: 1.95 + 0.18 * i,
          phase: i * 1.71,
          color: '#8c4852',
          belly: '#563546',
          highlight: '#bb786e',
          name: 'Coiled border tendril'
        })
      );
    }
    const sealedArms = borderArms(mail, 47, 17, 143, 66);
    const openArms = borderArms(stock, 21, 14, 192, 91);
    // The lower coils stay hooked around the sleeve while the page lifts away.
    const [lowerRight, lowerLeft] = openArms.slice(3);
    envelope.add(lowerRight, lowerLeft);
    lowerRight.position.set(9, -12, 0);
    lowerLeft.position.set(-5, -12, 0);
    const plaqueEdges = new THREE.Group();
    plaque.add(plaqueEdges);
    const plaqueArms = borderArms(plaqueEdges, 5, 6, 227, 117);
    plaque.scale.setScalar(0.91);
    plaque.position.set(120 * (1 - 0.91), -68 * (1 - 0.91), 0);
    let ending;

    // Three adjoining cuboids cut square steps out of all four corners.
    function slab(parent, x, y, z, w, h, depth, cut, ink) {
      box(parent, x + cut, y, z, w - cut * 2, cut, depth, ink);
      box(parent, x, y + cut, z, w, h - cut * 2, depth, ink);
      box(parent, x + cut, y + h - cut, z, w - cut * 2, cut, depth, ink);
    }

    function seal(parent, cx, cy, z) {
      slab(parent, cx - 8, cy - 7, z, 16, 14, 2.4, 2, '#8b382e');
      slab(parent, cx - 7, cy - 8, z + 1, 14, 14, 1.5, 3, '#d15d43');
      // The raised seal bears the same apple the student finds in the school.
      slab(parent, cx - 3.5, cy - 2, z + 1.8, 7, 5, 1, 1, '#ffe19a');
      box(parent, cx + 0.5, cy - 4, z + 1.8, 1.5, 2.5, 1, '#ffe19a');
      box(parent, cx + 2, cy - 5, z + 1.8, 2, 1, 1, '#ffe19a');
    }

    // The sealed envelope becomes the sleeve beneath the letter on the following pages.
    slab(mail, 49, 18, 1, 142, 69, 5, 3, '#965f40');
    slab(mail, 47, 15, 3, 142, 69, 3, 3, '#d9b482');
    slab(mail, 49, 16, 4, 138, 65, 1.4, 2, '#f0d7a9');
    for (let i = 0; i < 12; i++) {
      // The tip projects farther than the hinge; each horizontal course casts a small side face.
      const inset = i * 5.3,
        front = 6.2 + i * 0.14;
      box(mail, 49 + inset, 17 + i * 2.9, front - 0.8, 138 - 2 * inset, 3.9, 1.5, '#b98354');
      box(mail, 49 + inset, 16 + i * 2.9, front, 138 - 2 * inset, 2.95, 1.4, '#f7e6b9');
    }
    for (let i = 0; i < 9; i++) {
      box(mail, 49 + i * 5, 77 - i * 2.4, 4.7, 5.2, 1, 0.8, '#bc8d63');
      box(mail, 181 - i * 5, 77 - i * 2.4, 4.7, 5.2, 1, 0.8, '#bc8d63');
    }
    seal(mail, 118, 49, 8.5);

    slab(envelope, 16, 48, 0, 208, 71, 4, 3, '#724631');
    slab(envelope, 14, 46, 2, 208, 71, 2.5, 3, '#bf9268');
    slab(stock, 24, 14, 3.8, 193, 96, 2.8, 2, '#9d937a');
    slab(stock, 22, 12, 5.6, 193, 96, 2.2, 2, '#cbd0b3');
    slab(stock, 21, 10, 7, 192, 95, 1.8, 2, '#f3f1d9');
    box(stock, 32, 29, 7.35, 159, 1, 0.5, '#bfa778');
    box(stock, 32, 18, 7.35, 19, 2, 0.5, '#a66d4f');
    box(stock, 32, 22, 7.35, 11, 1, 0.5, '#a66d4f');
    // A folded corner reveals the darker reverse side of the sheet.
    for (let i = 0; i < 4; i++) {
      box(stock, 204 + i * 2, 11 + i * 2, 7.8 + i * 0.35, 8 - 2 * i, 2, 1, '#ddc99b');
    }
    flap.position.set(118, -47, 10);
    for (let i = 0; i < 13; i++) {
      const halfWidth = 101 - i * 7.4;
      box(flap, -halfWidth, i * 3.1, 0, halfWidth * 2, 3.2, 1.6, '#d7b585');
    }
    // Step both sides of the sleeve down towards the centre, exposing the page through its V.
    for (let i = 0; i < 16; i++) {
      const y = 81 + i * 1.4;
      for (const x of [15 + i * 6.4, 117.4 + (15 - i) * 6.4]) {
        box(envelope, x, y, 9.5, 6.4, 112 - y, 2.6, '#c59a70');
        box(envelope, x, y, 10, 6.4, 1, 1.8, '#e4c297');
      }
    }
    slab(envelope, 15, 109, 9.5, 205, 7, 2.6, 2, '#c59a70');
    box(envelope, 21, 112, 10, 193, 1, 1, '#d9b087');
    seal(envelope, 187, 103, 10);

    // A single suspended steel casting carries both the roster and the cradle.
    const casting = new THREE.Group(),
      cradle = new THREE.Group();
    plaque.add(casting, cradle);
    slab(casting, 7, 7, -1, 226, 119, 6, 4, '#253a48');
    slab(casting, 5, 5, 1.2, 226, 119, 3.4, 4, '#607985');
    slab(casting, 8, 8, 2.6, 220, 112, 2.5, 2, '#172b38');
    box(casting, 13, 9, 3.5, 208, 1, 1.3, '#93a8a5');
    box(casting, 15, 30, 4, 196, 1.15, 1, '#99744c');
    const heading = text(plaque, 'Credits', 17, 14, 6, { scale: 2.1, depth: 2.2, color: '#ffe496' });
    for (const x of [11, 222]) {
      for (const y of [13, 113]) {
        box(casting, x - 1, y - 1, 4.1, 3, 3, 1.5, '#263947');
        box(casting, x, y - 1, 4.7, 2, 2, 1, '#8b9991');
      }
    }
    // Preserve the cartridge's left-to-right columns and its role/name hierarchy.
    const widePositions = [
      [17, 37],
      [17, 68],
      [17, 99],
      [91, 37],
      [91, 78],
      [168, 37]
    ];
    const tallPositions = [
      [17, 10],
      [17, 54],
      [17, 97],
      [124, 10],
      [124, 62],
      [124, 108]
    ];
    const bylines = credits.map(([role, people]) => {
      const byline = new THREE.Group();
      plaque.add(byline);
      text(byline, role, 0, 0, 4.9, { color: '#ecb76d', depth: 1.1 });
      people.forEach((person, j) => {
        text(byline, person, 2, 10 + 8 * j, 5, { color: '#dce6d8', depth: 1.2 });
      });
      return byline;
    });
    const footer = text(plaque, 'press any key to return', 132, 113, 4.6, {
      small: true,
      color: '#a9c4be',
      depth: 0.8
    });

    // A working Newton's cradle sits in the unused area below the music credit.
    box(cradle, 165, 101, 9, 52, 3, 8, '#4e7380');
    box(cradle, 168, 100, 10.5, 46, 2, 5, '#a8bdb1');
    for (const x of [168, 212]) {
      box(cradle, x, 68, 7, 2.5, 32, 3.5, '#b27b49');
      box(cradle, x - 1, 97, 8, 5, 3, 4, '#d4a968');
    }
    box(cradle, 167, 66, 9, 49, 3, 5, '#e4b66f');
    const pendulums = [];
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(180 + 7 * i, -69, 7.2);
      cradle.add(pivot);
      box(pivot, -0.45, 0, 0, 0.9, 17, 0.85, '#b7c7b3');
      slab(pivot, -3.5, 16, 2, 7, 7, 5.5, 1.5, '#9bbdc3');
      box(pivot, -2, 17, 2.6, 2, 1.5, 0.7, '#e3edd6');
      pendulums.push(pivot);
    }

    function arrange(portrait) {
      const height = portrait ? 1.7 : 1;
      casting.scale.y = height;
      casting.position.y = 65 * (height - 1);
      plaqueEdges.scale.y = height;
      plaqueEdges.position.y = casting.position.y;
      heading.position.y = portrait ? 21 : -14;
      footer.position.set(portrait ? 93 : 132, portrait ? -150 : -113, 4.6);
      footer.scale.setScalar(portrait ? 1.45 : 1);
      cradle.position.set(portrait ? -126 : 0, portrait ? -57 : 0, 0);
      bylines.forEach((byline, i) => {
        const [x, y] = (portrait ? tallPositions : widePositions)[i];
        byline.position.set(x, -y, 0);
        byline.scale.set(portrait ? 1.32 : 1, portrait ? 1.32 : 1, 1);
      });
      stock.scale.set(portrait ? 1.1 : 1, portrait ? 1.43 : 1, 1);
      stock.position.set(portrait ? -12 : 0, portrait ? 25 : 0, 0);
      envelope.position.y = portrait ? -18 : 0;
    }

    const lettering = new Map();
    let visibleWords;
    function showLetter(d, portrait) {
      const production = d.page === 1;
      const key = d.page * 2 + Number(portrait && !production);
      let words = lettering.get(key);
      if (!words) {
        words = new THREE.Group();
        (production ? closed : paper).add(words);
        let y = production ? 99 : portrait ? 24 : 39;
        d.lines.forEach((line, i) => {
          const salutation = i === 0 && d.page === 2;
          const scale = production ? 1.3 : portrait ? 1.35 : salutation ? 1.2 : 1;
          const x = production ? (240 - line.length * 6 * scale) / 2 : portrait ? 25 : 35;
          const color = production ? '#f5dbaa' : salutation ? '#764333' : '#263638';
          let offset = 0;
          while (offset < line.length) {
            let end = line.length;
            if (portrait && !production && end - offset > 23) {
              const space = line.lastIndexOf(' ', offset + 22);
              end = space > offset ? space + 1 : offset + 23;
            }
            const ink = text(words, line.slice(offset, end), x, y, production ? 6 : 8, {
              color,
              scale,
              depth: production ? 1.5 : 0.7
            });
            ink.userData.line = i;
            ink.userData.offset = offset;
            y += portrait ? 16 : 12;
            offset = end;
          }
        });
        lettering.set(key, words);
      }
      if (words !== visibleWords) {
        if (visibleWords) visibleWords.visible = false;
        words.visible = true;
        visibleWords = words;
      }
      for (const ink of words.children) {
        ink.setVisibleCharacters(d.visible[ink.userData.line].length - ink.userData.offset);
      }
      // The back flap pivots away as the sheet lifts out of the sleeve. It settles as typing starts.
      const remaining = Math.max(0, 1 - d.elapsed / 18) ** 2;
      const hingeY = portrait ? 122 : 102;
      paperHinge.position.set(0, -hingeY, 4);
      paperHinge.rotation.x = 0.065 + (d.page === 2 ? 0.82 : 0.24) * remaining;
      paper.position.set(8 * remaining, hingeY - (d.page === 2 ? 7 : 3) * remaining, -4);
      flap.position.z = 1 + (d.page === 2 ? 9 * remaining : 0);
      flap.rotation.x = 2.36 - (d.page === 2 ? 2.32 * remaining : 0);
    }

    let lastPortrait;
    return {
      group,
      update(frame, screen, portrait = false, viewHeight = 136, promptTop = Infinity) {
        if (lastPortrait !== portrait) {
          arrange(portrait);
          lastPortrait = portrait;
        }
        const isEnding = screen === 'victory' || screen === 'defeat';
        if (isEnding && !ending) {
          ending = window.createVoxelEndingScene(stage);
          group.add(ending.group);
        }
        if (ending) ending.group.visible = isEnding;
        const d = frame.dialog;
        plaque.visible = screen === 'credits';
        closed.visible = !plaque.visible && d?.id === 1 && d.page === 1;
        letter.visible = !plaque.visible && d?.id === 1 && d.page !== 1;
        if (isEnding) {
          ending.update(frame, screen, portrait, viewHeight, promptTop);
        } else if (plaque.visible) {
          for (const arm of plaqueArms) arm.update(frame.tick);
          const swing = Math.sin((frame.tick * Math.PI) / 54);
          pendulums[0].rotation.z = Math.min(0, swing) * 0.58;
          pendulums[3].rotation.z = Math.max(0, swing) * 0.58;
        } else if (d?.id === 1) {
          showLetter(d, portrait);
          for (const arm of d.page === 1 ? sealedArms : openArms) arm.update(frame.tick);
          // Leave a clear strip above the actual continue button on short touch screens.
          const art = d.page === 1 ? closed : letter;
          const top = 68 - viewHeight / 2 + 2;
          const minY = d.page === 1 ? -9 : portrait ? -38 : -7;
          const maxY = d.page === 1 ? 108 : portrait ? 148 : 130;
          const scale = Math.min(1, Math.max(0.01, (promptTop - 4 - top) / (maxY - minY)));
          const dy = Math.min(0, promptTop - 4 - maxY * scale);
          art.scale.setScalar(scale);
          art.position.set(120 * (1 - scale), -dy, 0);
        }
      }
    };
  };
})();
