// Alternative sculpts for the same one-eyed creature, in the ending's local coordinates.
(() => {
  const tau = Math.PI * 2;

  const { coiled, relief, eye } = window.azathothArt;

  function eclipse(stage, parent) {
    const group = new THREE.Group();
    parent.add(group);
    const arms = [];
    const trail = (path, radius, phase) =>
      arms.push(
        stage.tentacle(group, path, {
          radius,
          tipRadius: 0.36,
          amplitude: radius * 0.9,
          phase,
          finish: 'ribbon',
          color: '#455773',
          belly: '#839ca0',
          highlight: '#cac2a0',
          name: 'Eclipse streamer'
        })
      );
    trail(
      [
        [-14, -14, -5],
        [-30, -13, -7],
        [-45, -21, -6],
        [-69, -22, -3],
        [-82, -32, -2],
        [-95, -31, -1]
      ],
      4.3,
      0.4
    );
    trail(
      [
        [-19, -4, -6],
        [-30, 2, -6],
        [-51, -9, -5],
        [-71, -6, -4],
        [-95, -13, -2],
        [-102, -9, -1]
      ],
      3.4,
      3.4
    );
    trail(
      [
        [-12, 9, -5],
        [-27, 19, -2],
        [-54, 12, -3],
        [-76, 17, -4],
        [-89, 14, -2]
      ],
      3.1,
      5.1
    );
    trail(
      [
        [15, 0, -6],
        [34, -7, -7],
        [55, -4, -3],
        [69, -15, -4],
        [85, -20, -1],
        [97, -16, 0]
      ],
      3.7,
      2.5
    );
    trail(
      [
        [9, 14, -5],
        [30, 17, -3],
        [49, 28, -4],
        [70, 27, -3],
        [87, 17, -2],
        [101, 20, 1]
      ],
      4.4,
      1.1
    );

    // An actual aperture separates the central mass from its broken, toothed corona.
    const ring = relief(
      group,
      'Broken eclipse corona',
      33,
      33,
      -4,
      (x, y) => {
        const a = Math.atan2(y, x),
          r = Math.hypot(x, y);
        const phase = (a * 12) / tau;
        const segment = Math.round(phase),
          within = Math.abs(phase - segment);
        const outer = (segment % 3 === 0 ? 32 : 28.5) - within * 3;
        if (r < 21 || r > outer || within > 0.415) return null;
        return 1 + 4 * Math.sin((Math.PI * (r - 21)) / (outer - 21)) + 1.2 * Math.cos(phase * tau);
      },
      (x, y) => {
        const r = Math.hypot(x, y);
        if (r < 22.8) return '#e9be71';
        if (r < 24.1) return '#ac8759';
        return Math.round((Math.atan2(y, x) * 12) / tau) % 3 === 0 && r > 27 ? '#8da4a7' : '#536676';
      }
    );
    const nucleus = relief(
      group,
      'Occulted moon',
      18,
      18,
      -3,
      (x, y) => {
        const r = Math.hypot(x, y) / 17.3;
        return r > 1 ? null : 1 + 8 * Math.sqrt(1 - r * r);
      },
      (x, y) => {
        if (Math.hypot(x - 2.8, y + 1.9) > 17.4) return '#e5bb72';
        if (Math.hypot(x - 2, y + 1) > 16.9) return '#9a7660';
        return y - 0.48 * x > 5.5 ? '#424458' : '#2c3448';
      }
    );
    const lens = eye(group, 2, -1.8, 10.1, 9.7, 5.6, '#eab555', '#f1dc93');
    // The front arc cuts below the eye. Its far half vanishes behind the corona.
    const band = relief(
      group,
      'Inclined orbit',
      55,
      25,
      (z) => z - 1.4,
      (x, y) => {
        const dy = y - 0.295 * x - 1,
          a = Math.atan2(dy / 9.5, x / 52),
          r = Math.hypot(x / 52, dy / 9.5);
        if (Math.abs(r - 1) > 0.073 || Math.cos(a * 6 + 1.3) > 0.948) return null;
        return 2.5 + 15 * Math.sin(a);
      },
      (x, y) => (y > 0.295 * x + 1 ? '#d2a566' : '#637a85'),
      0.7
    );
    return (tick) => {
      for (const arm of arms) arm.update(tick);
      ring.rotation.z = 0.052 * Math.sin(tick / 71);
      band.rotation.z = 0.06 * Math.sin(tick / 49);
      const drift = 0.45 * Math.sin(tick / 41);
      nucleus.position.y = drift;
      lens.position.y = 1.8 + drift;
    };
  }

  function bell(stage, parent) {
    const mantle = new THREE.Group();
    parent.add(mantle);
    const arms = [];
    const drape = (path, radius, phase, fringe = false) =>
      arms.push(
        stage.tentacle(mantle, path, {
          radius,
          tipRadius: 0.35,
          amplitude: radius * 1.04,
          phase,
          finish: fringe ? 'ribbon' : 'smooth',
          color: fringe ? '#6e738f' : '#426f7d',
          belly: fringe ? '#b1ada8' : '#8cb7b2',
          highlight: '#d5cfb1',
          name: 'Abyssal bell arm'
        })
      );
    drape(
      [
        [-34, -5, -5],
        [-46, -1, -5],
        [-57, 8, -6],
        [-69, 8, -5],
        [-78, -2, -2],
        [-92, -5, 0],
        [-100, 4, 1]
      ],
      3.8,
      0.6
    );
    drape(
      [
        [34, -6, -4],
        [47, 1, -4],
        [58, -2, -5],
        [69, -8, -4],
        [85, -3, -2],
        [91, 7, -1],
        [102, 8, 0]
      ],
      3.7,
      3.1
    );
    drape(
      [
        [-28, -2, 0],
        [-39, 9, 0],
        [-41, 22, 1],
        [-55, 29, 2],
        [-69, 22, 3],
        [-74, 14, 3],
        [-82, 16, 4]
      ],
      3.8,
      2.2
    );
    drape(
      [
        [26, -3, 0],
        [39, 10, 0],
        [41, 25, 2],
        [53, 31, 2],
        [66, 27, 1],
        [72, 17, 3],
        [80, 18, 4]
      ],
      4,
      5.3
    );
    drape(
      [
        [-19, -3, 1],
        [-26, 11, 2],
        [-21, 24, 3],
        [-23, 34, 3],
        [-32, 36, 3],
        [-38, 31, 4]
      ],
      3,
      4.2,
      true
    );
    drape(
      [
        [16, -3, 1],
        [24, 9, 2],
        [19, 21, 3],
        [22, 33, 3],
        [33, 36, 4],
        [39, 29, 4]
      ],
      3,
      0.9,
      true
    );
    drape(
      [
        [-8, -2, -3],
        [-14, 12, -1],
        [-8, 21, 0],
        [-12, 31, 0],
        [-13, 39, 2]
      ],
      1.7,
      3.4
    );
    drape(
      [
        [8, -2, -3],
        [12, 12, -2],
        [9, 23, 0],
        [14, 30, 2],
        [12, 37, 3]
      ],
      1.7,
      1.9
    );

    const edge = (x) => Math.sqrt(Math.max(0, 1 - (x / 40) ** 2));
    const top = (x) => -8 - 26 * edge(x);
    const hem = (x) => -9 + 11 * edge(x) + 2.3 * Math.cos(x * 0.37);
    const meridian = (x, y) => Math.abs(Math.sin((x / (26 + (y + 28) * 0.45)) * Math.PI * 2.85));
    relief(
      mantle,
      'Pleated bell mantle',
      41,
      36,
      -5,
      (x, y) => {
        if (Math.abs(x) > 40 || y < top(x) || y > hem(x)) return null;
        const v = (y - top(x)) / (hem(x) - top(x));
        return 1 + 10.5 * edge(x) * Math.sin(0.31 + v * 2.4) + 1.9 * (1 - meridian(x, y)) * v;
      },
      (x, y) => {
        const fromHem = hem(x) - y,
          v = (y - top(x)) / (hem(x) - top(x));
        if (fromHem < 2) return '#a8c8b7';
        if (fromHem < 5) return '#456675';
        if (meridian(x, y) < 0.23 && v > 0.2) return '#a8c8be';
        if (v < 0.25 && x < 0) return '#b8d2c8';
        if (v > 0.7) return '#617e91';
        return x > 12 ? '#7391a3' : '#86a8b6';
      }
    );
    const lens = eye(mantle, 2, -8, 14.2, 12.5, 5.8, '#dba568', '#e9debc');
    return (tick) => {
      const pulse = Math.sin(tick / 29);
      mantle.scale.set(1 + 0.018 * pulse, 1 - 0.04 * pulse, 1);
      lens.scale.y = 0.93 + 0.07 * Math.sin(tick / 49);
      for (const arm of arms) arm.update(tick * 0.8);
    };
  }

  // Coordinates follow the ending's cabinet camera: +Y runs downward and +Z faces the viewer.
  // The outer tracks make the silhouette; the last two tracks thread the arms into the eye socket.
  const layouts = {
    crescent: [
      [[-8,-9,-9],[-27,-13,-12],[-41,-25,-11],[-49,-41,-6],[-47,-51,1],[-38,-57,3],[-27,-56,4],[-19,-49,4]],
      [[4,-12,-10],[15,-23,-11],[18,-41,-9],[30,-51,-6],[46,-59,-2],[60,-58,1],[70,-51,2],[72,-41,3],[67,-34,3]],
      [[-14,-2,-8],[-38,-2,-9],[-61,-17,-8],[-71,-34,-5],[-72,-46,-1],[-64,-55,1],[-54,-56,2],[-46,-50,3]],
      [[13,1,-7],[37,-3,-6],[51,-18,-3],[60,-36,1],[76,-45,3],[89,-44,5],[99,-36,6],[102,-24,6],[96,-14,6],[86,-11,5]],
      [[-12,7,-2],[-35,14,1],[-60,10,0],[-79,-2,-2],[-90,-18,-3],[-89,-30,0],[-81,-36,2],[-73,-32,3]],
      [[10,11,-2],[26,22,2],[50,22,4],[69,11,5],[75,-2,3],[79,-16,2],[89,-24,2],[100,-23,3],[106,-15,3]],
      [[-15,10,-6],[-23,6,4],[-24,-2,11],[-19,-7,17],[-12,-7,22],[-6,-4.2,26],[-2,-9,27],[-4,-20,21],[-11,-30,11],[-14,-41,3],[-8,-50,1],[1,-54,0],[11,-52,0],[17,-46,-1]],
      [[-5,13,-3],[-16,18,2],[-32,20,7],[-53,15,10],[-64,6,8],[-64,-3,5],[-59,-7,4],[-54,-4,4]]
    ],
    current: [
      [[-7,-10,-7],[-27,-16,-10],[-46,-23,-9],[-64,-22,-5],[-82,-15,-4],[-94,-16,-1],[-104,-22,0]],
      [[0,-13,-9],[17,-21,-12],[38,-17,-10],[55,-9,-5],[72,-9,-2],[90,-18,0],[101,-16,1]],
      [[-13,-1,-5],[-37,-7,-8],[-58,-10,-4],[-76,-7,-1],[-92,1,1],[-105,2,3]],
      [[10,-9,-5],[17,-14,1],[22,-14,9],[22,-9,17],[18,-5,23],[17.7,0.7,26],[21,5,27],[29,7,25],[42,5,18],[56,-2,7],[70,-4,3],[88,0,3],[101,-5,2],[108,-10,2]],
      [[-10,10,-4],[-27,10,-2],[-44,4,-1],[-59,3,1],[-76,8,2],[-91,18,2],[-102,15,3]],
      [[8,12,-4],[25,18,-3],[46,24,-1],[64,21,3],[80,13,5],[91,11,5],[104,14,3]],
      [[-2,5,5],[-14,12,10],[-34,18,9],[-51,16,6],[-63,17,5],[-79,26,6],[-91,30,7],[-99,26,7]],
      [[-5,-4,-6],[10,0,-6],[27,7,-4],[40,13,-1],[52,12,1],[65,7,3],[82,3,4],[96,7,4]]
    ],
    orbit: [
      [[-8,-8,-11],[-25,-23,-14],[-45,-31,-12],[-64,-28,-6],[-76,-17,0],[-76,-2,5],[-63,9,9],[-49,10,11],[-43,7,12]],
      [[3,-12,-12],[25,-23,-13],[54,-28,-10],[76,-20,-6],[83,-5,0],[77,6,4],[60,14,8],[43,16,9],[37,13,8]],
      [[-12,0,-7],[-35,8,-9],[-59,5,-5],[-77,-6,1],[-89,-22,6],[-91,-35,10],[-83,-41,11],[-69,-39,9],[-64,-34,7]],
      [[12,2,-9],[35,-4,-10],[54,-1,-6],[72,10,-2],[90,21,5],[95,31,9],[86,35,11],[70,34,11],[63,29,10]],
      [[-8,12,-8],[-29,26,-10],[-53,27,-8],[-76,20,-3],[-84,7,1],[-76,-3,5],[-59,-12,8],[-45,-15,7]],
      [[9,9,-6],[30,20,-5],[49,19,-3],[68,8,1],[82,-10,4],[88,-25,7],[83,-35,8],[71,-37,7],[63,-34,6]],
      [[-10,9,3],[-17,12,11],[-16,12,19],[-12,11.1,25],[-5,14.3,27],[3,14.7,28],[9.5,13.4,28],[16.5,6.5,27],[20,5.2,27],[33,-1,23],[50,-12,17],[59,-23,11],[55,-30,6],[44,-31,4]],
      [[3,-12,-7],[-8,-17,-4],[-22,-14,2],[-34,-2,10],[-46,12,15],[-59,24,17],[-75,29,15],[-86,26,11],[-90,17,8],[-86,11,7]]
    ]
  };

  window.createAzathothStudyForm = function createAzathothStudyForm(stage, parent, key) {
    if (Object.hasOwn(layouts, key)) return coiled(stage, parent, layouts[key]);
    if (key === 'coiled') return coiled(stage, parent);
    if (key === 'eclipse') return eclipse(stage, parent);
    if (key === 'bell') return bell(stage, parent);
    throw new Error('Unknown Azathoth form: ' + key);
  };
})();
