// Read and update the version the game displays on the cover.
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname, '../src/game/version.js');
const source = fs.readFileSync(file, 'utf8');
const match = /^window\.gameVersion = '((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))';\s*$/.exec(source);
if (!match) throw new Error('Expected a three-part release number in src/game/version.js');

const [major, minor, patch] = match[1].split('.').map(Number);
const [kind, ...extra] = process.argv.slice(2);
if (extra.length || (kind !== undefined && kind !== 'minor' && kind !== 'patch')) {
  throw new Error('Usage: node scripts/version.cjs [patch|minor]. The owner chooses major versions.');
}
let version = match[1];
if (kind) {
  version = kind === 'minor' ? [major, minor + 1, 0].join('.') : [major, minor, patch + 1].join('.');
  fs.writeFileSync(file, source.replace(match[1], version));
}
console.log(version);
