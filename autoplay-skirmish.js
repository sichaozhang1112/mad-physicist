// Native player origins in the two gravity lessons. The northern approach to the
// second key and the southern return lane in the third room avoid charging elites.
(() => {
  const rooms = {
    2: {
      spawn: [8, 64],
      approach: [
        [104, 64],
        [104, 80],
        [160, 80],
        [184, 38],
        [226, 38],
        [226, 72]
      ],
      escape: [
        [191, 43],
        [191, 73],
        [193, 104],
        [224, 104],
        [266, 104],
        [286, 104]
      ],
      exit: [37, 14]
    },
    3: {
      spawn: [288, 8],
      approach: [
        [246, 17],
        [142, 19],
        [36, 26],
        [29, 40],
        [27, 68]
      ],
      escape: [
        [35, 39],
        [64, 45],
        [73, 67],
        [125, 70],
        [175, 70],
        [230, 62],
        [282, 62]
      ],
      exit: [36, 8]
    }
  };

  window.createSkirmishPilot = function createSkirmishPilot(walker) {
    let room, path, index, previous, stalled;
    return {
      step(frame) {
        const course = rooms[frame.level];
        if (!course) return null;
        const student = frame.player;
        const key = frame.entities.find((e) => e.kind === 'keyItem');
        const nextPath = key ? course.approach : course.escape;
        const atSpawn = student.x === course.spawn[0] && student.y === course.spawn[1];
        if (
          room !== course ||
          path !== nextPath ||
          (atSpawn && previous && Math.hypot(student.x - previous.x, student.y - previous.y) > 12)
        ) {
          room = course;
          path = nextPath;
          // Also resume from a player's mid-lesson position, including after the key was spent.
          index = 0;
          for (let i = 1; i < path.length; i++) {
            const distance = (point) => Math.hypot(point[0] - student.x, point[1] - student.y);
            if (distance(path[i]) < distance(path[index])) index = i;
          }
          previous = null;
          stalled = 0;
        }
        const waypoint = path[index];
        let point;
        if (waypoint) point = { x: waypoint[0] + 8, y: waypoint[1] + 8 };
        else if (key) point = { x: key.x + 4, y: key.y + 4, id: key.id };
        else point = { x: course.exit[0] * 8 + 4, y: course.exit[1] * 8 + 4 };
        const x = student.x + 8,
          y = student.y + 8;
        const dx = point.x - x,
          dy = point.y - y;
        if (waypoint && Math.abs(dx) < 3 && Math.abs(dy) < 3) index++;
        stalled =
          previous && Math.hypot(student.x - previous.x, student.y - previous.y) < 0.1 ? stalled + 1 : 0;
        previous = student;
        const buttons =
          stalled > 30 || !waypoint
            ? walker.toward(frame, point).buttons
            : [dy < -1, dy > 1, dx < -1, dx > 1];

        const rock = frame.entities.find(
          (e) => e.kind === 'weakRock' && Math.abs(e.x + 4 - x) < 21 && Math.abs(e.y + 4 - y) < 19
        );
        const aim = rock ? { x: rock.x + 4, y: rock.y + 4 } : undefined;
        buttons[4] = !!rock && !student.attacking && frame.tick % 2 === 0;

        // Pull the key around its enclosure. Use repulsion while crossing the elite patrol.
        const pull = !!key && index >= 4;
        if (pull || !key || frame.level === 3) {
          const gravity = frame.artifacts[0];
          const wanted = pull ? 0 : 1;
          buttons[6] =
            !gravity.active &&
            (gravity.mode !== wanted
              ? frame.tick % 96 !== 0
              : gravity.cooldown === 0 && frame.tick % 2 === 0);
        }
        return { buttons, aim };
      }
    };
  };
})();
