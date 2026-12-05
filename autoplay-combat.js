// Trinity shares one health bar. Galileo closes to sword range and can also be burned.
(() => {
  function useRelic(relic, tick) {
    if (!relic.owned || relic.active) return false;
    // A long press switches the native relic to fire or haste. Release periodically
    // so autopilot can also take over a button the player was already holding.
    if (relic.mode !== 0) return tick % 90 !== 0;
    return relic.cooldown === 0 && tick % 2 === 0;
  }

  window.createAutoCombat = function createAutoCombat() {
    return {
      step(frame) {
        if (!frame.boss || frame.dialog || frame.player.dead) return null;
        const teacher = frame.entities.find((e) => e.kind === 'Galileo');
        if (!teacher) return null;
        const student = frame.player;
        const aim = { x: teacher.x + teacher.w / 2, y: teacher.y + teacher.h / 2 };
        const dx = aim.x - (student.x + student.w / 2);
        const dy = aim.y - (student.y + student.h / 2);
        const buttons = [];
        if (Math.abs(dx) > 3) buttons[dx < 0 ? 2 : 3] = true;
        if (Math.abs(dy) > 3) buttons[dy < 0 ? 0 : 1] = true;
        buttons[4] = Math.max(Math.abs(dx), Math.abs(dy)) <= 26 && !student.attacking && frame.tick % 2 === 0;
        buttons[5] = useRelic(frame.artifacts[2], frame.tick);
        buttons[7] = useRelic(frame.artifacts[1], frame.tick);
        return { buttons, aim };
      }
    };
  };
})();
