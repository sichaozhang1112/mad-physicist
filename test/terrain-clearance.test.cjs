// Exercise the world and the dedicated voxel presentation scenes on the actual GPU renderer.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');

const browser = [
  process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe')
].find((file) => file && fs.existsSync(file));

const needsChrome = { skip: browser ? false : 'Set CHROME_BIN to a WebGL2-capable Chromium browser' };
function runFixture(file) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-terrain-test-'));
  try {
    const html = execFileSync(
      browser,
      [
        '--headless',
        '--no-first-run',
        '--no-default-browser-check',
        ...(process.platform === 'linux' && process.getuid?.() === 0 ? ['--no-sandbox'] : []),
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--user-data-dir=' + profile,
        '--dump-dom',
        pathToFileURL(file).href
      ],
      { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }
    );
    const result = html.match(/<pre id="result">([^<]*)<\/pre>/)?.[1] || 'No fixture result';
    assert.ok(result.startsWith('PASS: '), result);
  } finally {
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}

test('WebGL renders solid piers, passable terrain, screen-relative arrows, animated title, opening, credits and both endings', needsChrome, () => {
  runFixture(path.join(__dirname, 'fixtures', 'trial-hall-clearance.html'));
});

test('dismissing pause credits consumes Enter and Space until release on the newly focused button', needsChrome, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-credits-input-'));
  try {
    const root = path.join(__dirname, '..');
    const base = pathToFileURL(root + path.sep).href;
    const source = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const checks = fs.readFileSync(path.join(__dirname, 'fixtures', 'credits-input.html'), 'utf8');
    const file = path.join(dir, 'game.html');
    const clock = '<script>window.requestAnimationFrame = fn => window.nextGameFrame = fn;</script>';
    const entry = source.replace('<head>', '<head><base href="' + base + '">' + clock);
    fs.writeFileSync(file, entry.replace('</body>', checks + '</body>'));
    runFixture(file);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
