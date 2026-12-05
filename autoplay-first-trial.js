// The first trial opens with a bridge exactly as wide as the student. Line up on
// the bank before turning north, then leave the bridge along the upper deck.
(() => {
  window.createFirstTrialPilot = function createFirstTrialPilot() {
    let stage = 0,
      lastKey = null;
    const points = [
      [106, 82],
      [106, 127],
      [184, 127],
      [184, 80],
      [224, 80],
      [224, 168]
    ];
    function step(frame) {
      if (frame.level !== 8) return null;
      const p = frame.player;
      const key = frame.entities.find((e) => e.kind === 'keyItem');
      if (key?.id !== lastKey) {
        lastKey = key?.id;
        if (p.y > 155 || (p.x >= 215 && p.y > 100)) stage = points.length;
        else if (p.x >= 199 && p.y < 96) stage = 4;
        else if (p.x >= 180 && p.y < 120) stage = 3;
        else if (p.y >= 117) stage = 2;
        else if (p.x >= 104 && p.y >= 88) stage = 1;
        else stage = 0;
      }
      if (stage >= points.length) return null;
      const [x, y] = points[stage];
      const dx = x - Math.floor(p.x),
        dy = y - Math.floor(p.y);
      const buttons = [];
      if (!dx && !dy) {
        stage++;
      } else {
        // Changing both axes while rounding a corner would touch lava with a boot.
        if (stage === 3 && dx) buttons[dx > 0 ? 3 : 2] = true;
        else if (stage === 2 && dy) buttons[dy > 0 ? 1 : 0] = true;
        else {
          if (dx) buttons[dx > 0 ? 3 : 2] = true;
          if (dy) buttons[dy > 0 ? 1 : 0] = true;
        }
      }
      const gravity = frame.artifacts[0];
      if (gravity.owned) {
        buttons[6] = gravity.mode === 1 ? frame.tick % 2 === 0 : !gravity.active && frame.tick % 70 !== 0;
      }
      return { buttons };
    }
    return { step };
  };
})();
