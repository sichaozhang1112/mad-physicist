window.createTendrilStudy = function createTendrilStudy(canvas) {
  // Take the two settled invitation poses directly from the cartridge.
  const game = window.createGameRuntime();
  const confirm = [false, false, false, false, true];
  game.frame(confirm);
  game.frame();
  const sealed = game.frame(confirm);
  game.frame([], undefined, true);
  game.frame();
  const frames = { sealed, open: game.frame(confirm) };
  const groups = { sealed: 'sealedArms', open: 'openArms', credits: 'plaqueArms' };
  let scene, placement, motion, buildArms, arms;
  // The backdrop, letter and cradle stay still, so movement in the preview
  // comes entirely from the chosen tendrils. The study owns their clock.
  const renderer = window.createVoxelRenderer(canvas, {
    makeStoryTendrils(stage, props) {
      buildArms = () => window.createPlacementStudy(stage, props, placement, motion);
      arms = buildArms();
      return { sealedArms: [], openArms: [], plaqueArms: [] };
    }
  });
  let origin = performance.now(), heldAt = 0, paused = false;
  let pending = 0, lastTick = -1;
  function clock() {
    return paused ? heldAt : (performance.now() - origin) * 0.06;
  }
  function draw() {
    if (!scene) return;
    const tick = Math.floor(clock());
    if (arms) for (const arm of arms[groups[scene]]) arm.update(tick);
    const frame = scene === 'credits' ? { tick: 0 } : frames[scene];
    renderer.drawPresentation(scene === 'credits' ? 'credits' : 'intro', frame);
    lastTick = tick;
  }
  function animate() {
    pending = 0;
    if (paused || document.hidden) return;
    if (Math.floor(clock()) !== lastTick) draw();
    pending = requestAnimationFrame(animate);
  }
  function schedule() {
    if (!pending && !paused && !document.hidden) pending = requestAnimationFrame(animate);
  }
  new ResizeObserver(draw).observe(canvas);
  document.addEventListener('visibilitychange', schedule);

  return {
    show(nextScene, nextPlacement, nextMotion) {
      const rebuild = nextPlacement !== placement || nextMotion !== motion;
      scene = nextScene;
      placement = nextPlacement;
      motion = nextMotion;
      if (buildArms && rebuild) {
        for (const arm of Object.values(arms).flat()) {
          arm.removeFromParent();
          arm.geometry.dispose();
        }
        arms = buildArms();
      }
      draw();
      schedule();
    },
    setPaused(value) {
      if (value === paused) return;
      if (value) heldAt = clock();
      else origin = performance.now() - heldAt / 0.06;
      paused = value;
      draw();
      schedule();
    },
    replay() {
      origin = performance.now();
      heldAt = 0;
      draw();
    }
  };
};
