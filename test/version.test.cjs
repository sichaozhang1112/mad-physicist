const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('release bumps advance the cover version and reserve major numbers for the owner', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mad-physicist-release-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.mkdirSync(path.join(root, 'src/game'), { recursive: true });
  const script = path.join(root, 'scripts/version.cjs');
  const source = path.join(root, 'src/game/version.js');
  fs.copyFileSync(path.join(__dirname, '../scripts/version.cjs'), script);
  fs.writeFileSync(source, "window.gameVersion = '5.9.14';\n");
  function run(...args) {
    return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  }
  for (const [args, version] of [[[], '5.9.14'], [['patch'], '5.9.15'], [['minor'], '5.10.0']]) {
    const result = run(...args);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), version);
    assert.equal(fs.readFileSync(source, 'utf8'), "window.gameVersion = '" + version + "';\n");
  }
  assert.notEqual(run('major').status, 0);
  assert.equal(run().stdout.trim(), '5.10.0');
});
