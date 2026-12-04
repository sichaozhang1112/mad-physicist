// Use the same palette, sprite banks and transparent indices as the cartridge HUD.
(() => {
  function drawCartIcon(canvas, id, columns = 2, rows = 2, key = 1) {
    const { pixels, palette } = window.MadCartridge;
    canvas.width = columns * 8;
    canvas.height = rows * 8;
    const ctx = canvas.getContext('2d');
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const tile = id + (x >> 3) + (y >> 3) * 16;
        const color = pixels[tile * 64 + (y & 7) * 8 + (x & 7)];
        if (color === key) continue;
        ctx.fillStyle = palette[color];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  for (const canvas of document.querySelectorAll('canvas[data-sprite]')) {
    const d = canvas.dataset;
    drawCartIcon(canvas, Number(d.sprite), Number(d.width || 2), Number(d.height || 2), Number(d.key ?? 1));
  }
  window.drawCartIcon = drawCartIcon;
})();
