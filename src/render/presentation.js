// The front-end sets use the cartridge's 240 x 136 composition. Positive Z faces the player.
(() => {
  const T = window.THREE;
  const width = 240,
    height = 136;

  function lettering(cube, material, parent, value, x, y, z, options = {}) {
    const { color = '#e7e9d9', scale = 1, depth = 1, small = false } = options;
    const rows = window.ticFontRows,
      advance = small ? 4 : 6;
    const runs = [],
      ends = [0];
    let penX = 0,
      penY = 0;
    for (const ch of value) {
      if (ch === '\n') {
        penX = 0;
        penY += 8;
      } else {
        const ascii = ch.charCodeAt(0);
        const glyph = (small ? 95 : 0) + (ascii >= 32 && ascii <= 126 ? ascii - 32 : 31);
        for (let row = 0; row < 6; row++) {
          const bits = rows[glyph * 6 + row];
          for (let col = 0; col < advance; ) {
            if (!(bits & (128 >> col))) {
              col++;
              continue;
            }
            const first = col++;
            while (col < advance && bits & (128 >> col)) col++;
            runs.push([penX + first, penY + row, col - first]);
          }
        }
        penX += advance;
      }
      ends.push(runs.length);
    }
    const group = new T.Group();
    const ink = new T.InstancedMesh(cube, material(color), runs.length);
    const matrix = new T.Matrix4();
    runs.forEach(([col, row, span], i) => {
      matrix.makeScale(span * scale, scale, depth);
      matrix.setPosition((col + span / 2) * scale, -(row + 0.5) * scale, -depth / 2);
      ink.setMatrixAt(i, matrix);
    });
    ink.frustumCulled = false;
    ink.castShadow = ink.receiveShadow = true;
    group.position.set(x, -y, z);
    group.name = value;
    group.add(ink);
    group.setVisibleCharacters = (n) => {
      ink.count = ends[Math.max(0, Math.min(ends.length - 1, n))];
    };
    parent.add(group);
    return group;
  }

  function starfield(cube) {
    const stars = [];
    let seed = 2019;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (let i = 0; i < 840; i++) {
      const x = (random() - 0.5) * 900,
        y = (random() - 0.5) * 900;
      const z = -33 - 45 * random(),
        brightness = random();
      stars.push([
        x,
        y,
        z,
        brightness > 0.9 ? 1.1 : 0.7,
        brightness > 0.9 ? 1.1 : 0.7,
        brightness > 0.8 ? '#afbdba' : '#536578'
      ]);
      if (brightness > 0.965) {
        stars.push([x, y, z - 0.3, 3.1, 0.55, '#798d9a'], [x, y, z - 0.3, 0.55, 3.1, '#798d9a']);
      }
    }
    const mesh = new T.InstancedMesh(cube, new T.MeshBasicMaterial(), stars.length);
    mesh.name = 'Distant stars';
    const matrix = new T.Matrix4(),
      color = new T.Color();
    stars.forEach(([x, y, z, w, h, ink], i) => {
      matrix.makeScale(w, h, 0.5).setPosition(x, y, z);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.set(ink));
    });
    return mesh;
  }

  window.createVoxelPresentation = function createVoxelPresentation(splats, pixelLook, stationWall, makeStoryTendrils) {
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-120, 120, 68, -68, 1, 600);
    scene.background = new T.Color('#100c1c');
    camera.position.z = 240;
    const cube = new T.BoxGeometry(1, 1, 1),
      materials = new Map();
    function material(color) {
      if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({ color }));
      return materials.get(color);
    }
    const stage = {
      box(parent, x, y, z, w, h, d, color) {
        const mesh = new T.Mesh(cube, material(color));
        mesh.position.set(x + w / 2, -y - h / 2, z - d / 2);
        mesh.scale.set(w, h, d);
        mesh.castShadow = mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
      },
      text: (...args) => lettering(cube, material, ...args),
      stationWall,
      splats,
      tentacle: (parent, points, options) => window.createVoxelTentacle(parent, points, options, splats),
      sculpt(parent, id, w, h, keyColor, shape, x, y, z, scale, angle = 0) {
        const model = new T.Points(window.createCartSculpt(id, w, h, keyColor, shape), splats);
        model.position.set(x, -y, z);
        model.rotation.y = angle;
        model.scale.setScalar(scale);
        parent.add(model);
        return model;
      }
    };
    const set = new T.Group();
    // Cabinet projection keeps printed lines aligned while exposing the edges of raised type.
    set.matrixAutoUpdate = false;
    set.matrix.set(1, 0, -0.28, -width / 2, 0, 1, 0.22, height / 2, 0, 0, 1, 0, 0, 0, 0, 1);
    scene.add(set, new T.HemisphereLight(0xe0edfc, 0x5e6372, 1.16));
    const key = new T.DirectionalLight(0xfff0d6, 2.43);
    key.position.set(-80, 109, 195);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -160, right: 160, top: 128, bottom: -128, near: 10, far: 430 });
    key.shadow.bias = -0.0009;
    key.shadow.normalBias = 0.12;
    scene.add(key, key.target);
    const fill = new T.DirectionalLight(0xafdaec, 0.88);
    fill.position.set(110, 15, 75);
    scene.add(fill);
    const stars = starfield(cube);
    scene.add(stars);
    let title, story;
    // The prompt lives on the front glass, independent of the opening envelope's hinge.
    const glass = new T.Group();
    glass.matrixAutoUpdate = false;
    glass.matrix.copy(set.matrix);
    glass.matrix.elements[14] = 54;
    scene.add(glass);
    const promptLabel = 'Press any key to continue';
    const promptWidth = 6 * promptLabel.length;
    const prompt = stage.text(glass, promptLabel, 0, 0, 0, { color: '#baccc4', depth: 0.75 });
    prompt.children[0].castShadow = false;
    prompt.visible = false;
    function draw(renderer, canvas, screen, frame, promptRect) {
      if (screen === 'title' && !title) {
        title = window.createVoxelTitleScene(stage);
        set.add(title.group);
      }
      if (screen !== 'title' && !story) {
        story = window.createVoxelStoryScene(stage, makeStoryTendrils);
        set.add(story.group);
      }
      if (title) title.group.visible = screen === 'title';
      if (story) story.group.visible = screen !== 'title';
      const current = screen === 'title' ? title : story;
      const w = Math.max(1, canvas.clientWidth),
        h = Math.max(1, canvas.clientHeight);
      const fit = Math.min(w / width, h / height);
      const rect = promptRect?.width ? canvas.getBoundingClientRect() : null;
      const promptTop = rect ? height / 2 + (promptRect.top - rect.top - h / 2) / fit : Infinity;
      current.update(frame, screen, w < h, h / fit, promptTop, w / fit);
      scene.name = 'voxel-' + screen;
      // Use the deck's art grid, keeping each letter stroke readable on smaller screens.
      const minDensity = screen === 'title' ? 1 : 2;
      const pixel = Math.min(window.gamePixelGrid(w, h).step, Math.max(1, Math.floor(fit / minDensity)));
      const pw = Math.max(1, Math.round(w / pixel)),
        ph = Math.max(1, Math.round(h / pixel));
      if (canvas.width !== pw || canvas.height !== ph) renderer.setSize(pw, ph, false);
      camera.right = w / fit / 2;
      camera.left = -camera.right;
      camera.top = h / fit / 2;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      splats.uniforms.pixelsPerUnit.value = ph / (2 * camera.top);
      stars.position.set(3 * Math.sin(frame.tick / 470), 1.3 * Math.sin(frame.tick / 680), 0);
      prompt.visible = !!rect;
      if (prompt.visible) {
        const em = Math.min((promptRect.width * 0.9) / promptWidth, (promptRect.height * 0.52) / 5) / fit;
        prompt.scale.setScalar(em);
        prompt.position.set(
          (promptRect.left + promptRect.width / 2 - rect.left - w / 2) / fit +
            width / 2 -
            (promptWidth * em) / 2,
          -promptTop - promptRect.height / (2 * fit) + 2.5 * em,
          0
        );
      }
      if (pixelLook) pixelLook.begin(pw, ph);
      else renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      pixelLook?.present();
      return screen === 'title' ? title.menuBounds : null;
    }
    return { draw };
  };
})();
