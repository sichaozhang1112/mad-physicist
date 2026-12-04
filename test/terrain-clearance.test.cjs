// GPU fixture: the player was fully visible yet appeared embedded in a foreground wall.
// A plain geometry intersection test cannot detect the missing floor around the soles.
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

test(
  'foreground walls fade in circular pixel-art bands while rear walls stay solid and the deck remains visible',
  {
    skip: browser
      ? false
      : 'Set CHROME_BIN or open test/fixtures/trial-hall-clearance.html in a WebGL2 browser'
  },
  () => {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-terrain-test-'));
    const fixture = pathToFileURL(path.join(__dirname, 'fixtures', 'trial-hall-clearance.html')).href;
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
          fixture
        ],
        { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }
      );
      const result = html.match(/<pre id="result">([^<]*)<\/pre>/)?.[1] || 'No fixture result';
      assert.ok(result.startsWith('PASS: '), result);
    } finally {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
    }
  }
);
