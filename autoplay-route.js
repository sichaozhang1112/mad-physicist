// Lesson objectives from the v1.10 map. Coordinates below are native eight-pixel tiles.
(() => {
  'use strict';

  const exits = { 1: [45, 8], 4: [54, 11], 5: [6, 24], 6: [86, 8] };
  // In the classroom the first key opens the route to Newton. His gravity relic
  // retrieves the next key through the fence; the last two keys open the paired exit locks.
  const lessonKeys = {
    1: [
      [12, 5],
      [19, 15],
      [43, 21],
      [27, 29]
    ],
    4: [
      [23, 13],
      [40, 16]
    ],
    5: [[18, 21]],
    6: [[79, 5]]
  };

  window.createAutoRoute = function createAutoRoute(walker) {
    const thermal = window.createThermalPilot(walker);
    const skirmish = window.createSkirmishPilot(walker);
    function step(frame) {
      const level = frame.level;
      if (level === 2 || level === 3) return skirmish.step(frame);
      if (!lessonKeys[level]) return { buttons: [] };
      if (level === 6) {
        const crossing = thermal.step(frame);
        if (crossing) return crossing;
      }
      const { entities, map } = frame;
      const mentor = entities.find((e) => e.kind === 'talker' && [0, 2, 3].includes(e.code));
      // The original marker remains on the map while gravity moves the actual
      // key, then the cartridge replaces it with deck when the student takes it.
      const nextKey = lessonKeys[level].find(([x, y]) => map.tiles[(map.y + y) * 240 + map.x + x] === 208);
      let target;
      if (mentor && (level !== 1 || !nextKey || nextKey[0] !== 12)) {
        target = mentor;
      } else if (nextKey) {
        const liveKeys = entities.filter((e) => e.kind === 'keyItem');
        const distance = (e) => Math.hypot(e.x - nextKey[0] * 8, e.y - nextKey[1] * 8);
        target = liveKeys.reduce((best, e) => (!best || distance(e) < distance(best) ? e : best), null);
      }
      if (level === 4 && nextKey && nextKey[0] === 23 && target?.kind === 'keyItem') {
        // The island has masonry on three sides. From the southeast bank the
        // key clears the open eastern edge before it meets the southern wall.
        const p = frame.player;
        const station = { x: 224, y: 148 };
        if (Math.hypot(p.x + 8 - station.x, p.y + 8 - station.y) > 2) return walker.toward(frame, station);
        const buttons = [];
        const gravity = frame.artifacts[0];
        buttons[6] = gravity.mode === 1 ? !gravity.active && frame.tick % 70 !== 0 : frame.tick % 2 === 0;
        return { buttons };
      }
      const [x, y] = exits[level];
      const goal = target
        ? { x: target.x + target.w / 2, y: target.y + target.h / 2, kind: target.kind, id: target.id }
        : { x: (x + 0.5) * 8, y: (y + 0.5) * 8 };
      const action = walker.toward(frame, goal);
      if (level === 5 && frame.artifacts[0].owned) {
        // Keep the charging elites away from the narrow passages. Reverse gravity
        // near the key long enough to take it, then push again on the way out.
        const p = frame.player,
          gravity = frame.artifacts[0];
        const pulling = target && Math.hypot(goal.x - p.x - 8, goal.y - p.y - 8) < 66;
        const mode = pulling ? 0 : 1;
        action.buttons[6] =
          gravity.mode === mode ? frame.tick % 2 === 0 : !gravity.active && frame.tick % 70 !== 0;
      }
      return action;
    }
    return { step };
  };
})();
