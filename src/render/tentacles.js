// A tapered spine carries a shell of the same colored, normal-bearing splats as the room sculptures.
(() => {
  const T = window.THREE;
  const tau = Math.PI * 2;

  function crossSection(tangent, side, face) {
    side.set(-tangent.y, tangent.x, 0);
    if (side.lengthSq() < 0.00001) side.set(1, 0, 0);
    side.normalize();
    face.crossVectors(tangent, side).normalize();
  }

  window.createVoxelTentacle = function createVoxelTentacle(parent, points, options, splats) {
    const {
      radius = 2.4,
      tipRadius = radius * 0.13,
      amplitude = radius * 0.8,
      phase = 0,
      finish = 'suckers',
      color = '#854351',
      belly = '#bc625f',
      highlight = '#eeb28a',
      name = 'Tentacle'
    } = options || {};
    const suckers = finish === 'suckers', ribbon = finish === 'ribbon';
    const thickness = ribbon ? 0.24 : 1;
    const curve = new T.CatmullRomCurve3(points.map(([x, y, z = 0]) => new T.Vector3(x, -y, z)));
    const length = curve.getLength();
    const cell = Math.max(0.48, radius * 0.28);
    const lengthSteps = Math.max(2, Math.ceil(length / cell));
    const rest = curve.getSpacedPoints(lengthSteps);
    const centers = rest.map((v) => v.clone());
    const side = new T.Vector3(),
      face = new T.Vector3(),
      tangent = new T.Vector3();
    const local = [],
      localNormals = [],
      colors = [],
      radii = [],
      rings = [];
    const skin = new T.Color(color),
      underside = new T.Color(belly),
      rim = new T.Color(highlight);
    const pigment = new T.Color();

    function sample(a, b, c, nx, ny, nz, ink, size) {
      local.push(a, b, c);
      localNormals.push(nx, ny, nz);
      colors.push(ink.r, ink.g, ink.b);
      radii.push(size);
    }

    let nextCup = radius * 1.2;
    for (let i = 0; i <= lengthSteps; i++) {
      const t = i / lengthSteps,
        distance = t * length;
      tangent.subVectors(rest[Math.min(i + 1, lengthSteps)], rest[Math.max(0, i - 1)]).normalize();
      crossSection(tangent, side, face);
      const r = tipRadius + (radius - tipRadius) * Math.pow(1 - t, 0.8);
      const crease = suckers ? Math.max(0, Math.cos((distance * tau) / (radius * 1.6))) ** 6 : 0;
      const width = r * (1 - 0.075 * crease);
      // A ribbon turns about its spine, exposing its narrow edge along each fold.
      const roll = ribbon ? 1.65 * Math.sin(t * tau + phase) : 0;
      const cos = Math.cos(roll), sin = Math.sin(roll);
      const around = Math.max(6, Math.ceil((tau * width) / cell));
      const oralAngle = 0.28 + 0.58 * Math.sin(t * 6 + phase);
      rings.push({ first: radii.length, side: side.clone(), face: face.clone() });
      const size = Math.min(cell, Math.max(0.3, 1.1 * r)) * 0.77;

      for (let j = 0; j < around; j++) {
        const angle = (tau * (j + (i % 2) * 0.35)) / around;
        const a = Math.sin(angle),
          b = Math.cos(angle);
        if (suckers) {
          const oral = Math.max(0, Math.cos(angle - oralAngle)) ** 5;
          const grain = ((i * 17 + j * 31 + ((i * j) % 7)) % 11) / 10;
          pigment
            .copy(skin)
            .lerp(underside, oral * 0.77)
            .multiplyScalar(0.84 + 0.26 * grain - 0.18 * crease);
        } else {
          pigment.copy(skin).lerp(underside, 0.5 * (1 - b));
          if (ribbon && a > 0.92) pigment.lerp(rim, 0.45);
        }
        // Inverse-scale the ellipse normal before rotating it into the ring.
        sample(
          width * (a * cos - b * thickness * sin),
          width * (a * sin + b * thickness * cos),
          0,
          a * thickness * cos - b * sin,
          a * thickness * sin + b * cos,
          0,
          pigment,
          size
        );
      }
      if (i === 0 || i === lengthSteps) {
        const end = i === 0 ? -1 : 1;
        for (let a = -width; a <= width; a += cell) {
          for (let b = -width; b <= width; b += cell)
            if (a * a + b * b < width * width)
              sample(a * cos - b * thickness * sin, a * sin + b * thickness * cos, 0, 0, 0, end, skin, size);
        }
      }

      // Raised lips and a recessed dark pit make individual suckers legible from the front.
      if (suckers && distance >= nextCup && r > cell * 1.45) {
        const a = Math.sin(oralAngle),
          b = Math.cos(oralAngle);
        const cup = Math.max(0.45, 0.43 * r),
          height = width + cup * 0.36;
        for (let j = 0; j < 8; j++) {
          const angle = (tau * j) / 8;
          const across = Math.cos(angle),
            along = Math.sin(angle);
          pigment.copy(underside).lerp(rim, 0.5 + 0.24 * along);
          sample(
            a * height + b * across * cup,
            b * height - a * across * cup,
            along * cup,
            a * 0.9 + b * across * 0.35,
            b * 0.9 - a * across * 0.35,
            along * 0.35,
            pigment,
            cup * 0.35
          );
        }
        pigment.copy(skin).multiplyScalar(0.42);
        sample(a * height, b * height, 0, a, b, 0, pigment, cup * 0.35);
        nextCup = distance + r * 2.05;
      }
    }

    const geometry = new T.BufferGeometry();
    const position = new T.BufferAttribute(new Float32Array(radii.length * 3), 3).setUsage(
      T.DynamicDrawUsage
    );
    const normal = new T.BufferAttribute(new Float32Array(radii.length * 3), 3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position', position);
    geometry.setAttribute('normal', normal);
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('radius', new T.Float32BufferAttribute(radii, 1));
    geometry.boundingSphere = new T.Sphere().setFromPoints(rest);
    geometry.boundingSphere.radius += radius * 2 + Math.abs(amplitude) * 2;
    const mesh = new T.Points(geometry, splats);
    mesh.name = name;
    parent.add(mesh);

    let previousTick;
    mesh.update = (tick) => {
      if (tick === previousTick) return;
      previousTick = tick;
      const clock = tick * (suckers ? 0.052 : 0.033);
      for (let i = 0; i <= lengthSteps; i++) {
        const t = i / lengthSteps;
        const wave = (t * length * tau) / Math.max(22, radius * 16) + phase - clock;
        // Keep the root planted; the travelling bend and counter-curl grow towards the tip.
        const reach = amplitude * Math.sin((t * Math.PI) / 2);
        centers[i]
          .copy(rest[i])
          .addScaledVector(
            rings[i].side,
            reach * (0.76 * Math.sin(wave) + 0.24 * Math.sin(1.63 * wave - 0.23 * clock))
          )
          .addScaledVector(rings[i].face, reach * 0.49 * Math.sin(0.84 * wave + 1.2));
      }
      for (let i = 0; i <= lengthSteps; i++) {
        tangent.subVectors(centers[Math.min(i + 1, lengthSteps)], centers[Math.max(0, i - 1)]).normalize();
        crossSection(tangent, side, face);
        const center = centers[i];
        const end = i === lengthSteps ? radii.length : rings[i + 1].first;
        for (let j = rings[i].first * 3; j < end * 3; j += 3) {
          const a = local[j],
            b = local[j + 1],
            c = local[j + 2];
          position.array[j] = center.x + side.x * a + face.x * b + tangent.x * c;
          position.array[j + 1] = center.y + side.y * a + face.y * b + tangent.y * c;
          position.array[j + 2] = center.z + side.z * a + face.z * b + tangent.z * c;
          const nx = localNormals[j],
            ny = localNormals[j + 1],
            nz = localNormals[j + 2];
          normal.array[j] = side.x * nx + face.x * ny + tangent.x * nz;
          normal.array[j + 1] = side.y * nx + face.y * ny + tangent.y * nz;
          normal.array[j + 2] = side.z * nx + face.z * ny + tangent.z * nz;
        }
      }
      position.needsUpdate = normal.needsUpdate = true;
    };
    mesh.update(0);
    return mesh;
  };
})();
