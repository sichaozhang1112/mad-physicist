// Sample the outer surface of the cartridge characters on a fine three-dimensional lattice.
// Dimensions are in map tiles. Models stand on y=0 and normally look toward +z.
(() => {
  'use strict';

  const step = 0.045;
  const sampleRadius = step * 0.77;
  const studentRadius = step * 0.88;
  window.actorVoxels = Object.freeze({
    step, radius: sampleRadius, studentRadius, presentationScale: 13,
    surface(trackParts = false) { return sculpture(trackParts, true); }
  });
  const ink = '#232735',
    steel = '#667582',
    pale = '#e1e7da',
    cyan = '#94c4d3';
  const copper = '#91462f',
    copperLight = '#b7633e',
    cheek = '#cb8458';
  const navy = '#243a49',
    dark = '#1c2934',
    sole = '#3f5360',
    gold = '#e9c765';
  const iceBlue = '#8abacd',
    glint = '#d9f1e4';
  const paletteCache = new Map();

  function color(hex) {
    if (!paletteCache.has(hex)) {
      const c = new THREE.Color(hex);
      paletteCache.set(hex, [c.r, c.g, c.b]);
    }
    return paletteCache.get(hex);
  }

  const leftLeg = 1,
    rightLeg = 2,
    freeArm = 3,
    swordArm = 4;
  function sculpture(trackWalkParts, signedY = false) {
    let walkPart = 0;
    const parts = trackWalkParts ? [] : null;
    const cells = new Map();
    // Room for a four-tile model in every direction. All geometry is local to a single actor.
    const key = (x, y, z) => (x + 120) * 65536 + (y + 120) * 256 + z + 120;
    // Cant a portrait upward around the neck so the play camera can read its face.
    let tiltSin = 0,
      tiltCos = 1;
    function tiltHead(degrees) {
      const angle = (degrees * Math.PI) / 180;
      tiltSin = Math.sin(angle);
      tiltCos = Math.cos(angle);
    }
    function stamp(bounds, distance, tint) {
      if (tiltSin) {
        const sin = tiltSin,
          cos = tiltCos,
          neckY = 1.17;
        const [x0, y0, z0, x1, y1, z1] = bounds;
        bounds = [
          x0,
          neckY + (y0 - neckY) * cos + z0 * sin,
          z0 * cos - (y1 - neckY) * sin,
          x1,
          neckY + (y1 - neckY) * cos + z1 * sin,
          z1 * cos - (y0 - neckY) * sin
        ];
        const local = distance;
        distance = (x, y, z) => local(x, neckY + (y - neckY) * cos - z * sin, z * cos + (y - neckY) * sin);
      }
      const shade = color(tint);
      const lo = bounds.slice(0, 3).map((v) => Math.ceil(v / step));
      const hi = bounds.slice(3).map((v) => Math.floor(v / step));
      for (let x = lo[0]; x <= hi[0]; x++)
        for (let y = lo[1]; y <= hi[1]; y++)
          for (let z = lo[2]; z <= hi[2]; z++) {
            if (distance(x * step, y * step, z * step) <= 0)
              cells.set(key(x, y, z), [x, y, z, shade, distance, walkPart]);
          }
    }
    function egg(x, y, z, rx, ry, rz, tint) {
      stamp(
        [x - rx, y - ry, z - rz, x + rx, y + ry, z + rz],
        (a, b, c) => ((a - x) / rx) ** 2 + ((b - y) / ry) ** 2 + ((c - z) / rz) ** 2 - 1,
        tint
      );
    }
    function box(x, y, z, rx, ry, rz, tint, r = 0.035) {
      r = Math.min(r, rx, ry, rz);
      stamp(
        [x - rx, y - ry, z - rz, x + rx, y + ry, z + rz],
        (a, b, c) => {
          const dx = Math.max(0, Math.abs(a - x) - rx + r),
            dy = Math.max(0, Math.abs(b - y) - ry + r),
            dz = Math.max(0, Math.abs(c - z) - rz + r);
          return dx * dx + dy * dy + dz * dz - r * r;
        },
        tint
      );
    }
    // A tapered capsule between joints makes pointed hair, sleeves, metal blades and shoes.
    function limb(from, to, r0, r1, tint) {
      const r = Math.max(r0, r1);
      const lo = from.map((v, i) => Math.min(v, to[i]) - r),
        hi = from.map((v, i) => Math.max(v, to[i]) + r);
      const [x, y, z] = from,
        dx = to[0] - x,
        dy = to[1] - y,
        dz = to[2] - z,
        len = dx * dx + dy * dy + dz * dz;
      stamp(
        [...lo, ...hi],
        (a, b, c) => {
          const t = Math.max(0, Math.min(1, ((a - x) * dx + (b - y) * dy + (c - z) * dz) / (len || 1)));
          return (
            (a - x - t * dx) ** 2 + (b - y - t * dy) ** 2 + (c - z - t * dz) ** 2 - (r0 + (r1 - r0) * t) ** 2
          );
        },
        tint
      );
    }
    function finish() {
      const position = [],
        normal = [],
        rgb = [],
        radius = [];
      const neighbors = [
        [-1, 0, 0],
        [1, 0, 0],
        [0, -1, 0],
        [0, 1, 0],
        [0, 0, -1],
        [0, 0, 1]
      ];
      for (const [x, y, z, shade, distance, part] of cells.values()) {
        if (neighbors.every(([a, b, c]) => cells.has(key(x + a, y + b, z + c)))) continue;
        let nx = 0,
          ny = 0,
          nz = 0;
        // A three-point neighborhood preserves hard silhouettes while rounding the interiors.
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++)
            for (let c = -1; c <= 1; c++) {
              if (cells.has(key(x + a, y + b, z + c))) continue;
              const weight = 1 / (a * a + b * b + c * c || 1);
              nx += a * weight;
              ny += b * weight;
              nz += c * weight;
            }
        // The normal of the sculpted primitive prevents a speckled face on rounded cheeks and hair.
        const px = x * step,
          py = y * step,
          pz = z * step,
          eps = 0.003;
        const ax = distance(px + eps, py, pz) - distance(px - eps, py, pz);
        const ay = distance(px, py + eps, pz) - distance(px, py - eps, pz);
        const az = distance(px, py, pz + eps) - distance(px, py, pz - eps);
        const al = Math.hypot(ax, ay, az),
          ol = Math.hypot(nx, ny, nz) || 1;
        if (al > 1e-7 && ax * nx + ay * ny + az * nz > 0) {
          nx = (0.92 * ax) / al + (0.08 * nx) / ol;
          ny = (0.92 * ay) / al + (0.08 * ny) / ol;
          nz = (0.92 * az) / al + (0.08 * nz) / ol;
        }
        const length = Math.hypot(nx, ny, nz) || 1;
        position.push(x * step, signedY ? y * step : Math.max(0, y * step), z * step);
        normal.push(nx / length, ny / length, nz / length);
        rgb.push(...shade);
        radius.push(sampleRadius);
        if (parts) parts.push(part);
      }
      const geometry = new THREE.BufferGeometry();
      for (const [name, data, size] of [
        ['position', position, 3],
        ['normal', normal, 3],
        ['color', rgb, 3],
        ['radius', radius, 1]
      ]) {
        geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
      }
      geometry.computeBoundingSphere();
      return geometry;
    }
    return {
      egg,
      box,
      limb,
      stamp,
      tiltHead,
      finish,
      parts,
      setPart(part) {
        walkPart = part;
      }
    };
  }

  function sword(s, hilt, angle, lift) {
    const dx = Math.sin(angle) * Math.cos(lift),
      dz = Math.cos(angle) * Math.cos(lift),
      dy = Math.sin(lift);
    const at = (t, side = 0) => [
      hilt[0] + dx * t + dz * side,
      hilt[1] + dy * t,
      hilt[2] + dz * t - dx * side
    ];
    s.limb(at(-0.13), at(0.11), 0.054, 0.057, '#72583d');
    s.limb(at(0.09, -0.16), at(0.09, 0.16), 0.045, 0.045, gold);
    s.limb(at(0.16), at(0.91), 0.119, 0.031, '#4c5d65');
    const brightBase = at(0.175, 0.038),
      brightTip = at(0.914, 0.011);
    brightBase[1] += 0.055;
    brightTip[1] += 0.019;
    s.limb(brightBase, brightTip, 0.078, 0.025, '#cad6ce');
  }

  function student(s, gait, pose) {
    const { egg, box, limb } = s;
    const lean = pose >= 0 ? 0.045 : 0;
    const amber = '#ce8940';
    // Keep the shoes centered under the moving ankles and the narrow soles on the floor.
    for (const side of [-1, 1]) {
      s.setPart(side < 0 ? leftLeg : rightLeg);
      const stride = side * (gait ? 0.143 : -0.068);
      limb([side * 0.19, 0.54, 0], [side * 0.2, 0.18, stride], 0.14, 0.12, navy);
      box(side * 0.219, 0.096, stride + 0.045, 0.118, 0.08, 0.151, sole, 0.048);
      box(side * 0.219, 0.038, stride + 0.045, 0.12, 0.025, 0.154, ink, 0.023);
      s.setPart(0);
      egg(side * 0.15, 0.7, -0.03, 0.218, 0.247, 0.217, '#bac9c9');
    }
    box(0, 0.87, 0, 0.274, 0.33, 0.205, '#143048', 0.092);
    box(0, 0.835, 0.189, 0.14, 0.209, 0.041, '#143048');
    box(0.042, 0.836, 0.235, 0.036, 0.163, 0.026, '#61717d');
    for (const side of [-1, 1]) {
      limb([side * 0.175, 1.12, 0], [side * 0.25, 0.62, 0.02], 0.168, 0.149, '#c9d6d4');
      limb([side * 0.175, 1.13, 0.19], [side * 0.075, 0.9, 0.215], 0.078, 0.04, pale);
    }
    // A single curved panel covers the shirt at the back; the hem catches a narrow line of light.
    egg(0, 0.833, -0.151, 0.321, 0.328, 0.168, '#c0ccca');
    box(0, 0.606, -0.176, 0.251, 0.073, 0.109, '#c6d1cd', 0.052);
    for (const side of [-1, 1]) {
      limb([side * 0.155, 1.115, -0.125], [side * 0.22, 0.613, -0.174], 0.155, 0.131, '#b9c6c5');
      limb([side * 0.213, 0.78, -0.16], [side * 0.257, 0.5, -0.178], 0.137, 0.085, '#cad5d0');
    }
    limb([-0.147, 0.597, -0.274], [0.151, 0.594, -0.271], 0.024, 0.023, '#b8c8c4');
    egg(0, 1.18, 0.02, 0.15, 0.15, 0.156, cheek);
    s.tiltHead(17);
    egg(0, 1.495, lean + 0.041, 0.389, 0.366, 0.318, amber);
    for (const side of [-1, 1]) egg(side * 0.348, 1.47, 0.015, 0.088, 0.108, 0.088, cheek);
    // The hair follows the scalp in overlapping, swept locks. Keep the volume above the glasses.
    egg(0, 1.793, -0.081, 0.431, 0.268, 0.354, '#994c40');
    egg(0, 1.587, -0.206, 0.403, 0.285, 0.234, '#743f35');
    for (const [x, y, z, tx, ty, tz, r, c] of [
      [-0.31, 1.88, -0.187, -0.452, 1.678, -0.213, 0.145, '#97553a'],
      [0.2, 1.823, -0.26, 0.361, 1.564, -0.323, 0.153, '#975135'],
      [-0.061, 1.722, -0.354, -0.197, 1.454, -0.281, 0.116, '#87462f'],
      [0.072, 1.835, -0.321, -0.002, 1.598, -0.43, 0.124, '#a25b3a'],
      [0.075, 1.947, -0.114, 0.004, 2.029, -0.242, 0.127, '#aa603e']
    ])
      limb([x, y, z], [tx, ty, tz], r, 0.024, c);
    for (const [x, y, z, r] of [
      [-0.233, 1.735, -0.262, 0.105],
      [0.044, 1.801, -0.348, 0.116],
      [0.222, 1.755, -0.26, 0.102]
    ]) {
      limb([x, y + 0.11, z + 0.03], [x - 0.045, y - 0.09, z - 0.047], r, 0.044, copper);
    }
    for (const [x, y, z, tx, ty, tz, r, c] of [
      [-0.288, 1.813, 0.024, -0.405, 1.547, 0.113, 0.143, copper],
      [0.278, 1.857, 0.003, 0.394, 1.558, 0.069, 0.149, copper],
      [-0.222, 1.917, 0.13, -0.345, 1.698, 0.218, 0.126, copper],
      [0.044, 1.924, 0.158, -0.114, 1.743, 0.275, 0.117, copper],
      [0.255, 1.888, 0.153, 0.111, 1.739, 0.281, 0.104, copperLight],
      [-0.111, 1.923, -0.099, -0.289, 2.019, -0.121, 0.132, copperLight],
      [0.033, 1.913, -0.233, 0.222, 1.996, -0.365, 0.121, copper],
      [0.344, 1.744, -0.165, 0.488, 1.678, -0.133, 0.099, copper]
    ])
      limb([x, y, z], [tx, ty, tz], r, 0.035, c);

    // Three stray hairs bend along the silhouette, just outside the larger locks.
    for (const [root, bend, tip, shade] of [
      [[-0.39, 1.81, 0.04], [-0.478, 1.815, 0.035], [-0.502, 1.773, 0.062], '#97553a'],
      [[-0.104, 2.011, -0.068], [-0.158, 2.075, -0.089], [-0.218, 2.085, -0.118], copperLight],
      [[0.282, 1.905, -0.181], [0.367, 1.941, -0.214], [0.422, 1.926, -0.256], copper]
    ]) {
      limb(root, bend, 0.047, 0.034, shade);
      limb(bend, tip, 0.034, 0.023, shade);
    }
    // The goggles in sprite 256 have separate octagonal navy rims and
    // two stepped silver reflections. Tip both lenses up towards the play camera.
    function lens(x, y, z, halfWidth, halfHeight, halfDepth, bevel, tint) {
      s.stamp(
        [
          x - halfWidth,
          y - halfHeight - halfDepth,
          z - halfHeight - halfDepth,
          x + halfWidth,
          y + halfHeight + halfDepth,
          z + halfHeight + halfDepth
        ],
        (a, b, c) => {
          const u = Math.abs(a - x);
          const v = Math.abs((b - y) * 0.87 - (c - z) * 0.49);
          const depth = Math.abs((b - y) * 0.49 + (c - z) * 0.87);
          return Math.max(
            u - halfWidth,
            v - halfHeight,
            u + v - halfWidth - halfHeight + bevel,
            depth - halfDepth
          );
        },
        tint
      );
    }
    for (const side of [-1, 1]) {
      const cx = side * 0.183,
        cz = 0.331 + lean;
      lens(cx, 1.554, cz, 0.16, 0.14, 0.066, 0.058, '#143048');
      lens(cx, 1.583, cz + 0.058, 0.104, 0.091, 0.02, 0.023, '#61717d');
      lens(cx + 0.043, 1.627, cz + 0.069, 0.043, 0.044, 0.026, 0.006, '#d3ddd4');
      lens(cx - 0.041, 1.551, cz + 0.114, 0.042, 0.041, 0.024, 0.005, '#a9b9bd');
      limb([side * 0.308, 1.559, 0.293 + lean], [side * 0.388, 1.55, -0.097], 0.052, 0.043, '#143048');
      box(side * 0.389, 1.55, 0.094, 0.048, 0.087, 0.098, '#45616c');
      box(side * 0.427, 1.567, 0.106, 0.028, 0.055, 0.064, '#abc1c5');
    }
    box(0, 1.566, 0.338 + lean, 0.054, 0.025, 0.037, '#4c5d65');
    egg(0, 1.437, 0.345 + lean, 0.075, 0.061, 0.058, '#c68542');
    box(-0.028, 1.332, 0.324 + lean, 0.067, 0.028, 0.025, '#994c40', 0.016);
    s.tiltHead(0);
    s.setPart(freeArm);
    const free = [-0.433, 0.72 + 0.08 * gait, 0.15 - 0.13 * gait];
    limb([-0.285, 1.06, -0.014], [-0.467, 0.862, -0.036], 0.146, 0.143, '#aab9ba');
    limb([-0.467, 0.862, -0.036], free, 0.13, 0.097, '#d0d6ce');
    egg(free[0], free[1] + 0.045, free[2], 0.119, 0.083, 0.116, '#7b949e');
    egg(...free, 0.111, 0.107, 0.111, amber);
    s.setPart(swordArm);
    const angles = [1.25, -1.1, 0.38, 1.02];
    const grips = [
      [0.48, 1.18, 0.07],
      [0.39, 1.12, 0.34],
      [0.35, 0.94, 0.34],
      [0.45, 0.77, 0.17]
    ];
    const hand = pose < 0 ? [0.412, 0.963, 0.145] : grips[pose];
    limb([0.273, 1.04, 0.01], hand, 0.146, 0.101, '#c1cecb');
    egg(...hand, 0.118, 0.116, 0.118, amber);
    sword(s, hand, pose < 0 ? 2.34 : angles[pose], pose < 0 ? -1.085 : [0.94, 0.16, -0.04, -0.59][pose]);
    if (pose === 1 || pose === 3) {
      // In the source, every other sword frame carries a short magenta-white crescent.
      const mirror = pose === 1 ? 1 : -1;
      const arc = (t) => [mirror * (0.69 - 1.24 * t * t), 1.17 - 0.64 * t, 0.34 + 0.62 * Math.sin(t * 1.71)];
      for (let i = 0; i < 9; i++) {
        const t = i / 9,
          tt = (i + 1) / 9,
          lo = arc(t),
          hi = arc(tt);
        const r = 0.025 + 0.049 * Math.sin(Math.PI * t);
        limb(lo, hi, r, 0.025 + 0.049 * Math.sin(Math.PI * tt), '#dd41ac');
        if (i > 1 && i < 8) {
          limb(
            [lo[0], lo[1] + 0.045, lo[2] + 0.008],
            [hi[0], hi[1] + 0.045, hi[2] + 0.008],
            0.034,
            0.032,
            '#cfddd5'
          );
        }
      }
    }
  }

  function mentor(s, who, raised, gait) {
    const { egg, limb, box } = s;
    const newton = who === 'Newton',
      galileo = who === 'Galileo';
    const coat = galileo ? '#171522' : '#143048';
    const complexion = '#eeda6d',
      features = '#994c40',
      outline = '#cad6ce';
    const silver = galileo ? '#b5c3bd' : '#a5aeaa';
    const curl = '#ce8940',
      copperShade = '#ad633b';
    for (const side of [-1, 1]) {
      const foot = side * gait * 0.04;
      box(side * 0.19, 0.104, 0.064 + foot, 0.145, 0.094, 0.169, '#191624', 0.059);
      limb([side * 0.165, 0.435, 0], [side * 0.19, 0.18, foot], 0.124, 0.114, coat);
    }
    if (galileo) {
      box(0, 0.48, -0.015, 0.346, 0.254, 0.238, coat, 0.07);
    }
    egg(0, 0.708, 0, 0.386, 0.47, 0.259, coat);
    egg(0, 1.01, -0.015, 0.362, 0.255, 0.219, coat);
    if (newton) {
      // His sprite has blue shoulders, a small white neckcloth and a red lower coat.
      egg(0, 0.516, 0.017, 0.35, 0.151, 0.237, '#994c40');
      box(0, 0.554, 0.202, 0.259, 0.069, 0.052, '#994c40', 0.038);
      limb([-0.1, 1.096, 0.194], [0.009, 0.922, 0.243], 0.071, 0.035, outline);
      limb([0.092, 1.094, 0.196], [0.009, 0.922, 0.243], 0.07, 0.035, outline);
    }
    for (const side of [-1, 1]) {
      const wrist = [side * (raised ? 0.472 : 0.364), raised ? 1.19 : 0.694, raised ? 0.313 : 0.131];
      limb([side * 0.285, 1.01, -0.014], wrist, 0.144, 0.1, coat);
      egg(wrist[0], wrist[1] - 0.006, wrist[2] + 0.02, 0.111, 0.074, 0.102, galileo ? outline : coat);
      egg(wrist[0], wrist[1] - 0.071, wrist[2] + 0.035, 0.108, 0.087, 0.096, complexion);
    }

    s.tiltHead(newton ? 23 : 21);
    // The broad forehead, square ochre eyes and mouth come from the three 16px portraits.
    egg(0, 1.478, 0.046, 0.352, 0.355, 0.294, complexion);
    for (const side of [-1, 1]) {
      egg(side * 0.317, 1.46, 0.022, 0.08, 0.11, 0.089, '#d3a453');
    }
    if (newton) {
      // Two parted copper curtains run past the jaw; their last curls turn over the shoulders.
      egg(0, 1.59, -0.184, 0.381, 0.374, 0.213, copperShade);
      for (const side of [-1, 1]) {
        egg(side * 0.144, 1.783, -0.05, 0.218, 0.183, 0.233, curl);
        limb([side * 0.097, 1.857, 0.065], [side * 0.307, 1.675, 0.195], 0.149, 0.133, curl);
        limb([side * 0.308, 1.657, 0.139], [side * 0.378, 1.304, 0.082], 0.154, 0.14, curl);
        limb([side * 0.371, 1.323, -0.041], [side * 0.421, 1.035, 0.01], 0.142, 0.112, copperShade);
        limb([side * 0.375, 1.334, 0.105], [side * 0.469, 1.104, 0.106], 0.125, 0.089, curl);
        egg(side * 0.418, 1.088, 0.123, 0.104, 0.097, 0.104, copperShade);
        limb([side * 0.468, 1.127, 0.138], [side * 0.384, 1.013, 0.146], 0.069, 0.057, curl);
      }
    } else {
      const salt = galileo ? '#b7c6c5' : '#b2bfbb';
      egg(0, 1.6, -0.161, 0.352, 0.338, 0.21, silver);
      for (const side of [-1, 1]) {
        egg(side * 0.31, 1.553, -0.065, 0.119, 0.23, 0.158, galileo ? '#74818a' : silver);
        limb([side * 0.219, 1.765, -0.098], [side * 0.306, 1.688, 0.047], 0.113, 0.08, salt);
      }
      if (galileo) {
        // Receding hair stays behind the crown, leaving both temples and upper face exposed.
        egg(0, 1.758, 0.054, 0.198, 0.109, 0.195, complexion);
        egg(0.03, 1.785, -0.093, 0.246, 0.116, 0.169, salt);
        egg(0, 1.255, 0.221, 0.268, 0.249, 0.194, '#8d9599');
        for (const side of [-1, 1]) {
          limb([side * 0.251, 1.427, 0.171], [side * 0.11, 1.117, 0.244], 0.102, 0.074, silver);
        }
        limb([-0.056, 1.304, 0.336], [0.017, 1.021, 0.276], 0.128, 0.057, silver);
      } else {
        egg(0.045, 1.791, -0.035, 0.259, 0.132, 0.213, salt);
        limb([0.086, 1.82, 0.049], [0.294, 1.607, 0.136], 0.118, 0.086, salt);
        limb([0.291, 1.61, 0.129], [0.319, 1.446, 0.101], 0.089, 0.063, silver);
        // Kelvin's beard is a single heavy slate bib, with a straight pale upper edge.
        box(0, 1.246, 0.211, 0.271, 0.175, 0.187, '#89979a', 0.09);
        egg(0, 1.317, 0.279, 0.274, 0.147, 0.141, silver);
        for (const side of [-1, 1]) {
          limb([side * 0.249, 1.427, 0.171], [side * 0.188, 1.204, 0.214], 0.092, 0.092, silver);
        }
      }
    }
    const eyeY = newton ? 1.506 : galileo ? 1.557 : 1.588;
    for (const side of [-1, 1]) {
      const eyeX = side * 0.132 - (!newton && !galileo ? 0.034 : 0);
      box(eyeX, eyeY, 0.3, galileo ? 0.069 : 0.05, galileo ? 0.053 : 0.042, 0.047, features, 0.014);
      if (galileo) box(eyeX + side * 0.035, eyeY + 0.042, 0.277, 0.086, 0.032, 0.042, features, 0.012);
    }
    egg(0, eyeY - 0.087, 0.325, 0.073, 0.064, 0.067, '#deb55f');
    if (newton) {
      box(-0.055, 1.315, 0.29, 0.072, 0.033, 0.037, features, 0.014);
    } else {
      for (const side of [-1, 1]) {
        limb([side * 0.035, 1.398, 0.357], [side * 0.187, 1.354, 0.335], 0.073, 0.056, silver);
      }
      if (galileo) box(-0.053, 1.299, 0.417, 0.075, 0.039, 0.034, features, 0.016);
      else box(-0.062, 1.319, 0.411, 0.05, 0.026, 0.022, features, 0.012);
    }
    s.tiltHead(0);
  }

  // A full-depth version of the actual sprite silhouette. Narrow ornaments keep their own
  // cross section rather than becoming part of a rectangular slab.
  function spriteSolid(s, id, w, h, alpha, shape) {
    const cart = window.MadCartridge,
      pixels = cart.pixels;
    const W = w * 8,
      H = h * 8;
    for (let y = 0; y < H; y++) {
      const row = Array.from({ length: W }, (_, x) => {
        const number = id + (x >> 3) + (y >> 3) * 16;
        return pixels[number * 64 + (y & 7) * 8 + (x & 7)];
      });
      for (let x = 0; x < W; ) {
        if (row[x] === alpha || row[x] === undefined) {
          x++;
          continue;
        }
        const a = x;
        while (x < W && row[x] !== alpha && row[x] !== undefined) x++;
        const width = x - a;
        for (let k = a; k < x; k++) {
          const chord = Math.sqrt(Math.max(0, 1 - ((2 * (k - a) + 1 - width) / width) ** 2));
          const depth = Math.max(0.052, Math.min(0.47, width * 0.049) * chord);
          const u = (k + 0.5) / 8 - W / 16,
            v = (H - y - 0.5) / 8;
          s.box(u, v, 0, 0.069, 0.072, depth, cart.palette[row[k]], 0.039);
        }
      }
    }
  }

  function ranger(s, id) {
    // The eight-pixel sentry is an amber oval inside a chalk-white shell.
    const armed = id === 498,
      open = id === 497;
    s.egg(0, 0.43, 0, 0.345, 0.389, 0.281, '#cbd3c8');
    s.egg(0, 0.43, 0.057, 0.303, 0.338, 0.273, armed ? '#bb4534' : '#c98a48');
    s.egg(0.116, 0.45, -0.087, 0.201, 0.297, 0.191, armed ? '#943d32' : '#a85f38');
    for (const side of [-1, 1]) {
      s.limb([side * 0.12, 0.72, 0.004], [side * 0.267, 0.529, 0.032], 0.064, 0.053, '#d6dac9');
      s.limb([side * 0.267, 0.529, 0.032], [side * 0.259, 0.3, 0.091], 0.058, 0.039, '#c1cbbf');
    }
    s.limb([-0.065, 0.679, 0.208], [-0.085, 0.438, 0.305], 0.042, 0.041, armed ? '#a33d30' : navy);
    s.limb([0.126, 0.627, 0.202], [0.158, 0.458, 0.268], 0.035, 0.046, '#99503c');
    s.limb([0.158, 0.458, 0.268], [0.036, 0.283, 0.292], 0.046, 0.031, '#99503c');
    for (const side of [-1, 1]) {
      s.egg(side * (open ? 0.177 : 0.118), 0.16, 0.014, 0.142, 0.115, 0.191, '#d5d8bb');
      s.egg(side * (open ? 0.163 : 0.106), 0.19, 0.107, 0.108, 0.12, 0.145, armed ? '#ae4a39' : '#d99848');
    }
  }

  function bombShell(s, id) {
    const moving = id >= 483,
      hot = id === 161 || id === 485;
    const y = (moving ? 0.32 : 0.3) - (id === 484 ? 0.038 : 0);
    const red = hot ? '#c34836' : '#e8ce64',
      low = hot ? '#963f37' : '#c98e48';
    s.egg(0, y, -0.02, 0.298, 0.267, 0.259, low);
    s.egg(-0.022, y + 0.041, 0.034, 0.276, 0.241, 0.245, red);
    s.egg(-0.123, y + 0.139, 0.181, 0.08, 0.066, 0.049, hot ? '#e69474' : '#e6e3c5');
    s.box(0.032, y + 0.249, -0.003, 0.073, 0.035, 0.069, '#4c585c');
    s.limb([0.032, y + 0.248, -0.007], [0.085, y + 0.384, -0.047], 0.062, 0.049, '#384850');
    if (!moving) {
      s.limb(
        [-0.161, y + 0.077, 0.205],
        [-0.075, y + 0.175, 0.164],
        0.067,
        0.047,
        hot ? '#d9a28b' : '#e6ddab'
      );
    }
    if (moving) {
      for (const side of [-1, 1]) {
        s.box(side * 0.118, y + 0.004, 0.253, 0.043, 0.087, 0.027, navy, 0.022);
        s.egg(side * 0.153, 0.112, 0.027 + (id === 484 ? side * 0.058 : 0), 0.111, 0.071, 0.118, low);
      }
    }
  }

  // The pupils sit on tilted facets. The high edge keeps an aperture visible from the game camera.
  function eyeFacet(s, y, z, rx, ry, tint, offset = 0) {
    const ny = 0.53,
      nz = 0.848;
    const cy = y + ny * offset,
      cz = z + nz * offset;
    s.stamp(
      [-rx, cy - ry - 0.12, cz - ry - 0.14, rx, cy + ry + 0.12, cz + ry + 0.14],
      (x, b, c) => {
        const dy = b - cy,
          dz = c - cz,
          v = dy * nz - dz * ny,
          depth = dy * ny + dz * nz;
        return Math.max(
          Math.abs(x) - rx,
          Math.abs(v) - ry,
          Math.abs(x) + Math.abs(v) - rx - ry + 0.068,
          Math.abs(depth) - 0.052
        );
      },
      tint
    );
  }

  function chargeElite(s, id) {
    const stepSide = id === 456 ? -1 : 1,
      prepared = id === 458;
    const h = prepared ? 0.82 : 0.9;
    s.egg(0, h, -0.012, 0.542, 0.532, 0.46, '#bd4635');
    s.egg(-0.061, h + 0.069, 0.033, 0.48, 0.496, 0.443, '#c84a37');
    const limbs = [
      [-0.36, 0.34, -0.1, -0.61, 0.71, -0.18],
      [0.21, 0.38, -0.05, 0.4, 0.75, -0.1],
      [0.45, 0.23, 0.03, 0.78, 0.4, 0.18],
      [0.47, -0.07, 0.12, 0.72, -0.24, 0.34],
      [0.33, -0.32, -0.02, 0.42, -0.67, 0.12],
      [0.04, -0.37, 0.23, 0.1, -0.7, 0.37],
      [-0.24, -0.32, 0.16, -0.36, -0.62, 0.37],
      [-0.47, -0.15, -0.07, -0.73, -0.36, -0.04],
      [-0.46, 0.1, 0.09, -0.78, 0.13, 0.26],
      [-0.18, 0.19, -0.36, -0.26, 0.35, -0.69],
      [0.29, -0.09, -0.32, 0.47, -0.11, -0.64],
      [-0.12, -0.18, -0.37, -0.14, -0.37, -0.7]
    ];
    for (let i = 0; i < limbs.length; i++) {
      const [x, dy, z, ex, ey, ez] = limbs[i],
        t = (i % 2 ? 1 : -1) * stepSide;
      const tip = [ex + (prepared ? 0 : t * 0.035), h + ey, ez + 0.055 * t];
      const elbow = [0.46 * x + 0.54 * ex, h + (dy + ey) * 0.5 + 0.042 * t, (z + ez) * 0.5];
      const shade = i % 3 === 0 ? '#a53d34' : '#bd4635';
      s.limb([x, h + dy, z], elbow, 0.118, 0.075, shade);
      s.limb(elbow, tip, 0.074, 0.026, shade);
    }
    eyeFacet(s, h + 0.23, 0.425, 0.287, 0.275, '#d8dfcc');
    eyeFacet(s, h + 0.23, 0.425, 0.177, 0.162, prepared ? '#edce65' : navy, 0.054);
  }

  function laserElite(s, id) {
    const armed = id === 426,
      y = armed ? 0.94 : id === 424 ? 0.67 : 0.75;
    s.egg(0, y - 0.09, -0.026, 0.554, 0.355, 0.448, '#ac6e43');
    s.egg(0, y, 0, 0.588, armed ? 0.502 : 0.425, 0.478, '#d7a14e');
    s.egg(-0.022, y + 0.076, 0.034, 0.568, armed ? 0.443 : 0.368, 0.456, '#eed365');
    for (const side of [-1, 1]) {
      s.egg(side * 0.41, y - 0.14, 0.018, 0.154, 0.121, 0.225, '#d79945');
      if (armed) {
        s.limb([side * 0.29, y + 0.34, -0.006], [side * 0.56, y + 0.69, -0.092], 0.106, 0.027, '#edcf68');
        s.limb([side * 0.36, y - 0.22, 0.04], [side * 0.56, 0.186, 0.15], 0.106, 0.065, '#bc8543');
        s.limb([side * 0.51, 0.249, 0.13], [side * 0.62, 0.135, 0.198], 0.077, 0.037, '#a7623a');
      } else {
        s.egg(side * 0.288, 0.324, 0.026, 0.147, 0.136, 0.199, '#b97d45');
      }
    }
    eyeFacet(s, y + 0.222, 0.429, 0.287, 0.264, '#d9dfca');
    eyeFacet(s, y + 0.222, 0.429, 0.164, 0.152, armed ? '#bd4938' : navy, 0.056);
  }

  function portal(s, id) {
    if (id === 430) {
      // This is the cartridge's CLEAR sign, including its exact five rows of lettering.
      s.box(0, 0.9, -0.036, 0.945, 0.819, 0.095, '#707d83');
      s.box(0, 0.9, 0.052, 0.887, 0.751, 0.044, '#a5aeaa');
      s.stamp(
        [-0.53, 0.22, 0.078, 0.53, 1.6, 0.144],
        (x, y, z) => Math.max(Math.abs(x) / 0.52 + Math.abs(y - 0.91) / 0.68 - 1, Math.abs(z - 0.114) - 0.03),
        '#dfbd66'
      );
      s.stamp(
        [-0.42, 0.34, 0.108, 0.42, 1.48, 0.169],
        (x, y, z) => Math.max(Math.abs(x) / 0.42 + Math.abs(y - 0.91) / 0.57 - 1, Math.abs(z - 0.141) - 0.03),
        '#c78d47'
      );
      const p = window.MadCartridge.pixels;
      for (let r = 6; r <= 10; r++)
        for (let c = 0; c < 16; c++) {
          if (p[(430 + (r >> 3) * 16 + (c >> 3)) * 64 + (r & 7) * 8 + (c & 7)] === 12) {
            s.box((c - 7.5) * 0.112, 0.91 + (8 - r) * 0.112, 0.184, 0.058, 0.058, 0.027, '#904b3e', 0.01);
          }
        }
      return;
    }
    const phase = [460, 462, 428].indexOf(id);
    s.egg(0, 0.98, 0, 0.388, 0.704, 0.221, '#6598b3');
    s.egg(-0.018, 1.01, 0.064, 0.344, 0.627, 0.197, '#72aac8');
    s.egg(0.023, 0.99, 0.168, 0.166, 0.374, 0.132, '#86b8d1');
    for (let i = 0; i < 9; i++) {
      const t = (i * 2 * Math.PI) / 9 + 0.34 * phase;
      const x = Math.cos(t) * (0.41 + 0.045 * (i % 3)),
        y = 0.98 + Math.sin(t) * (0.68 + 0.04 * (i % 2));
      const z = 0.11 * Math.sin(i * 2.1 + phase);
      s.limb(
        [x, y, z],
        [x - 0.068 * Math.sin(t), y + 0.078 * Math.cos(t), z + 0.025],
        0.06,
        0.037,
        i % 3 ? '#72aac8' : '#86b8d1'
      );
    }
  }

  function propOrCreature(s, id, w, h, alpha, shape) {
    const { egg, box, limb } = s;
    if (id >= 496 && id <= 498) {
      ranger(s, id);
    } else if ([161, 226, 483, 484, 485].includes(id)) {
      bombShell(s, id);
    } else if ([454, 456, 458].includes(id)) {
      chargeElite(s, id);
    } else if ([422, 424, 426].includes(id)) {
      laserElite(s, id);
    } else if ([430, 460, 462, 428].includes(id)) {
      portal(s, id);
    } else if (id === 144) {
      // Fractured masonry from the lab. A clipped slab with a forked fault across the top.
      const shape = (x, y, z) =>
        Math.max(
          Math.abs(x) - 0.454,
          Math.abs(z) - 0.438,
          Math.abs(x) + Math.abs(z) - 0.735,
          0.035 - y,
          y - (0.678 - 0.13 * x - 0.085 * z),
          y + 0.64 * Math.abs(x) - 0.895,
          y + 0.6 * Math.abs(z) - 0.86
        );
      const bounds = [-0.47, 0, -0.45, 0.47, 0.79, 0.45];
      s.stamp(bounds, shape, '#65717a');
      s.stamp(bounds, (x, y, z) => Math.max(shape(x, y, z), 0.48 - y, 0.11 - x - 0.5 * z), '#85908f');
      s.stamp(
        bounds,
        (x, y, z) => {
          const main = Math.abs(x + 0.071 * Math.round(z / 0.115) + 0.035) - 0.032;
          const fork = Math.max(-0.12 - z, Math.abs(z - 0.2 - 0.51 * x) - 0.033, -x);
          return Math.max(shape(x, y, z), Math.min(main, fork), 0.24 - y);
        },
        '#4b5c65'
      );
    } else if (id === 224) {
      egg(-0.116, 0.365, 0, 0.23, 0.242, 0.232, '#b34d38');
      egg(0.102, 0.37, 0, 0.225, 0.23, 0.235, '#c85239');
      limb([0.01, 0.53, -0.016], [0.081, 0.73, -0.04], 0.044, 0.028, '#6d4931');
      limb([0.041, 0.64, -0.035], [-0.148, 0.726, -0.051], 0.072, 0.021, '#88ad53');
      egg(-0.134, 0.438, 0.185, 0.064, 0.067, 0.027, '#e9b879');
    } else if (id === 208) {
      const cx = -0.01,
        cy = 0.64;
      for (let a = 0; a < 10; a++) {
        const at = (i) => [
          cx + Math.cos((i * Math.PI) / 5) * 0.19,
          cy + Math.sin((i * Math.PI) / 5) * 0.13,
          0
        ];
        limb(at(a), at(a + 1), 0.059, 0.059, gold);
      }
      limb([0.015, 0.544, 0], [0.096, 0.16, 0], 0.066, 0.057, '#c38943');
      box(0.167, 0.235, 0, 0.097, 0.043, 0.059, gold);
      box(0.145, 0.33, 0, 0.06, 0.04, 0.052, gold);
    } else if (id === 396 || id === 398) {
      // Four gold wings and a single pearl-colored center appear in both guide frames.
      const flap = id === 398 ? 0.065 : -0.025;
      egg(0, 0.99, 0, 0.203, 0.212, 0.184, '#ce8940');
      egg(0, 1.008, 0.088, 0.153, 0.153, 0.139, '#eeda6d');
      box(0, 1.04, 0.205, 0.057, 0.057, 0.034, '#d7ded4', 0.024);
      for (const side of [-1, 1]) {
        limb([side * 0.16, 1.061, -0.01], [side * 0.601, 1.265 + flap, -0.066], 0.081, 0.163, '#eeda6d');
        box(side * 0.678, 1.279 + flap, -0.068, 0.114, 0.107, 0.076, '#eeda6d', 0.034);
        limb(
          [side * 0.643, 1.354 + flap, -0.078],
          [side * 0.766, 1.408 + flap, -0.08],
          0.078,
          0.047,
          '#ce8940'
        );
        limb([side * 0.153, 0.909, 0.008], [side * 0.334, 0.792 - flap, 0.031], 0.067, 0.076, '#eeda6d');
        limb(
          [side * 0.334, 0.792 - flap, 0.031],
          [side * 0.43, 0.648 - flap, 0.027],
          0.076,
          0.052,
          '#eeda6d'
        );
      }
      egg(-0.074, 0.499, -0.018, 0.044, 0.043, 0.042, '#ce8940');
      egg(0.055, 0.316, 0.021, 0.039, 0.038, 0.039, '#ce8940');
    } else if (id >= 480 && id <= 482) {
      // A domed icy cap above the cartridge's three dark notches in the skirt.
      const jump = id === 482 ? 0.065 : 0;
      egg(0, 0.347 + jump, 0, 0.318, 0.246, 0.258, '#75a8c1');
      box(0, 0.225 + jump, 0.013, 0.305, 0.103, 0.212, '#4c5d65', 0.078);
      for (const side of [-1, 0, 1]) {
        box(side * 0.206, 0.122 + jump, 0.045, 0.073, 0.083, 0.126, '#7f9198', 0.039);
      }
      for (const side of [-1, 1]) {
        box(side * 0.182, 0.337 + jump, 0.205, 0.054, 0.064, 0.039, '#172533', 0.022);
      }
      egg(-0.11, 0.488 + jump, 0.083, 0.115, 0.055, 0.097, '#b1c8cb');
    } else if (id === 368 || id === 369 || id === 370 || id === 371) {
      const cold = id === 371;
      egg(0, 0.45, 0, 0.39, 0.405, 0.39, cold ? iceBlue : steel);
      egg(-0.125, 0.64, 0.246, 0.104, 0.058, 0.064, cold ? glint : '#a9b8b6');
    } else {
      spriteSolid(s, id, w, h, alpha, shape);
    }
  }

  // Pose the same sampled shell in the color, shadow and cutaway passes.
  // Only the standing student owns a rig. Attacks still use their authored cartridge poses.
  function bindStudentWalk(geometry, parts) {
    const positions = geometry.attributes.position,
      normals = geometry.attributes.normal;
    const rest = positions.array.slice(),
      restNormals = normals.array.slice();
    positions.setUsage(THREE.DynamicDrawUsage);
    normals.setUsage(THREE.DynamicDrawUsage);
    geometry.boundingSphere.radius += 0.68;

    const feet = [-1, 1].map((side) => ({
      restX: side * 0.219 * 1.28,
      restZ: (-side * 0.068 + 0.045) * 1.17,
      x: 0,
      y: 0,
      z: 0,
      planted: false,
      anchorX: 0,
      anchorZ: 0,
      startX: 0,
      startY: 0,
      startZ: 0,
      delay: 0
    }));
    let lastTick = -1,
      lastRoom = -1,
      lastX = 0,
      lastZ = 0,
      lastAngle = 0;
    let phase = 0,
      energy = 0,
      moving = false,
      posed = false,
      settle = 9;
    const smooth = (t) => t * t * (3 - 2 * t);
    const clamp = (t) => Math.max(0, Math.min(1, t));

    function deform() {
      const beat = phase * Math.PI * 2;
      const transfer = Math.sin(beat) * energy;
      const sway = -0.055 * transfer;
      const bob = 0.045 * transfer * transfer;
      const twist = Math.cos(beat) * 0.093 * energy;
      const ct = Math.cos(twist),
        st = Math.sin(twist);
      // Rotate each arm, hand and (on the right) hilt/blade together about its shoulder.
      const swing = Math.cos(beat) * energy;
      const freeCos = Math.cos(0.61 * swing),
        freeSin = Math.sin(0.61 * swing);
      const swordCos = Math.cos(-0.32 * swing),
        swordSin = Math.sin(-0.32 * swing);
      for (let i = 0; i < parts.length; i++) {
        const k = i * 3,
          part = parts[i];
        let x = rest[k],
          y = rest[k + 1],
          z = rest[k + 2];
        let nx = restNormals[k],
          ny = restNormals[k + 1],
          nz = restNormals[k + 2];
        if (part === leftLeg || part === rightLeg) {
          const foot = feet[part === leftLeg ? 0 : 1];
          // Boots translate rigidly. Between ankle and hip the knee bends into the swing.
          const w = clamp((0.411 - y) / 0.255);
          const knee = 4 * w * (1 - w);
          x += foot.x * w + sway * (1 - w);
          y += foot.y * w + bob * (1 - w);
          z += foot.z * w + knee * foot.y * 0.46;
          if (w > 0 && w < 1) {
            ny =
              (ny + (nx * (foot.x - sway) + nz * (foot.z + (4 - 8 * w) * foot.y * 0.46)) / 0.255) /
              Math.max(0.25, 1 - (foot.y - bob) / 0.255);
            const length = Math.hypot(nx, ny, nz) || 1;
            nx /= length;
            ny /= length;
            nz /= length;
          }
        } else {
          if (part === freeArm || part === swordArm) {
            const free = part === freeArm;
            const co = free ? freeCos : swordCos,
              sn = free ? freeSin : swordSin;
            const shoulderY = free ? 0.764 : 0.75,
              shoulderZ = free ? -0.016 : 0.012;
            const dy = y - shoulderY,
              dz = z - shoulderZ;
            y = shoulderY + dy * co - dz * sn;
            z = shoulderZ + dy * sn + dz * co;
            const prevY = ny;
            ny = prevY * co - nz * sn;
            nz = prevY * sn + nz * co;
          }
          const prevX = x,
            prevNX = nx;
          x = prevX * ct + z * st + sway;
          z = z * ct - prevX * st;
          nx = prevNX * ct + nz * st;
          nz = nz * ct - prevNX * st;
          y += bob;
        }
        positions.setXYZ(i, x, y, z);
        normals.setXYZ(i, nx, ny, nz);
      }
      positions.needsUpdate = normals.needsUpdate = true;
    }

    function restoreRest() {
      positions.array.set(rest);
      normals.array.set(restNormals);
      positions.needsUpdate = normals.needsUpdate = true;
      posed = false;
    }

    geometry.userData.poseWalk = (frame, player) => {
      const x = player.x / 8,
        z = player.y / 8;
      if (frame.tick === lastTick && frame.level === lastRoom && x === lastX && z === lastZ) return;
      const dx = x - lastX,
        dz = z - lastZ,
        distance = Math.hypot(dx, dz);
      const dt = frame.tick - lastTick,
        angle = Math.atan2(player.dx, player.dy);
      // Even diagonal haste plus a butter slide moves at most three cartridge pixels per axis per tick.
      const reset =
        lastTick < 0 ||
        dt <= 0 ||
        dt > 8 ||
        lastRoom !== frame.level ||
        distance > 0.54 * dt ||
        player.stun ||
        player.dead ||
        frame.dialog;
      // Pivot through ordinary corners on the planted sole. A full reversal starts a fresh step.
      const reversed = Math.cos(angle - lastAngle) < -0.5;
      lastTick = frame.tick;
      lastRoom = frame.level;
      lastAngle = angle;
      lastX = x;
      lastZ = z;
      if (reset) {
        if (posed) restoreRest();
        moving = posed = false;
        energy = 0;
        settle = 9;
        for (const f of feet) {
          f.x = f.y = f.z = 0;
          f.planted = false;
        }
        return;
      }
      if (distance > 0.0001) {
        const speed = distance / dt;
        const fast = clamp((speed - 0.125) / 0.125);
        const stride = 2.05 + 0.92 * fast,
          stance = 0.37 - 0.085 * fast;
        if (!moving || reversed) {
          phase = stance * 0.5;
          for (const f of feet) f.planted = false;
        }
        const previousPhase = phase,
          advance = distance / stride;
        phase = (previousPhase + advance) % 1;
        energy = Math.min(1, energy + dt / 4);
        const sa = Math.sin(angle),
          ca = Math.cos(angle);
        for (let i = 0; i < feet.length; i++) {
          const f = feet[i],
            t = (phase + 0.5 * i) % 1;
          const u = clamp((t - stance) / (1 - stance));
          const reach = stride * stance * 0.5;
          // The swing starts and ends at zero world speed, matching the planted foot.
          const roll = u * (1 - u) * (1 - 2 * u) ** 5;
          const travel =
            t < stance ? reach - stride * t : reach * (2 * smooth(u) - 1) - stride * (1 - stance) * roll;
          const lateral = (dx * ca - dz * sa) / distance;
          const forward = (dx * sa + dz * ca) / distance;
          f.x = lateral * travel;
          f.z = forward * travel;
          f.y = (0.171 + 0.055 * fast) * Math.sin(Math.PI * u) ** 2 * energy;
          if (t < stance) {
            const newStep =
              Math.floor(previousPhase + 0.5 * i + advance) !== Math.floor(previousPhase + 0.5 * i);
            if (!f.planted || newStep) {
              f.anchorX = x + (f.x + f.restX) * ca + (f.z + f.restZ) * sa;
              f.anchorZ = z - (f.x + f.restX) * sa + (f.z + f.restZ) * ca;
            }
            const ax = f.anchorX - x,
              az = f.anchorZ - z;
            f.x = ax * ca - az * sa - f.restX;
            f.z = ax * sa + az * ca - f.restZ;
          }
          f.planted = t < stance;
        }
        moving = posed = true;
        settle = 0;
      } else {
        if (!posed) return;
        if (moving) {
          // Finish the airborne step first, then release the stance foot into the idle pose.
          for (const f of feet) {
            f.startX = f.x;
            f.startY = f.y;
            f.startZ = f.z;
            f.delay = f.planted ? 4 : 0;
            f.planted = false;
          }
          moving = false;
        }
        settle = Math.min(9, settle + dt);
        for (const f of feet) {
          const u = clamp((settle - f.delay) / 5),
            keep = 1 - smooth(u);
          f.x = f.startX * keep;
          f.z = f.startZ * keep;
          f.y =
            f.startY * keep +
            Math.min(0.082, Math.hypot(f.startX, f.startZ) * 0.35) * Math.sin(Math.PI * u) ** 2;
        }
        energy = Math.max(0, energy - dt / 6);
        if (settle === 9) {
          restoreRest();
          return;
        }
      }
      deform();
    };
  }

  window.createCartSculpt = function (id, w = 1, h = 1, alpha = 1, shape = 'actor') {
    const s = sculpture(shape === 'student');
    let rotate = 0,
      tx = 0,
      tz = 0;
    if (shape === 'student' || [256, 258, 260, 262, 264, 266].includes(id)) {
      student(s, id % 4 === 2 ? 1 : 0, -1);
    } else if ((id >= 288 && id <= 302 && id % 2 === 0) || [336, 339, 342, 345].includes(id)) {
      const front = id < 296,
        side = id >= 336;
      const pose = side ? (id - 336) / 3 : front ? (id - 288) / 2 : (id - 296) / 2;
      student(s, 1, pose);
      rotate = side ? Math.PI / 2 : front ? 0 : Math.PI;
      tx = side ? -0.5 : 0;
      tz = side ? 0 : front ? -0.5 : 0.5;
    } else if ([448, 450, 452, 416, 418, 420, 486, 488, 490].includes(id)) {
      const who = id >= 486 ? 'Kelvin' : id >= 448 ? 'Newton' : 'Galileo';
      mentor(s, who, [452, 420, 490].includes(id), [450, 418, 488].includes(id) ? 1 : 0);
    } else {
      propOrCreature(s, id, w, h, alpha, shape);
    }
    const geometry = s.finish();
    const human =
      shape === 'student' ||
      [
        256, 258, 260, 262, 264, 266, 288, 290, 292, 294, 296, 298, 300, 302, 336, 339, 342, 345, 448, 450,
        452, 416, 418, 420, 486, 488, 490
      ].includes(id);
    if (human) {
      // Source heads occupy over half the character. Keep that proportion at the play camera's scale.
      const points = geometry.attributes.position,
        normals = geometry.attributes.normal;
      for (let i = 0; i < points.count; i++) {
        const y = points.getY(i);
        const aboveCollar = Math.max(0, Math.min(1, (y - 1.11) / 0.23));
        const sx = 1.28 + 0.14 * aboveCollar;
        const sz = 1.17 + 0.04 * aboveCollar;
        const sy = y <= 0.25 ? 0.82 : y < 1.15 ? 0.69 : 1.25;
        const height =
          0.82 * Math.min(y, 0.25) +
          0.69 * Math.min(0.9, Math.max(0, y - 0.25)) +
          1.25 * Math.max(0, y - 1.15);
        points.setXYZ(i, points.getX(i) * sx, height, points.getZ(i) * sz);
        const nx = normals.getX(i) / sx,
          ny = normals.getY(i) / sy,
          nz = normals.getZ(i) / sz;
        const length = Math.hypot(nx, ny, nz) || 1;
        normals.setXYZ(i, nx / length, ny / length, nz / length);
      }
      // The projected splat still needs to overlap adjacent samples after the silhouette is widened.
      const radii = geometry.attributes.radius;
      for (let i = 0; i < radii.count; i++) radii.setX(i, studentRadius);
      geometry.computeBoundingSphere();
    }
    if ([161, 226, 483, 484, 485, 496, 497, 498, 422, 424, 426, 454, 456, 458].includes(id)) {
      geometry.scale(1.13, 1.12, 1.1);
      const radii = geometry.attributes.radius;
      for (let i = 0; i < radii.count; i++) radii.setX(i, step * 0.85);
    }
    if (rotate) geometry.rotateY(rotate);
    if (tx || tz) geometry.translate(tx, 0, tz);
    if (shape === 'student') bindStudentWalk(geometry, s.parts);
    return geometry;
  };
})();
