// The Blight Rain: a fixed canvas of falling streaks.
// Sized once (and again only when the width changes, e.g. rotation), so a mobile
// toolbar hiding never re-lays it out. stop() lets the rain up: over TAPER seconds fewer
// and fewer drops respawn, the last ones fall out naturally, and start() brings it back the same way.

const ANGLE = 0.2; // radians of slant, falling right-to-left like the comp
const SIN = Math.sin(ANGLE);
const COS = Math.cos(ANGLE);
const TAPER = 3; // seconds from full rain to none (and back)

export function createRain(canvas, { height, coarse }) {
  const ctx = canvas.getContext('2d', { alpha: true });
  const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
  let w = 0, h = 0, drops = [], raining = true, intensity = 1, running = false, raf = 0, last = 0;

  function spawn(d, anywhere) {
    const depth = Math.random(); // 0 far .. 1 near
    d.depth = depth;
    d.len = 10 + depth * 26;
    d.speed = 420 + depth * 620; // px/s
    d.alpha = 0.05 + depth * 0.17;
    d.x = Math.random() * (w + h * SIN); // drift left while falling, so spawn wider to the right
    d.y = anywhere ? Math.random() * h : -d.len - Math.random() * h * 0.3;
    d.live = true;
    return d;
  }

  function size(newH) {
    w = window.innerWidth;
    h = newH;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round((w * h) / (coarse ? 9000 : 6500));
    drops = Array.from({ length: count }, () => spawn({}, true));
  }

  function draw(dt) {
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    let alive = 0;
    intensity = raining ? Math.min(1, intensity + dt / TAPER) : Math.max(0, intensity - dt / TAPER);
    const soften = 0.45 + 0.55 * intensity; // the last drops are fainter too
    for (const d of drops) {
      if (!d.live) {
        if (raining && Math.random() < dt * 2 * intensity) spawn(d, false);
        continue;
      }
      d.y += d.speed * dt * COS;
      d.x -= d.speed * dt * SIN;
      if (d.y - d.len > h) {
        if (Math.random() < intensity) spawn(d, false); else { d.live = false; continue; }
      }
      alive++;
      ctx.strokeStyle = `rgba(224, 213, 202, ${d.alpha * soften})`;
      ctx.lineWidth = 0.6 + d.depth * 0.7;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + d.len * SIN, d.y - d.len * COS);
      ctx.stroke();
    }
    return alive;
  }

  function frame(t) {
    const dt = Math.min((t - last) / 1000, 0.05);
    last = t;
    const alive = draw(dt);
    if (!raining && alive === 0) { running = false; return; }
    raf = requestAnimationFrame(frame);
  }

  function play() {
    if (running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function pause() { running = false; cancelAnimationFrame(raf); }

  size(height);

  return {
    play,
    pause,
    still() { draw(0); }, // reduced motion: one finished frame, no animation
    resize: size,
    stop() { raining = false; },
    start() {
      if (raining) return;
      raining = true;
      play();
    },
  };
}
