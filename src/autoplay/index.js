(() => {
  function middle(e) {
    return { x: e.x + e.w / 2, y: e.y + e.h / 2, kind: e.kind, id: e.id };
  }

  window.createAutoPlayer = function createAutoPlayer() {
    const walker = window.createAutoWalker(),
      lessons = window.createAutoRoute(walker),
      combat = window.createAutoCombat();
    const firstTrial = window.createFirstTrialPilot();
    const passages = window.createPassagePilot(walker);
    const thermalTrial = window.createTrialThermalPilot();
    let lastRoom = -1,
      exit,
      keyId,
      armWidth = 0,
      crossing = false;
    // In Trial II the left end of the fire arm guards a row of breakable rock.
    function fireCrossing(f) {
      if (f.level !== 11) return null;
      const p = f.player,
        cx = p.x + 8,
        cy = p.y + 8;
      if (p.x > 64 || p.y > 153) return null;
      const relic = f.artifacts[2],
        gravity = f.artifacts[0];
      const arm = f.entities.find((e) => e.kind === 'fireTentacle');
      const ice = f.entities.find((e) => e.kind === 'iceTentacle');
      const buttons = [];
      const aim = { x: cx, y: cy - 32 };
      const previous = armWidth;
      armWidth = arm.w;
      function repel() {
        buttons[6] = !gravity.active && (gravity.mode === 0 ? f.tick % 64 !== 0 : f.tick % 2 === 0);
      }
      if (p.y < 88) {
        crossing = false;
        if (p.x < 48 && ice && ice.y < 83) {
          // Melt the upright ice arm before walking into its swinging tiles.
          if (cy > 80) buttons[0] = true;
          else if (cx < 40) buttons[3] = true;
          else {
            buttons[5] = !relic.active && (relic.mode === 1 ? f.tick % 64 !== 0 : f.tick % 2 === 0);
            aim.x = cx + 32;
            aim.y = cy;
          }
          repel();
          return { buttons, aim };
        }
        return null;
      }
      if (p.y < 104 || arm.ice || crossing) {
        crossing = true;
        if (p.x > 9) buttons[2] = true;
        if (p.x + 16 < arm.x || p.y < 104) buttons[0] = true;
        if (
          p.y < 106 &&
          f.entities.some((e) => e.kind === 'weakRock' && e.y === 88 && e.x <= p.x + 15 && e.x + 7 >= p.x)
        )
          buttons[4] = !p.attacking && f.tick % 2 === 0;
        buttons[7] =
          !f.artifacts[1].active && (f.artifacts[1].mode === 1 ? f.tick % 64 !== 0 : f.tick % 2 === 0);
        repel();
        if (!arm.ice && p.y >= 104) crossing = false;
        return { buttons, aim };
      }
      const park = { x: 45, y: 118 };
      if (Math.abs(cx - park.x) > 2 || Math.abs(cy - park.y) > 2) return walker.toward(f, park);
      repel();
      buttons[5] =
        !relic.active &&
        (relic.mode === 0 ? f.tick % 64 !== 0 : relic.cooldown === 0 && arm.w === 32 && arm.w < previous);
      return { buttons, aim };
    }
    function step(f) {
      if (f.scene === 'menu') return { buttons: [true, false, false, false, f.tick % 2 === 0] };
      if (f.dialog) {
        if (f.dead) lastRoom = -1;
        if (f.dialog.id === 7 || f.dialog.id === 8) return { buttons: [] };
        return { buttons: [false, false, false, false, f.tick % 12 === 0] };
      }
      if (f.scene !== 'play' || !f.level || f.dead) return { buttons: [] };
      if (f.boss) return combat.step(f);
      if (f.level <= 6) return lessons.step(f);
      if (f.level === 7) {
        lastRoom = 7;
        const gate =
          f.entities.find((e) => e.kind === 'portal' && !e.closed) ||
          f.entities.find((e) => e.kind === 'talker' && e.code === 7);
        return gate ? walker.toward(f, middle(gate)) : { buttons: [] };
      }
      if (lastRoom !== f.level) {
        lastRoom = f.level;
        keyId = null;
        crossing = false;
        armWidth = 0;
        exit = null;
        const m = f.map;
        for (let y = 0; y <= m.height && !exit; y++)
          for (let x = 0; x <= m.width; x++) {
            if (m.tiles[(m.y + y) * 240 + m.x + x] === 231) {
              exit = { x: x * 8 + 4, y: y * 8 + 4 };
              break;
            }
          }
      }
      if (f.level === 8) {
        const bridge = firstTrial.step(f);
        if (bridge) return bridge;
      }
      if (f.level === 12 || f.level === 15) return passages.step(f);
      const passage = f.level === 14 ? thermalTrial.step(f) : fireCrossing(f);
      if (passage) return passage;
      const keys = f.entities.filter((e) => e.kind === 'keyItem');
      let key = keys.find((e) => e.id === keyId);
      if (!key && keys.length) {
        key = keys.reduce((a, b) =>
          Math.hypot(a.x - f.player.x, a.y - f.player.y) < Math.hypot(b.x - f.player.x, b.y - f.player.y)
            ? a
            : b
        );
        keyId = key.id;
      }
      const goal = key ? middle(key) : exit;
      return goal ? walker.toward(f, goal) : { buttons: [] };
    }
    return { step };
  };
})();
