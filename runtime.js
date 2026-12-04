// The cartridge owns simulation and progression. This adapter supplies the TIC-80
// calls it uses and presents its world state to the 3D renderer in cartridge pixels.
(() => {
  const rooms = [
    [0, 0],
    [48, 34],
    [39, 18],
    [39, 18],
    [52, 26],
    [34, 28],
    [88, 17],
    [30, 64],
    [38, 41],
    [62, 25],
    [62, 16],
    [26, 31],
    [68, 34],
    [52, 28],
    [23, 41],
    [34, 35],
    [32, 35]
  ];

  const sceneBridge = `
    -- Mark the objects created by the cartridge without changing their update methods.
    local nextID = 1
    local function tagDraw(obj)
      local draw = obj.draw
      -- A derived constructor can replace its parent's already wrapped draw method.
      if draw == obj.voxelDraw then return end
      function obj:draw(...)
        local previous = viewOwner(self.voxelID)
        draw(self, ...)
        viewOwner(previous)
      end
      obj.voxelDraw = obj.draw
    end
    local function tag(name)
      local original = _G[name]
      _G[name] = function(...)
        local obj = original(...)
        obj.voxelKind = name
        if not obj.voxelID then
          nextID = nextID + 1
          obj.voxelID = nextID
        end
        tagDraw(obj)
        return obj
      end
    end
    pl.voxelKind = "player"
    pl.voxelID = 1
    tagDraw(pl)
    for _,name in ipairs({"slime","ranger","staticRanger","bombMan","bomb","chargeElite",
      "laserElite","Newton","Galileo","Kelvin","KelvinIceBall","fence","weakRock",
      "fireTentacle","iceTentacle","apple","keyItem","portal","talker","tinyBullet",
      "KelvinBullet","torchFire"}) do tag(name) end

    local drawStatus = uiStatusBar.draw
    function uiStatusBar:draw()
      viewLayer("hud")
      drawStatus(self)
    end

    local aimX, aimY, aimRoom, swingFacing, swingRoom
    local function clickFacing(p)
      if not aimX or aimRoom ~= curLevel or p.dead or p.tiStun > 0 or #uiManager > 1 then return end
      local dx = aimX - (p.x + p.w / 2)
      local dy = aimY - (p.y + p.h / 2)
      if dx == 0 and dy == 0 then return p.fwd end
      if math.abs(dx) >= math.abs(dy) then return {dx < 0 and -1 or 1, 0} end
      return {0, dy < 0 and -1 or 1}
    end

    local startAttack, control = pl.startAttack, pl.control
    function pl:startAttack()
      if self.state == 0 and aimX then
        swingFacing = clickFacing(self)
        if not swingFacing then return end
        swingRoom = curLevel
        self.fwd = swingFacing
      end
      startAttack(self)
    end
    function pl:control()
      if self.state == 0 or swingRoom ~= curLevel then swingFacing = nil end
      control(self)
      -- Movement sets facing each tick. Keep the clicked arc until native meleeCalc
      -- resolves it, without changing the cartridge's steps, damage or swing timer.
      if self.state == 1 and swingFacing and swingRoom == curLevel then
        self.fwd = swingFacing
      elseif self.state == 0 and aimX then
        self.fwd = clickFacing(self) or self.fwd
      end
    end

    local function reportEntity(obj)
      local f = obj.fwd
      viewEntity(obj.voxelKind, obj.voxelID, obj.x, obj.y, obj.w, obj.h,
        f and f[1] or 0, f and f[2] or 0, obj.hp, obj.maxHp,
        obj.code, obj.closed, obj.state, obj.elem, obj.tiStun, obj.tiFire, obj.tiIce,
        obj.ti1 or obj.tiA, obj.sleep)
    end

    function nextCartridgeCheckpoint()
      local dialog = uiManager[#uiManager]
      if gs ~= 2 or curLevel == 0 or Trinity.active or dialog.id == 8 then return false end
      if pl.dead then
        inbossBattle = false
        gameOver()
      end
      local destination
      if curLevel == 7 then
        -- The hub loader visits its three portals in native branch order (8, 11, 14).
        for _, obj in ipairs(eMng) do
          if obj.voxelKind == "portal" and not obj.closed then destination = obj break end
          if obj.voxelKind == "talker" and obj.code == 7 then destination = obj end
        end
        if not destination then return false end
      end

      -- Leave old dialogue without firing its password, respawn or ending callback.
      for i = #uiManager, 2, -1 do uiManager[i] = nil end
      for i = #aEMng, 1, -1 do aEMng[i] = nil end
      cameraOffset[1], cameraOffset[2] = 0, 0
      pl.tiStun, pl.state, pl.ti1 = 0, 0, 0
      pl.willAtk, pl.willKnockWithDmg, pl.onFireTile, pl.onButter = false, false, false, false
      pl.lastMove = {0, 0}
      pl.lastBtn5, pl.lastBtn6, pl.lastBtn7 = 0, 0, 0

      if destination then
        if destination.voxelKind == "portal" then
          destination:onTaken()
        else
          pl.x, pl.y = destination.x, destination.y
        end
      else
        -- Bypassed teachers give exactly the relic their completed conversation would give.
        for _, obj in ipairs(eMng) do
          if obj.voxelKind == "talker" and (obj.code == 0 or obj.code == 2 or obj.code == 3) then
            obj:afterTalked()
          end
        end
        if curLevel > 7 and NEXTLEVEL[curLevel] == 7 then
          -- A password can start inside a trial. The hub checks its entrance flag.
          pl.cleared[curLevel - 2] = true
        end
        pl:enter({231})
      end
      return true
    end

    function stepCartridge(x, y)
      local overlay = uiManager[#uiManager]
      local screen = gs == 0 and "title" or gs == 1 and "credits" or overlay.id and "dialog"
      viewLayer(gs == 2 and "world" or "menu", screen)
      aimX, aimY, aimRoom = x, y, curLevel
      TIC()
      aimX, aimY = nil, nil
      viewState(t, gs, cs, curLevel, camera.x, camera.y, iMM.offx, iMM.offy,
        pl.key1, pl.dead, Trinity.active, Trinity.hp, Trinity.maxHp)
      reportEntity(pl)
      for _,group in ipairs({mMng,eMng}) do
        for _,obj in ipairs(group) do
          if obj ~= pl and obj.voxelKind then reportEntity(obj) end
        end
      end
      for i=1,3 do
        local a = aMng[i]
        viewArtifact(a ~= nil, a and a.mode, a and a.inWorking, a and a.tiCD, a and a.cdTime)
      end
      local d = uiManager[#uiManager]
      if d and d.txtsList then
        local id = d.id
        if id == nil then
          for k,texts in pairs(TEXTS) do if d.txtsList == texts then id = k break end end
        end
        viewDialog(id, d.cur, #d.txtsList, d.txtsList[d.cur], d.ti, d.maxT, d.id ~= nil,
          d.code and table.concat(d.code) or nil, d.cP)
      end
    end
  `;

  window.createGameRuntime = function createGameRuntime({ startInClassroom = false } = {}) {
    const { lua, lauxlib, lualib, to_luastring } = window.fengari;
    const cart = window.MadCartridge;
    const L = lauxlib.luaL_newstate();
    lualib.luaL_openlibs(L);
    const tiles = cart.map.slice();
    let version = 0;
    let buttons = [];
    let previous = [];
    let frame;
    let layer;
    let owner = null;
    let tick = 0;

    function register(name, callback) {
      lua.lua_pushcfunction(L, callback);
      lua.lua_setglobal(L, to_luastring(name));
    }

    function scalar(i) {
      switch (lua.lua_type(L, i)) {
        case lua.LUA_TNUMBER:
          return lua.lua_tonumber(L, i);
        case lua.LUA_TBOOLEAN:
          return lua.lua_toboolean(L, i);
        case lua.LUA_TSTRING:
          return lua.lua_tojsstring(L, i);
        default:
          return null;
      }
    }

    function argumentsOfCall() {
      const args = [];
      const count = lua.lua_gettop(L);
      for (let i = 1; i <= count; i++) args.push(scalar(i));
      return args;
    }

    function integer(value) {
      lua.lua_pushinteger(L, value);
      return 1;
    }

    function boolean(value) {
      lua.lua_pushboolean(L, value);
      return 1;
    }

    register('btn', () => boolean(!!buttons[lua.lua_tointeger(L, 1)]));
    register('btnp', () => {
      const i = lua.lua_tointeger(L, 1);
      return boolean(!!buttons[i] && !previous[i]);
    });
    register('time', () => integer(Math.floor((tick * 1000) / 60)));
    register('mget', () => {
      const x = lua.lua_tonumber(L, 1) | 0;
      const y = lua.lua_tonumber(L, 2) | 0;
      return integer(x >= 0 && x < 240 && y >= 0 && y < 136 ? tiles[y * 240 + x] : 0);
    });
    register('mset', () => {
      const x = lua.lua_tonumber(L, 1) | 0;
      const y = lua.lua_tonumber(L, 2) | 0;
      if (x >= 0 && x < 240 && y >= 0 && y < 136) {
        const value = lua.lua_tointeger(L, 3) & 255;
        const index = y * 240 + x;
        if (tiles[index] !== value) {
          tiles[index] = value;
          version++;
        }
      }
      return 0;
    });
    register('sync', () => {
      tiles.set(cart.map);
      version++;
      return 0;
    });
    register('trace', () => {
      console.debug('Cartridge', ...argumentsOfCall());
      return 0;
    });

    for (const op of ['spr', 'rect', 'rectb', 'circ', 'circb', 'line', 'pix', 'cls', 'print', 'map']) {
      register(op, () => {
        // A fullscreen dialogue can start during an update, before its first draw.
        if (op === 'cls' && layer === 'hud') frame.nativeScreen = 'dialog';
        frame.draws.push({ op, args: argumentsOfCall(), layer, owner });
        return 0;
      });
    }
    for (const op of ['sfx', 'music']) {
      register(op, () => {
        frame.sounds.push({ op, args: argumentsOfCall() });
        return 0;
      });
    }
    register('viewLayer', () => {
      layer = scalar(1);
      const screen = scalar(2);
      if (screen) frame.nativeScreen = screen;
      return 0;
    });
    register('viewOwner', () => {
      const previousOwner = owner;
      owner = scalar(1);
      if (previousOwner === null) lua.lua_pushnil(L);
      else lua.lua_pushinteger(L, previousOwner);
      return 1;
    });
    register('viewState', () => {
      const [t, gs, cs, level, cx, cy, x, y, keys, dead, bossActive, hp, maxHp] = argumentsOfCall();
      frame.tick = t;
      frame.scene = ['menu', 'credits', 'play'][gs];
      frame.menuSelection = cs === 2 ? 'start' : 'credits';
      frame.level = level;
      frame.camera = { x: cx, y: cy };
      const [width, height] = rooms[level];
      frame.map = { x, y, width, height, tiles, version };
      frame.keys = keys;
      frame.dead = !!dead;
      frame.boss = bossActive ? { hp, maxHp } : null;
      return 0;
    });
    register('viewEntity', () => {
      const [
        kind,
        id,
        x,
        y,
        w,
        h,
        dx,
        dy,
        hp,
        maxHp,
        code,
        closed,
        state,
        elem,
        stun,
        fire,
        ice,
        timer,
        sleep
      ] = argumentsOfCall();
      const entity = {
        kind,
        id,
        x,
        y,
        w,
        h,
        dx,
        dy,
        hp,
        maxHp,
        code,
        closed: !!closed,
        state,
        elem,
        stun,
        fire,
        ice,
        timer,
        sleep: !!sleep
      };
      if (kind === 'player') {
        entity.keys = frame.keys;
        entity.dead = frame.dead;
        entity.attacking = state === 1;
        frame.player = entity;
      }
      frame.entities.push(entity);
      return 0;
    });
    register('viewArtifact', () => {
      const [owned, mode, active, cooldown, maxCooldown] = argumentsOfCall();
      frame.artifacts.push({
        owned,
        mode: mode || 0,
        active: !!active,
        cooldown: cooldown || 0,
        maxCooldown: maxCooldown || 0
      });
      return 0;
    });
    register('viewDialog', () => {
      const [id, page, pages, , elapsed, duration, fullscreen, code, cursor] = argumentsOfCall();
      const lines = [];
      for (let i = 1; i <= lua.lua_rawlen(L, 4); i++) {
        lua.lua_rawgeti(L, 4, i);
        lines.push(scalar(-1));
        lua.lua_pop(L, 1);
      }
      const visible = [];
      let chars = Math.max(0, elapsed - (fullscreen ? 15 : 0));
      for (const line of lines) {
        visible.push(line.slice(0, chars));
        chars = Math.max(0, chars - line.length);
      }
      frame.dialog = { id, page, pages, lines, visible, elapsed, duration, fullscreen };
      if (code !== null) Object.assign(frame.dialog, { code, cursor });
      return 0;
    });

    function check(status) {
      if (status !== lua.LUA_OK) {
        const message = lua.lua_tojsstring(L, -1);
        lua.lua_pop(L, 1);
        throw new Error('MadPhysicist cartridge: ' + message);
      }
    }
    function run(source, name) {
      const bytes = to_luastring(source);
      check(lauxlib.luaL_loadbuffer(L, bytes, bytes.length, to_luastring(name)));
      check(lua.lua_pcall(L, 0, 0, 0));
    }

    run(cart.lua, '@MadPhysicist.lua');
    run(sceneBridge, '@voxel-view.lua');
    if (startInClassroom) run('gs = 2; loadLevel(1)', '@classroom-start.lua');
    lua.lua_getglobal(L, to_luastring('stepCartridge'));
    const step = lauxlib.luaL_ref(L, lua.LUA_REGISTRYINDEX);
    function advance(input = [], aim) {
      previous = buttons;
      buttons = Array.from(input);
      tick++;
      frame = { draws: [], entities: [], sounds: [], artifacts: [], dialog: null, nativeScreen: null };
      lua.lua_rawgeti(L, lua.LUA_REGISTRYINDEX, step);
      const aimed = Number.isFinite(aim?.x) && Number.isFinite(aim?.y);
      if (aimed) {
        lua.lua_pushnumber(L, aim.x);
        lua.lua_pushnumber(L, aim.y);
      }
      check(lua.lua_pcall(L, aimed ? 2 : 0, 0, 0));
      return frame;
    }
    return {
      frame: advance,
      nextCheckpoint() {
        lua.lua_getglobal(L, to_luastring('nextCartridgeCheckpoint'));
        check(lua.lua_pcall(L, 0, 1, 0));
        const moved = lua.lua_toboolean(L, -1);
        lua.lua_pop(L, 1);
        return moved ? advance() : null;
      }
    };
  };
})();
