// The three studies attach to the same folds, sleeve and metal casting used in the game.
(() => {
  const finishes = {
    ink: { finish: 'smooth', color: '#41486d', belly: '#898eb1', highlight: '#bad0cf' },
    ribbon: { finish: 'ribbon', color: '#ad783f', belly: '#edc477', highlight: '#ffdaa0' },
    ivy: { finish: 'smooth', color: '#345c50', belly: '#74927a', highlight: '#a6b789' }
  };

  let leafGeometry, leafMaterial;
  function addLeaves(stem, path, placements) {
    const T = window.THREE;
    if (!leafGeometry) {
      // A stepped outline and folded midrib give each leaf a light side and a dark side.
      const positions = [], colors = [];
      const outline = [[0, 0], [.16, .055], [.19, .14], [.31, .14], [.32, .24],
        [.58, .24], [.59, .19], [.72, .19], [.73, .105], [.86, .105], [1, 0]];
      const inks = ['#b6c58c', '#6aab86', '#466a5a', '#385f51'].map((hex) => new T.Color(hex));
      function section([x, width]) {
        return [[x, 0, width * .44], [x, width, 0], [x, 0, -width * .27], [x, -width, .01]];
      }
      for (let i = 1; i < outline.length; i++) {
        const a = section(outline[i-1]), b = section(outline[i]);
        for (let face = 0; face < 4; face++) {
          const j = (face + 1) % 4;
          const ink = inks[[0, 2, 3, 1][face]];
          for (const p of [a[face], b[face], b[j], a[face], b[j], a[j]]) {
            positions.push(...p);
            colors.push(ink.r, ink.g, ink.b);
          }
        }
      }
      leafGeometry = new T.BufferGeometry();
      leafGeometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      leafGeometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      leafGeometry.computeVertexNormals();
      leafMaterial = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    }
    const leaves = new T.InstancedMesh(leafGeometry, leafMaterial, placements.length);
    leaves.name = 'Jade leaves';
    leaves.frustumCulled = false;
    stem.add(leaves);
    const surface = stem.geometry.getAttribute('position');
    const anchors = placements.map(([k, angle, size]) => {
      const [x, y, z] = path[k];
      let closest = 0, best = Infinity;
      for (let i = 0; i < surface.count; i++) {
        const d = (surface.getX(i) - x) ** 2 + (surface.getY(i) + y) ** 2 + (surface.getZ(i) - z - .9) ** 2;
        if (d < best) { best = d; closest = i; }
      }
      return { closest, angle: -angle * Math.PI / 180, size };
    });
    const updateStem = stem.update;
    const pose = new T.Object3D();
    stem.update = (tick) => {
      updateStem(tick);
      anchors.forEach(({ closest, angle, size }, i) => {
        pose.position.fromBufferAttribute(surface, closest);
        pose.position.z += .55;
        pose.scale.setScalar(size * 1.22);
        pose.rotation.set(.12 * Math.sin(i + tick * .028), -.12, angle + .075 * Math.sin(tick * .036 + i * 1.7));
        pose.updateMatrix();
        leaves.setMatrixAt(i, pose.matrix);
      });
      leaves.instanceMatrix.needsUpdate = true;
    };
    stem.update(0);
  }

  window.createReviewTendrils = function createReviewTendrils(style, stage, { mail, stock, envelope, plaqueEdges }) {
    const sealedArms = [], openArms = [], plaqueArms = [];
    const targets = new Map([[mail, sealedArms], [stock, openArms], [envelope, openArms], [plaqueEdges, plaqueArms]]);
    const finish = finishes[style];
    if (!finish) throw new Error('Unknown tendril study: ' + style);
    function line(parent, radius, phase, points, leaves) {
      const arm = stage.tentacle(parent, points, {
        ...finish, radius, phase, tipRadius: .28, amplitude: style === 'ink' ? 1.35 : 1.05,
        name: 'Tendril study ' + style
      });
      targets.get(parent).push(arm);
      if (leaves) addLeaves(arm, points, leaves);
    }

    if (style === 'ink') {
      // The two pen flourishes issue from the wax, then taper back through their own loops.
      line(mail, 2.1, .1, [
        [118,49,6.5], [110,48,7.8], [98,43,8.2], [87,34,8.4], [73,28,8],
        [62,29,8.4], [58,36,7.6], [62,40,7.9], [68,38,8.4], [67,32,9],
        [59,24,8.2], [51,20,6], [47,18,1.4], [48,12,0], [53,11,1], [56,13,3]
      ]);
      line(mail, 1.95, 2.7, [
        [119,50,6.7], [132,45,8.3], [148,35,8.1], [163,32,7.8], [174,35,7.6],
        [178,33,7.9], [176,28,8.2], [170,26,8.5], [168,29,8.8], [175,32,9.2],
        [186,27,6.6], [191,24,3], [193,18,1], [190,16,0]
      ]);
      line(envelope, 2, 2.7, [
        [187,102,7], [178,102,10.9], [167,99,11.2], [149,100,11], [125,105,11.3],
        [103,101,11.1], [80,94,11.4], [62,92,11.6], [46,95,11.6], [42,99,11.6],
        [45,102,11.6], [51,101,11.7], [52,97,12.1], [46,92,12.2], [35,89,11.3], [25,90,11]
      ]);
      line(stock, 1.5, 4.1, [
        [212,20,4], [214,15,6.5], [209,12,8], [203,16,8.6], [194,18,8.6],
        [188,15,8.6], [189,12,8.6], [193,12,8.6], [193,16,8.8], [186,19,8.7], [177,18,8.3]
      ]);
      line(plaqueEdges, 1.9, 1.2, [
        [11,13,1.3], [12,8,3.7], [23,6,4], [32,8,4], [45,8,4], [61,6,3.9],
        [81,7,4.1], [113,9,4.4], [125,15,4.5], [133,14,4.6], [134,9,4.6],
        [129,8.5,4.7], [127,12,4.7], [133,15,4.8], [143,14,4.6], [155,9,4], [167,9,3.8]
      ]);
      line(plaqueEdges, 2.15, 3.9, [
        [222,113,2.5], [225,117,4.4], [223,122,3.2], [211,122,2.7], [199,120,3.8],
        [175,121,4.1], [147,123,3.6], [119,122,4.2], [99,121,4.5], [88,117,4.6],
        [80,113,4.7], [74,115,4.6], [76,119,4.7], [82,119,4.7], [83,116,4.6], [77,112,4.6], [66,113,4.4]
      ]);
    } else if (style === 'ribbon') {
      // The seal pinches a broad folded band. Its two short loops cast onto the flap.
      line(mail, 4, .6, [
        [45,58,-2], [46,54,1.8], [51,51,5.4], [74,51,5.6], [93,51,5.8],
        [106,49,7], [117,49,7.5], [112,42,9], [99,33,11], [92,32,10],
        [92,37,10.8], [101,45,11], [110,47,9.4], [117,48,7.1]
      ]);
      line(mail, 3.8, 2.9, [
        [192,48,-2], [191,50,2], [185,52,5], [165,51,5.8], [146,49,5.6],
        [130,48,6.4], [120,48,7.2], [127,43,9.3], [140,34,11], [146,34,10.5],
        [145,39,10.6], [136,46,10], [124,49,8.6]
      ]);
      line(mail, 2.95, 4.5, [
        [117,50,6.7], [113,56,6.3], [106,61,6.3], [102,67,7.3], [105,72,8.4], [112,74,7.9]
      ]);
      line(envelope, 4.2, .6, [
        [189,103,8], [177,106,10.9], [160,109,10.8], [142,110,11.4], [125,108,11.3],
        [115,105,11], [103,106,10.9], [93,109,11.5], [76,111,11.4], [55,109,10.7],
        [38,107,11.3], [19,107,10.5], [13,108,7], [11,113,3], [17,118,0], [25,119,-1]
      ]);
      line(envelope, 3.15, 2.6, [
        [187,101,8.6], [194,99,11.8], [204,89,11.5], [211,88,10.8], [209,94,10.7],
        [201,101,12.2], [194,102,11.6], [190,102,9.7]
      ]);
      line(stock, 2.9, 3.7, [
        [186,9,2.8], [186,10,6], [184,13,8.4], [183,18,8.8], [180,23,9.1], [177,22,9]
      ]);
      line(plaqueEdges, 3.3, 1.4, [
        [41,4,-1.8], [38,5,1.3], [34,6.2,3.6], [27,8,4.6], [18,10,4.7],
        [11,14,4.8], [7,21,4.5], [7,31,3.7], [5,41,1.5], [3,46,-1],
        [3,54,-2], [6,59,1], [8,61,3.2], [10,60,3.5]
      ]);
      line(plaqueEdges, 3.15, 3.4, [
        [169,123,-1.5], [175,123,1.2], [184,121,3], [200,120.5,4.5],
        [212,120.5,4.6], [222,118,4.7], [227,111,4.8], [228,99,4.3],
        [229,90,2], [232,80,-.5], [234,75,-1], [235,67,1], [231,64,2]
      ]);
      line(plaqueEdges, 2.4, 5.6, [
        [222,113,2.7], [219,108,5.2], [217,102,6], [219,99,6], [222,102,6],
        [223,108,6], [222,112,4.1]
      ]);
    } else {
      // The roots follow the rim. Leaf stalks are fixed to actual animated surface samples.
      line(mail, 1.6, .6, [
        [118,49,6.9], [128,44,7.7], [140,39,8], [150,34,8.1], [161,28,8],
        [172,26,7.7], [182,18,7.3], [188,17,5], [191,21,2], [189,26,-1],
        [186,27,-2]
      ], [[2,-76,8.8], [2,12,7.6], [3,18,7], [4,-69,8], [4,16,6.1], [5,13,6.4], [6,-49,5]]);
      line(mail, 1.3, 3.6, [
        [114,51,5.2], [104,56,5.6], [95,59,5.7], [86,61,5.6], [77,67,5.8],
        [65,70,5.8], [53,79,5.7], [47,80,3.2], [45,77,1], [47,70,0]
      ], [[2,112,7.6], [3,194,8.3], [3,112,7.1], [4,106,6.7], [5,186,7.3], [6,115,6]]);
      line(envelope, 1.75, 3.6, [
        [185,103,7.9], [176,104,10.8], [165,105,11.4], [152,103,11.4], [140,101,11.3],
        [130,102,10.8], [117,103,11.2], [104,101,11.4], [91,98,11.4], [77,95,11.1],
        [63,92,11.1], [51,91,11.3], [36,86,11.1], [26,86,11.5], [19,84,10.9], [14,83,7.1], [12,88,3]
      ], [[2,-143,9], [3,150,9.2], [4,-135,7.3], [6,150,8], [7,-132,7.8], [8,150,7.7],
        [9,-138,6.4], [10,142,7.4], [11,-153,6.4], [12,149,6.1]]);
      line(stock, 1.35, 4.3, [
        [211,25,4], [212,19,7.1], [209,15,8.1], [201,12,8.2], [194,13,8.4],
        [186,15,8.2], [177,14,8.3], [171,12,7.9], [168,11,5.8]
      ], [[2,-32,6.5], [3,-143,7.2], [4,134,7], [5,-155,6.2], [6,136,5.7]]);
      line(plaqueEdges, 1.75, .4, [
        [8,75,-1.8], [8,70,3.6], [7,58,4], [6,44,3.7], [5.5,31,3.6], [9,18,4],
        [11,13,4.4], [18,8,4.4], [31,7,4.1], [47,7.8,3.8], [63,6.5,3.3], [76,6,3.8], [88,8,4.3], [94,11,4.4]
      ], [[2,-114,8], [3,-58,6.3], [4,-112,7.4], [5,-108,7.2], [7,-62,7.5],
        [8,24,7.3], [9,-26,8.3], [10,21,7], [11,-29,6.8], [12,30,5.8]]);
      line(plaqueEdges, 1.65, 3.1, [
        [228,56,-2], [230,61,2.2], [228,73,3.8], [228,85,4.3], [229,98,4.2],
        [226,108,4.3], [222,114,4.5], [216,120,4.2], [200,120.5,3.9],
        [184,122,3.8], [167,121,4.1], [150,121,3.9], [144,122,2.2], [140,124,-1]
      ], [[2,66,8], [3,116,7.1], [4,62,7.6], [5,100,6.3], [7,139,8.2], [8,181,7.3],
        [9,150,7.3], [10,185,7.2], [11,159,6]]);
    }
    return { sealedArms, openArms, plaqueArms };
  };
})();
