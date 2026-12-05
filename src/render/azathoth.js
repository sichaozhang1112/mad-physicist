// The Coiled Eye and the voxel reliefs shared with its design studies.
(() => {
  // The cabinet camera reveals both the stepped front and the sides of these solid voxel columns.
  function relief(parent, name, width, height, back, front, ink, cell = 1) {
    const T = window.THREE;
    const columns = [];
    for (let y = -height; y <= height; y += cell) {
      for (let x = -width; x <= width; x += cell) {
        const z = front(x, y);
        if (z === null) continue;
        const side = front(x + cell, y) ?? z;
        const above = front(x, y - cell) ?? z;
        const light = Math.max(0.62, Math.min(1.18, 0.92 + (side - above) * 0.12));
        const bottom = typeof back === 'function' ? back(z) : back;
        const top = Math.max(bottom + cell * 0.5, Math.round(z / cell) * cell);
        columns.push([x, -y, top, bottom, ink(x, y), light]);
      }
    }
    const surface = new T.InstancedMesh(
      new T.BoxGeometry(1, 1, 1),
      new T.MeshLambertMaterial(),
      columns.length
    );
    const transform = new T.Matrix4(),
      color = new T.Color();
    columns.forEach(([x, y, top, bottom, tint, light], i) => {
      transform.makeScale(cell, cell, top - bottom).setPosition(x, y, (top + bottom) / 2);
      surface.setMatrixAt(i, transform);
      surface.setColorAt(i, color.set(tint).multiplyScalar(light));
    });
    surface.name = name;
    parent.add(surface);
    return surface;
  }

  function eyeInk(u, v, w, h, iris, pale) {
    const irisWidth = Math.min(w * 0.64, h * 0.95);
    const r = Math.hypot(u / irisWidth, v / (h * 0.94));
    if (u >= -irisWidth * 0.52 && u <= -irisWidth * 0.23 && v < -h * 0.23 && v >= -h * 0.57)
      return '#f7f3d2';
    if (Math.abs(u) / irisWidth + Math.abs(v) / (h * 1.24) < 0.67) return '#191524';
    if (r < 0.84) return iris;
    if (r < 1) return '#62504a';
    if (Math.abs(v) / h > 1 - (u / w) ** 2 - 0.16) return '#54404b';
    return pale;
  }

  function eye(parent, x, y, z, w, h, iris, pale, cell = 0.65) {
    const lens = relief(
      parent,
      'Cyclopean eye',
      w,
      h,
      0,
      (u, v) => {
        const opening = 1 - (u / w) ** 2;
        if (Math.abs(v) > opening * h) return null;
        return 1.2 + 2.8 * opening * (1 - (v / h) ** 2);
      },
      (u, v) => eyeInk(u, v, w, h, iris, pale),
      cell
    );
    lens.position.set(x, -y, z);
    return lens;
  }

  function coiled(stage, parent, paths) {
    const T = window.THREE;
    const actor = window.actorVoxels, scale = actor.presentationScale;
    const pitch = actor.step * scale;
    const eyeWidth = 12.8, eyeHeight = 7.5;
    const armInks = ['#98424a', '#b65046', '#c3604c'];
    const shellInks = ['#803a44', '#a74744', '#cb7656'];
    const shaderInk = hex => 'vec3(' + new T.Color(hex).toArray().join(',') + ')';
    const material = stage.splats.clone();
    material.uniforms.pixelsPerUnit = stage.splats.uniforms.pixelsPerUnit;
    material.uniforms.dreamTick = { value: 0 };
    material.uniforms.studentScale = { value: scale };
    material.uniforms.subdivisions = { value: 1 };
    const lanes = new T.InstancedBufferAttribute(Float32Array.from({ length: 64 }, (_, i) => i), 1);
    // At close range several surface samples can come from one rest voxel.
    // Sample the same painted iris at their own positions to preserve its contour.
    const texWidth = 256, texHeight = 160;
    const texels = new Uint8Array(texWidth * texHeight * 4);
    for (let y = 0; y < texHeight; y++) for (let x = 0; x < texWidth; x++) {
      const u = eyeWidth * (2 * (x + 0.5) / texWidth - 1);
      const v = eyeHeight * (2 * (y + 0.5) / texHeight - 1);
      const rgb = parseInt(eyeInk(u, v, eyeWidth, eyeHeight, '#dca255', '#e9e4be').slice(1), 16);
      const j = 4 * (y * texWidth + x);
      texels[j] = rgb >> 16;
      texels[j + 1] = rgb >> 8;
      texels[j + 2] = rgb;
      texels[j + 3] = 255;
    }
    const corneaInk = new T.DataTexture(texels, texWidth, texHeight);
    corneaInk.colorSpace = T.SRGBColorSpace;
    corneaInk.magFilter = corneaInk.minFilter = T.NearestFilter;
    corneaInk.needsUpdate = true;
    material.uniforms.corneaInk = { value: corneaInk };
    // Keep the actor shader's Gaussian footprint, depth buffer and stepped lighting.
    // The cabinet zoom compresses Z to protect the subtitles; it must not flatten the relief lighting.
    material.vertexShader = `uniform float dreamTick, studentScale, subdivisions;
      uniform sampler2D corneaInk;
      attribute float subcell;
      attribute vec3 anchor, bend;
      attribute vec4 phases;
      ` + material.vertexShader.replace('pigment=color;', 'pigment=sampleColor;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 sampleColor = color;
        vec3 sampleNormal = normal;
        float zoom = length(modelMatrix[0].xyz) / studentScale;
        if (zoom > 0.0001) {
          // Split the dominant lattice face in its tangent plane. The shared grid
          // keeps adjoining samples in phase at fractional camera magnifications.
          vec3 axis = abs(normal);
          bool faceZ = axis.z >= max(axis.x, axis.y);
          bool faceY = !faceZ && axis.y >= axis.x;
          vec2 grid = (faceZ ? position.xy : faceY ? position.xz : position.yz) / ${actor.step};
          vec2 lane = vec2(mod(subcell, subdivisions), floor(subcell / subdivisions));
          vec2 child = (ceil((grid - 0.5) * zoom) + lane) / zoom;
          if (any(greaterThanEqual(child, grid + 0.5))) {
            gl_Position = vec4(2., 2., 2., 1.);
            gl_PointSize = 1.;
            return;
          }
          vec2 d = (child - grid) * ${actor.step};
          if (faceZ) transformed += vec3(d, -dot(normal.xy,d) / normal.z);
          else if (faceY) transformed += vec3(d.x, -dot(normal.xz,d) / normal.y, d.y);
          else transformed += vec3(-dot(normal.yz,d) / normal.x, d);
          if (phases.z > 0.2) {
            vec3 along = vec3(bend.y, -bend.x, 0.) / max(length(bend.xy), 0.0001);
            vec3 offset = transformed - position;
            float onSpine = dot(offset, along);
            float band = cos(phases.w + onSpine * ${scale * .14});
            sampleColor = band > 0.65 ? ${shaderInk(armInks[2])} :
              (band < -0.4 ? ${shaderInk(armInks[0])} : ${shaderInk(armInks[1])});
            sampleNormal = normalize(normal + (offset - along * onSpine) / max(length(position - anchor), ${actor.step}));
          } else if (phases.z > 0.) {
            vec3 p = transformed * ${scale.toFixed(1)};
            vec2 ellipse = p.xy / vec2(24., 19.);
            float rib = cos(2.0 * atan(-ellipse.y, ellipse.x) - 7.5 * length(ellipse) + (p.z - 3.0) * .05);
            sampleColor = rib > .68 ? ${shaderInk(shellInks[2])} :
              (rib < -.42 ? ${shaderInk(shellInks[0])} : ${shaderInk(shellInks[1])});
          } else if (phases.x > 0.5) {
            vec2 uv = transformed.xy * vec2(${scale / eyeWidth}, ${-scale / eyeHeight});
            float opening = 1.0 - uv.x * uv.x;
            if (abs(uv.y) > opening) {
              gl_Position = vec4(2., 2., 2., 1.);
              gl_PointSize = 1.;
              return;
            }
            transformed.z = (1.2 + 2.8 * opening * (1.0 - uv.y * uv.y)) / ${scale.toFixed(1)};
            sampleColor = texture2D(corneaInk, 0.5 + 0.5 * uv).rgb;
          }
        }
        float wave = phases.x - dreamTick * 0.047;
        float pulse = 0.5 + 0.5 * cos(phases.y - dreamTick * 0.083);
        pulse *= pulse;
        transformed -= (transformed - anchor) * (phases.z * pulse);
        transformed.xy += bend.xy * sin(wave);
        transformed.z += 0.44 * length(bend.xy) * sin(wave + 1.1);
        sampleRadius /= max(zoom, 0.0001);
        n = normalize(vec3((mat3(modelMatrix) * sampleNormal).xy / max(length(modelMatrix[0].xyz), 0.0001), sampleNormal.z));`);

    const tint = new T.Color(), sample = new T.Vector3(), anchor = new T.Vector3(), bend = new T.Vector3();
    function skin(sculpt, name, paint) {
      const g = sculpt.finish(), positions = g.attributes.position, colors = g.attributes.color;
      const anchors = [], bends = [], phases = [];
      for (let i = 0; i < positions.count; i++) {
        sample.fromBufferAttribute(positions, i).multiplyScalar(scale);
        const pose = paint(sample, i, g);
        colors.setXYZ(i, tint.r, tint.g, tint.b);
        anchors.push(anchor.x / scale, anchor.y / scale, anchor.z / scale);
        bends.push(bend.x / scale, bend.y / scale, bend.z / scale);
        phases.push(...pose);
      }
      g.setAttribute('anchor', new T.Float32BufferAttribute(anchors, 3));
      g.setAttribute('bend', new T.Float32BufferAttribute(bends, 3));
      g.setAttribute('phases', new T.Float32BufferAttribute(phases, 4));
      g.attributes.radius.array.fill(actor.studentRadius);
      const patches = new T.InstancedBufferGeometry();
      for (const [key, attribute] of Object.entries(g.attributes)) patches.setAttribute(key, attribute);
      patches.setAttribute('subcell', lanes);
      patches.instanceCount = 1;
      const surface = new T.Points(patches, material);
      surface.name = name;
      surface.scale.setScalar(scale);
      surface.frustumCulled = false;
      surface.onBeforeRender = () => {
        const m = surface.matrixWorld.elements;
        const reference = parent.userData.studentScale || scale;
        const subdivisions = Math.min(8, Math.max(1, Math.ceil(Math.hypot(m[0],m[1],m[2]) / reference)));
        patches.instanceCount = subdivisions * subdivisions;
        material.uniforms.studentScale.value = reference;
        material.uniforms.subdivisions.value = subdivisions;
        material.uniformsNeedUpdate = true;
      };
      parent.add(surface);
      return surface;
    }

    let armIndex = 0;
    function limb(path, radius, phase) {
      const spine = paths ? paths[armIndex] : path;
      armIndex++;
      const curve = new T.CatmullRomCurve3(spine.map(([x, y, z]) => new T.Vector3(x, -y, z)));
      const length = curve.getLength();
      const sections = Math.ceil(length / (4 * pitch));
      const centers = curve.getSpacedPoints(sections), tangents = [];
      const normals = centers.map((_, i) => {
        const tangent = curve.getTangentAt(i / sections);
        return new T.Vector3(-tangent.y, tangent.x, 0).normalize();
      });
      const tubeRadius = u => 0.75 + (1.07 * radius - 0.75) * (1 - u) ** 0.78;
      const sculpt = actor.surface(true);
      for (let i = 0; i < sections; i++) {
        const lo = centers[i], hi = centers[i + 1];
        const tangent = new T.Vector3().subVectors(hi, lo);
        tangents.push(tangent);
        sculpt.setPart(i);
        sculpt.limb(lo.toArray().map(v => v / scale), hi.toArray().map(v => v / scale),
          tubeRadius(i / sections) / scale, tubeRadius((i + 1) / sections) / scale, '#ac4945');
      }

      // Each surface voxel follows its local section of the curved spine. Compute
      // the binding once so the moving creature only uploads a clock uniform per tick.
      const delta = new T.Vector3(), nearest = new T.Vector3();
      const reachSections = Math.ceil(radius / (length / sections)) + 1;
      skin(sculpt, 'Coiled eye arm', (p, i) => {
        const seed = sculpt.parts[i];
        let best = Infinity, index = seed, fraction = 0;
        for (let j = Math.max(0, seed - reachSections); j <= Math.min(sections - 1, seed + reachSections); j++) {
          const tangent = tangents[j];
          const t = Math.max(0, Math.min(1, delta.subVectors(p, centers[j]).dot(tangent) / tangent.lengthSq()));
          nearest.copy(centers[j]).addScaledVector(tangent, t);
          const d = nearest.distanceToSquared(p);
          if (d < best) { best = d; index = j; fraction = t; anchor.copy(nearest); }
        }
        const u = (index + fraction) / sections, distance = u * length;
        const side = bend.lerpVectors(normals[index], normals[index + 1], fraction).normalize();
        const local = delta.subVectors(p, anchor);
        const skinPhase = (0.31 * local.dot(side) + 0.17 * local.z) / tubeRadius(u);
        const bandPhase = distance * 0.14 + phase + skinPhase;
        const band = Math.cos(bandPhase);
        tint.set(band > 0.65 ? armInks[2] : band < -0.4 ? armInks[0] : armInks[1]);
        bend.multiplyScalar(Math.sin(u * Math.PI / 2) * radius * 0.82);
        return [phase + distance * 0.065, phase + distance * 0.1 + skinPhase, 0.25, bandPhase];
      });
    }

    // Crossed Orbits: wide rear loops frame the spiral carapace.
    limb(
      [
        [-8, -8, -11],
        [-25, -23, -14],
        [-45, -31, -12],
        [-64, -28, -6],
        [-76, -17, 0],
        [-76, -2, 5],
        [-63, 9, 9],
        [-49, 10, 11],
        [-43, 7, 12]
      ],
      4.3,
      0.7
    );
    limb(
      [
        [3, -12, -12],
        [25, -23, -13],
        [54, -28, -10],
        [76, -20, -6],
        [83, -5, 0],
        [77, 6, 4],
        [60, 14, 8],
        [43, 16, 9],
        [37, 13, 8]
      ],
      4.3,
      2.7
    );
    limb(
      [
        [-12, 0, -7],
        [-35, 8, -9],
        [-59, 5, -5],
        [-77, -6, 1],
        [-89, -22, 6],
        [-91, -35, 10],
        [-83, -41, 11],
        [-69, -39, 9],
        [-64, -34, 7]
      ],
      4.8,
      4.7
    );
    limb(
      [
        [12, 2, -9],
        [35, -4, -10],
        [54, -1, -6],
        [72, 10, -2],
        [90, 21, 5],
        [95, 31, 9],
        [86, 35, 11],
        [70, 34, 11],
        [63, 29, 10]
      ],
      5.2,
      1.7
    );
    limb(
      [
        [-8, 12, -8],
        [-29, 26, -10],
        [-53, 27, -8],
        [-76, 20, -3],
        [-84, 7, 1],
        [-76, -3, 5],
        [-59, -12, 8],
        [-45, -15, 7]
      ],
      4.4,
      5.1
    );
    limb(
      [
        [9, 9, -6],
        [30, 20, -5],
        [49, 19, -3],
        [68, 8, 1],
        [82, -10, 4],
        [88, -25, 7],
        [83, -35, 8],
        [71, -37, 7],
        [63, -34, 6]
      ],
      4.5,
      3.7
    );

    const shell = actor.surface();
    const spiral = (x, y, z) => 2 * Math.atan2(-y / 19, x / 24) - 7.5 * Math.hypot(x / 24, y / 19) + z * 0.05;
    shell.stamp([-26,-21,-11,26,21,20].map(v => v / scale), (a, b, c) => {
      const x = a * scale, y = b * scale, z = c * scale - 3;
      const ridge = Math.max(0, z) * 0.075 * (1 + Math.cos(spiral(x, y, z)));
      return (x / 24) ** 2 + (y / 19) ** 2 + ((z - ridge) / 12) ** 2 - 1.05;
    }, '#ac4945');
    skin(shell, 'Spiral carapace', p => {
      const phase = spiral(p.x, p.y, p.z - 3), rib = Math.cos(phase);
      tint.set(rib > 0.68 ? shellInks[2] : rib < -0.42 ? shellInks[0] : shellInks[1]);
      bend.set(0,0,0);
      anchor.set(0,0,3);
      return [0, phase, 0.065, 0];
    });
    // A foreground coil passes along the lower eyelid while its partner sweeps behind and out left.
    limb(
      [
        [-10, 9, 3],
        [-17, 12, 11],
        [-16, 12, 19],
        [-12, 11.1, 25],
        [-5, 14.3, 27],
        [3, 14.7, 28],
        [9.5, 13.4, 28],
        [16.5, 6.5, 27],
        [20, 5.2, 27],
        [33, -1, 23],
        [50, -12, 17],
        [59, -23, 11],
        [55, -30, 6],
        [44, -31, 4]
      ],
      3.5,
      0.1
    );
    limb(
      [
        [3, -12, -7],
        [-8, -17, -4],
        [-22, -14, 2],
        [-34, -2, 10],
        [-46, 12, 15],
        [-59, 24, 17],
        [-75, 29, 15],
        [-86, 26, 11],
        [-90, 17, 8],
        [-86, 11, 7]
      ],
      3.3,
      3.1
    );
    const lensSculpt = actor.surface();
    const w = eyeWidth, h = eyeHeight;
    lensSculpt.stamp([-w,-h,0,w,h,4.2].map(v => v / scale), (x, y, z) => {
      const u = x * scale, v = y * scale, depth = z * scale;
      const opening = 1 - (u / w) ** 2;
      const front = 1.2 + 2.8 * opening * (1 - (v / h) ** 2);
      return Math.max(Math.abs(v) - opening * h, depth - front, -depth);
    }, '#e9e4be');
    const lens = skin(lensSculpt, 'Cyclopean eye', (p, i, g) => {
      const opening = 1 - (p.x / w) ** 2;
      const front = 1.2 + 2.8 * opening * (1 - (p.y / h) ** 2);
      const frontSample = p.z >= front - pitch;
      if (frontSample) {
        // The painted cornea has a continuous front. Snapping its depth turns
        // adjacent amber and black splats into coplanar competitors when enlarged.
        const ink = eyeInk(p.x, -p.y, w, h, '#dca255', '#e9e4be');
        g.attributes.position.setZ(i, front / scale);
        const nx = 5.6 * p.x / (w * w) * (1 - (p.y / h) ** 2);
        const ny = 5.6 * p.y / (h * h) * opening;
        const len = Math.hypot(nx, ny, 1);
        g.attributes.normal.setXYZ(i, nx / len, ny / len, 1 / len);
        tint.set(ink);
      } else {
        tint.set('#67434a');
      }
      anchor.set(0,0,0);
      bend.set(0,0,0);
      return [frontSample ? 1 : 0,0,0,0];
    });
    lens.position.set(2, -1, 18.3);
    return (tick) => {
      material.uniforms.dreamTick.value = tick;
      const blink = Math.max(0, 1 - Math.abs((tick % 210) - 169) / 8);
      lens.scale.y = scale * (1 - 0.83 * blink);
    };
  }

  // v2.0.2 Azathoth silhouette: alternating 492/494 sprite cores joined to eight
  // writhing tentacles built from the same coarse 1/8-unit beveled voxel bricks.
  function classic(stage, parent) {
    const T = window.THREE;
    const actor = window.actorVoxels,
      scale = 23;
    const brick = 1 / 8;
    const palette = window.MadCartridge.palette;
    const crimson = palette[4],
      rust = palette[12];

    const material = stage.splats.clone();
    material.uniforms.pixelsPerUnit = stage.splats.uniforms.pixelsPerUnit;
    material.uniforms.dreamTick = { value: 0 };
    // Preserve directional brick relief even while the approach camera compresses Z.
    material.vertexShader =
      `uniform float dreamTick;
      attribute vec3 anchor, bend, phases;
      ` +
      material.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float wave = phases.x - dreamTick * 0.047;
        float pulse = 0.5 + 0.5 * cos(phases.y - dreamTick * 0.083);
        pulse *= pulse;
        transformed -= (position - anchor) * (phases.z * pulse);
        transformed.xy += bend.xy * sin(wave);
        transformed.z += 0.42 * length(bend.xy) * sin(wave + 1.1);
        n = normalize(vec3((mat3(modelMatrix) * normal).xy / max(length(modelMatrix[0].xyz), 0.0001), normal.z));`
      );

    function brickHash(x, y, z, seed) {
      let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) + Math.imul(seed, 1274126177);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }

    function bindStatic(geometry) {
      const count = geometry.attributes.position.count;
      const zeros = new Float32Array(count * 3);
      for (const name of ['anchor', 'bend', 'phases']) {
        geometry.setAttribute(name, new T.BufferAttribute(zeros, 3));
      }
      return geometry;
    }

    let armIndex = 0;
    function limb(path, radius, phase) {
      const seed = ++armIndex;
      const curve = new T.CatmullRomCurve3(path.map(([x, y, z]) => new T.Vector3(x / scale, -y / scale, z / scale)));
      const length = curve.getLength();
      const samples = Math.max(24, Math.ceil(length / (brick * 0.35)));
      const centers = curve.getSpacedPoints(samples);
      const rawNormals = centers.map((_, i) => {
        const tangent = curve.getTangentAt(i / samples);
        return new T.Vector3(-tangent.y, tangent.x, 0).normalize();
      });
      // Smooth the lateral bend axis across neighboring samples so tight hooked tips
      // sway together instead of splitting their end bricks apart.
      const windowRadius = 7;
      const normals = rawNormals.map((_, i) => {
        const sum = new T.Vector3();
        for (let j = Math.max(0, i - windowRadius); j <= Math.min(samples, i + windowRadius); j++) {
          sum.add(rawNormals[j]);
        }
        return sum.lengthSq() > 1e-4 ? sum.normalize() : rawNormals[i].clone();
      });
      const baseR = radius / scale;
      const tipR = Math.max(1.85, radius * 0.35) / scale;
      const bricks = new Map();
      const occupied = [];

      // Rasterize the sweeping tentacle onto the same 1/8-unit voxel grid as spriteSolid.
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const c = centers[i];
        const dist = u * length * scale;
        const swell = 1 + 0.13 * Math.sin(dist * 0.24 + phase) * Math.sin(u * Math.PI);
        const r = (tipR + (baseR - tipR) * (1 - u) ** 0.72) * swell;
        const span = Math.ceil(r / brick);
        const cx = Math.round(c.x / brick),
          cy = Math.round(c.y / brick),
          cz = Math.round(c.z / brick);
        for (let bx = cx - span; bx <= cx + span; bx++) {
          for (let by = cy - span; by <= cy + span; by++) {
            for (let bz = cz - span; bz <= cz + span; bz++) {
              const dx = bx * brick - c.x,
                dy = by * brick - c.y,
                dz = bz * brick - c.z;
              // Slightly flatten front-to-back like the extruded cartridge sprite.
              const d2 = dx * dx + dy * dy + (dz * 1.12) ** 2;
              if (d2 > r * r) continue;
              const id = `${bx},${by},${bz}`;
              const prev = bricks.get(id);
              if (!prev || d2 < prev.d2) {
                const entry = prev || { bx, by, bz, d2, i, u, dy, dz };
                entry.d2 = d2;
                entry.i = i;
                entry.u = u;
                entry.dy = dy;
                entry.dz = dz;
                if (!prev) {
                  bricks.set(id, entry);
                  occupied.push(entry);
                }
              }
            }
          }
        }
      }

      // Deterministic order with per-brick mottled rust patches matching sprites 492/494.
      occupied.sort((a, b) => a.by - b.by || a.bx - b.bx || a.bz - b.bz);
      const sculpt = actor.surface(true);
      const metas = [];
      for (let idx = 0; idx < occupied.length; idx++) {
        const b = occupied[idx];
        const patch = brickHash(b.bx >> 1, b.by >> 1, b.bz >> 1, seed);
        const grain = brickHash(b.bx, b.by, b.bz, seed + 17);
        const dist = b.u * length * scale;
        const underside = b.dy < -brick * 0.4 ? 0.14 : 0;
        const crease = Math.cos(dist * 0.22 + phase) < -0.5 ? 0.16 : 0;
        const isRust = patch * 0.6 + grain * 0.4 - underside - crease < 0.25;
        sculpt.setPart(idx);
        sculpt.box(b.bx * brick, b.by * brick, b.bz * brick, 0.069, 0.072, 0.072, isRust ? rust : crimson, 0.039);
        const center = centers[b.i];
        const side = normals[b.i];
        const amp = Math.sin((b.u * Math.PI) / 2) * (radius * 0.6 / scale);
        metas.push({
          ax: center.x,
          ay: center.y,
          az: center.z,
          bx: side.x * amp,
          by: side.y * amp,
          wave: phase + dist * 0.048,
          pulse: phase + dist * 0.09,
          squeeze: 0.12 * (1 - 0.65 * b.u)
        });
      }

      const geometry = sculpt.finish();
      const count = geometry.attributes.position.count;
      const anchors = new Float32Array(count * 3);
      const bends = new Float32Array(count * 3);
      const phases = new Float32Array(count * 3);
      // Move every voxel belonging to the same coarse brick rigidly as one block.
      for (let i = 0; i < count; i++) {
        const m = metas[sculpt.parts[i]];
        const k = i * 3;
        anchors[k] = m.ax;
        anchors[k + 1] = m.ay;
        anchors[k + 2] = m.az;
        bends[k] = m.bx;
        bends[k + 1] = m.by;
        bends[k + 2] = 0;
        phases[k] = m.wave;
        phases[k + 1] = m.pulse;
        phases[k + 2] = m.squeeze;
      }
      geometry.setAttribute('anchor', new T.BufferAttribute(anchors, 3));
      geometry.setAttribute('bend', new T.BufferAttribute(bends, 3));
      geometry.setAttribute('phases', new T.BufferAttribute(phases, 3));
      const surface = new T.Points(geometry, material);
      surface.name = 'Azathoth tendril';
      surface.scale.setScalar(scale);
      surface.frustumCulled = false;
      parent.add(surface);
      return surface;
    }

    // The eight wide sweeping coils from v2.0.2, widened into chunky brick volume.
    // Shift Z by -16 relative to v2.0.2 so the front eye stays near z=0 and remains
    // centered under the cabinet projection as the creature zooms in.
    const zShift = -16;
    const place = (points, radius, phase) =>
      limb(points.map(([x, y, z]) => [x, y, z + zShift]), radius, phase);

    place(
      [
        [-7, -9, 1],
        [-22, -26, -3],
        [-46, -32, -5],
        [-74, -26, -4],
        [-93, -36, -1],
        [-87, -45, 3],
        [-72, -40, 5]
      ],
      5.2,
      0.7
    );
    place(
      [
        [7, -11, 0],
        [22, -26, -4],
        [49, -23, -4],
        [71, -35, -5],
        [91, -34, -1],
        [99, -22, 2],
        [92, -19, 4]
      ],
      5.3,
      3.4
    );
    place(
      [
        [-14, -2, 2],
        [-32, -13, -2],
        [-52, -4, -2],
        [-80, 0, 0],
        [-96, -12, 2],
        [-109, -9, 4],
        [-112, 3, 5]
      ],
      5.6,
      1.2
    );
    place(
      [
        [14, -1, 1],
        [37, -10, -3],
        [61, 0, -2],
        [88, 2, 1],
        [101, -5, 3],
        [108, -1, 4],
        [105, 8, 5]
      ],
      5.8,
      4.7
    );
    place(
      [
        [-12, 6, 3],
        [-34, 24, 2],
        [-56, 23, 4],
        [-72, 14, 3],
        [-92, 19, 3],
        [-99, 30, 5],
        [-88, 32, 7]
      ],
      5.8,
      2.8
    );
    place(
      [
        [11, 7, 3],
        [30, 20, 4],
        [48, 17, 7],
        [65, 11, 4],
        [87, 21, 3],
        [93, 31, 5],
        [83, 34, 7]
      ],
      5.5,
      5.7
    );
    place(
      [
        [-6, 10, 2],
        [-17, 27, 3],
        [-37, 37, 1],
        [-52, 32, -1],
        [-60, 33, 0],
        [-59, 40, 2]
      ],
      4.8,
      0.1
    );
    place(
      [
        [6, 10, 2],
        [20, 29, 3],
        [39, 35, 2],
        [53, 27, 1],
        [66, 29, 2],
        [64, 38, 4]
      ],
      5.0,
      4.2
    );

    const heads = [492, 494].map((id) => {
      const geometry = bindStatic(window.createCartSculpt(id, 2, 2, 1, 'actor'));
      const model = new T.Points(geometry, material);
      model.name = 'Azathoth core ' + id;
      model.position.set(0, -23, 6 + zShift);
      model.scale.setScalar(scale);
      model.frustumCulled = false;
      parent.add(model);
      return model;
    });
    heads[1].visible = false;

    return (tick) => {
      material.uniforms.dreamTick.value = tick;
      const first = Math.floor(tick / 30) % 2 === 0;
      heads[0].visible = first;
      heads[1].visible = !first;
    };
  }

  window.azathothArt = { classic, coiled, relief, eye };
})();
