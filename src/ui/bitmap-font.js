// Hand-plotted 5 × 7 Latin glyphs in an 8-pixel cell. Each byte is one row,
// most significant ink column at bit 4. A few descenders use the eighth row.
(() => {
  'use strict';
  const glyphRows = {
    A: '0e11111f111111',
    B: '1e11111e11111e',
    C: '0e11101010110e',
    D: '1e11111111111e',
    E: '1f10101e10101f',
    F: '1f10101e101010',
    G: '0e11101711110f',
    H: '1111111f111111',
    I: '0e04040404040e',
    J: '0702020212120c',
    K: '11121418141211',
    L: '1010101010101f',
    M: '111b1515111111',
    N: '11191915131311',
    O: '0e11111111110e',
    P: '1e11111e101010',
    Q: '0e11111115120d',
    R: '1e11111e141211',
    S: '0f10100e01011e',
    T: '1f040404040404',
    U: '1111111111110e',
    V: '11111111110a04',
    W: '1111111515150a',
    X: '11110a040a1111',
    Y: '11110a04040404',
    Z: '1f01020408101f',
    a: '00000e010f110f',
    b: '1010161911111e',
    c: '00000f1010100f',
    d: '01010d1311110f',
    e: '00000e111f100e',
    f: '0609081e080808',
    g: '00000f11110f010e',
    h: '10101619111111',
    i: '04000c0404040e',
    j: '020006020202120c',
    k: '10101214181412',
    l: '0c04040404040e',
    m: '00001a15151515',
    n: '00001619111111',
    o: '00000e1111110e',
    p: '00001e11111e1010',
    q: '00000f11110f0101',
    r: '00001619101010',
    s: '00000f100e011e',
    t: '08081e08080906',
    u: '0000111111130d',
    v: '00001111110a04',
    w: '0000111115150a',
    x: '0000110a040a11',
    y: '00001111110f010e',
    z: '00001f0204081f',
    0: '0e11131519110e',
    1: '040c040404040e',
    2: '0e11010204081f',
    3: '1e01010601011e',
    4: '02060a121f0202',
    5: '1f10101e01011e',
    6: '0608101e11110e',
    7: '1f010204080808',
    8: '0e11110e11110e',
    9: '0e11110f01020c',
    '!': '04040404040004',
    '"': '0a0a0a00000000',
    '#': '0a0a1f0a1f0a0a',
    $: '040f140e051e04',
    '%': '19190204081313',
    '&': '0c12140815120d',
    "'": '04040800000000',
    '(': '02040808080402',
    ')': '08040202020408',
    '*': '00040e150e0400',
    '+': '0004041f040400',
    ',': '0000000000040408',
    '-': '0000000e000000',
    '.': '00000000000004',
    '/': '01010204081010',
    ':': '00040000040000',
    ';': '0004000000040408',
    '<': '02040810080402',
    '=': '00001f001f0000',
    '>': '08040201020408',
    '?': '0e110102040004',
    '@': '0e11171517100e',
    '[': '0e08080808080e',
    '\\': '10100804020101',
    ']': '0e02020202020e',
    '^': '040a1100000000',
    _: '0000000000001f',
    '`': '08040200000000',
    '{': '06040408040406',
    '|': '04040404040404',
    '}': '0c04040204040c',
    '~': '00000916000000',
    '←': '0004081f080400',
    '→': '0004021f020400',
    '↑': '00040e15040400',
    '↓': '000404150e0400',
    '↗': '000f0305091000',
    '▸': '00080c0e0c0800',
    '◂': '0002060e060200',
    '▲': '0000040e1f0000',
    '▼': '00001f0e040000',
    '×': '0000110a040a11',
    '—': '0000001f000000',
    '•': '0000000e0e0000',
    '…': '00000000000015',
    '♥': '000a1f1f1f0e04'
  };
  const aliases = {
    '‘': "'",
    '’': "'",
    '“': '"',
    '”': '"',
    '–': '-',
    '‑': '-',
    '−': '-',
    '·': '•',
    '▶': '▸',
    '◀': '◂',
    '✕': '×',
    '✖': '×'
  };
  const glyphs = new Map();
  for (const [char, hex] of Object.entries(glyphRows)) {
    const rows = hex.match(/../g).map((pair) => parseInt(pair, 16));
    let first = 5,
      last = -1;
    for (const row of rows) {
      for (let x = 0; x < 5; x++) {
        if (!(row & (16 >> x))) continue;
        first = Math.min(first, x);
        last = Math.max(last, x);
      }
    }
    if (/^[0-9]$/.test(char)) {
      first = 0;
      last = 4;
    }
    glyphs.set(char, { rows, first, last, width: last - first + 1 });
  }

  const icons = {
    pause: ['........', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '........'],
    play: ['........', '..#.....', '..##....', '..###...', '..####..', '..###...', '..##....', '..#.....'],
    close: ['........', '.#....#.', '..#..#..', '...##...', '...##...', '..#..#..', '.#....#.', '........'],
    sound: ['........', '...#..#.', '..##...#', '####.#.#', '####.#.#', '..##...#', '...#..#.', '........'],
    mute: ['........', '...#....', '..##.#.#', '####..#.', '####.#.#', '..##....', '...#....', '........'],
    fullscreen: [
      '###..###',
      '#......#',
      '#......#',
      '........',
      '........',
      '#......#',
      '#......#',
      '###..###'
    ],
    up: ['........', '...##...', '..####..', '.#.##.#.', '...##...', '...##...', '...##...', '........'],
    down: ['........', '...##...', '...##...', '...##...', '.#.##.#.', '..####..', '...##...', '........'],
    left: ['........', '...#....', '..##....', '.######.', '.######.', '..##....', '...#....', '........'],
    right: ['........', '....#...', '....##..', '.######.', '.######.', '....##..', '....#...', '........'],
    key: ['..###...', '.#...#..', '.#...#..', '..###...', '...#....', '...###..', '...#....', '...##...']
  };

  const svgNS = 'http://www.w3.org/2000/svg';
  const vector = (name) => document.createElementNS(svgNS, name);
  const glyphId = (char) => 'mad-pixel-g' + char.codePointAt(0);
  const iconId = (name) => 'mad-pixel-i-' + name;

  function addShape(defs, id, rows, width, isInk) {
    const group = vector('g');
    group.id = id;
    for (let y = 0; y < rows.length; y++) {
      for (let x = 0; x < width; ) {
        if (!isInk(rows[y], x)) {
          x++;
          continue;
        }
        const start = x;
        while (x < width && isInk(rows[y], x)) x++;
        // Use true SVG rects: Chromium antialiases compound paths at fractional display scales.
        const rect = vector('rect');
        if (start) rect.setAttribute('x', start);
        if (y) rect.setAttribute('y', y);
        rect.setAttribute('width', x - start);
        rect.setAttribute('height', '1');
        rect.setAttribute('shape-rendering', 'crispEdges');
        group.append(rect);
      }
    }
    defs.append(group);
  }

  function installShapes() {
    const library = vector('svg'),
      defs = vector('defs');
    library.setAttribute('width', '0');
    library.setAttribute('height', '0');
    library.setAttribute('aria-hidden', 'true');
    library.setAttribute('focusable', 'false');
    library.style.cssText = 'position:absolute; width:0; height:0; overflow:hidden; pointer-events:none';
    for (const [char, glyph] of glyphs) {
      addShape(defs, glyphId(char), glyph.rows, glyph.width, (row, x) => row & (16 >> (glyph.first + x)));
    }
    for (const [name, rows] of Object.entries(icons)) {
      addShape(defs, iconId(name), rows, 8, (row, x) => row[x] === '#');
    }
    library.append(defs);
    document.body.append(library);
  }

  function stamp(id, x = 0) {
    const use = vector('use');
    use.setAttribute('href', '#' + id);
    if (x) use.setAttribute('x', x);
    return use;
  }

  function picture(width) {
    const svg = vector('svg');
    svg.setAttribute('viewBox', '0 0 ' + width + ' 8');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('fill', 'currentColor');
    svg.style.width = width / 8 + 'em';
    svg.style.height = '1em';
    return svg;
  }

  function word(string) {
    let x = 0;
    const letters = document.createDocumentFragment();
    for (const char of string) {
      let key = aliases[char] || char;
      if (!glyphs.has(key)) key = '?';
      letters.append(stamp(glyphId(key), x));
      x += glyphs.get(key).width + 1;
    }
    const svg = picture(x - 1);
    svg.append(letters);
    return svg;
  }

  const style = document.createElement('style');
  style.textContent = `
    [data-px-native] { position:absolute!important; width:1px!important; height:1px!important;
      padding:0!important; margin:-1px!important; overflow:hidden!important; clip-path:inset(50%)!important;
      white-space:pre!important; border:0!important; }
    [data-px-run], [data-px-ink], [data-px-gap] { display:inline; }
    [data-px-ink] svg, [data-pixel-icon] svg { display:inline-block; vertical-align:-.125em;
      overflow:visible; max-width:none; pointer-events:none; }
    [data-px-gap]::before { content:attr(data-px-gap); font-family:monospace; font-size:.625em;
      letter-spacing:0; word-spacing:0; white-space:inherit; }
  `;
  document.head.append(style);

  function span(attribute) {
    const el = document.createElement('span');
    el.setAttribute(attribute, '');
    return el;
  }

  function drawRun(run) {
    const string = run.firstElementChild.textContent;
    const ink = run.lastElementChild;
    const drawing = document.createDocumentFragment();
    for (const part of string.match(/\s+|\S+/gu) || []) {
      if (/^\s/u.test(part)) {
        // Generated spaces wrap like ordinary text without duplicating the real DOM text.
        const gap = span('data-px-gap');
        gap.setAttribute('data-px-gap', part);
        drawing.append(gap);
      } else {
        drawing.append(word(part));
      }
    }
    ink.replaceChildren(drawing);
  }

  function typeset(text) {
    if (!text.parentElement || !/\S/u.test(text.data)) return;
    const run = span('data-px-run'),
      native = span('data-px-native'),
      ink = span('data-px-ink');
    ink.setAttribute('aria-hidden', 'true');
    text.replaceWith(run);
    native.append(text);
    run.append(native, ink);
    drawRun(run);
  }

  function drawIcon(el) {
    const rows = icons[el.dataset.pixelIcon];
    if (!rows || el.firstElementChild?.getAttribute('data-px-icon-art') === el.dataset.pixelIcon) return;
    const svg = picture(8);
    svg.append(stamp(iconId(el.dataset.pixelIcon)));
    svg.setAttribute('data-px-icon-art', el.dataset.pixelIcon);
    el.replaceChildren(svg);
  }

  const skip =
    'script, style, svg, canvas, input, textarea, select, [contenteditable="true"], [data-pixel-skip]';
  function visit(node, active) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (active) typeset(node);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches(skip)) return;
    if (node.hasAttribute('data-pixel-icon')) {
      drawIcon(node);
      return;
    }
    if (node.hasAttribute('data-px-run')) return;
    active ||= node.hasAttribute('data-pixel');
    for (const child of [...node.childNodes]) visit(child, active);
  }

  function refresh(root = document.body) {
    if (!root) return;
    const parent = root.parentElement;
    if (parent?.closest(skip + ', [data-px-run]')) return;
    visit(root, !!parent?.closest('[data-pixel]'));
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'characterData') {
        const native = record.target.parentElement;
        if (native?.hasAttribute('data-px-native')) drawRun(native.parentElement);
        else refresh(record.target);
      } else if (record.type === 'attributes') {
        refresh(record.target);
      } else {
        const parent = record.target;
        if (
          parent.nodeType !== Node.ELEMENT_NODE ||
          parent.closest(skip + ', [data-px-run], [data-pixel-icon]')
        )
          continue;
        for (const node of record.addedNodes) {
          if (node.parentNode === parent) refresh(node);
        }
      }
    }
  });

  function mount() {
    installShapes();
    refresh();
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['data-pixel', 'data-pixel-icon']
    });
  }
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount, { once: true });
  window.PixelUI = { refresh };
})();
