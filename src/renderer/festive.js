// Everything here is decoration. The editor works the same with all of it switched off.

const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- snow (nutmeg, in the Eggnog theme) ----------

export class Snow {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.flakes = [];
    this.drift = [];
    this.running = false;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    document.addEventListener('visibilitychange', () => this.sync());
    addEventListener('blur', () => this.sync());
    addEventListener('focus', () => this.sync());
    calm.addEventListener('change', () => this.sync());
  }

  set(on) {
    this.on = on;
    this.canvas.hidden = !on;
    this.color = getComputedStyle(document.documentElement).getPropertyValue('--flake').trim();
    this.sync();
  }

  // Rest while nobody is looking, so a cute effect never costs battery.
  sync() {
    const go = this.on && !document.hidden && document.hasFocus() && !calm.matches;
    if (go && !this.running) {
      this.running = true;
      this.last = performance.now();
      requestAnimationFrame((now) => this.frame(now));
    } else if (!go) this.running = false;
    if (this.on && !go) this.draw();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    const scale = devicePixelRatio || 1;
    this.w = w;
    this.h = h;
    this.canvas.width = w * scale;
    this.canvas.height = h * scale;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.drift = Array.from({ length: Math.ceil(w / 4) + 1 }, (_, i) => this.drift[i] ?? 0);
    const wanted = Math.min(110, Math.round((w * h) / 9000));
    while (this.flakes.length < wanted) this.flakes.push(this.flake(Math.random() * h));
    this.flakes.length = wanted;
    this.draw();
  }

  flake(y = -8) {
    const depth = Math.random();
    return { x: Math.random() * this.w, y, r: 0.8 + depth * 1.9, v: 14 + depth * 30, sway: Math.random() * 6.3, a: 0.2 + depth * 0.45 };
  }

  frame(now) {
    if (!this.running) return;
    requestAnimationFrame((n) => this.frame(n));
    if (now - this.last < 32) return; // about 30 fps is plenty for snow
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.flakes.forEach((f, i) => {
      f.sway += dt;
      f.y += f.v * dt;
      f.x += Math.sin(f.sway) * 9 * dt;
      const cell = Math.min(this.drift.length - 1, Math.max(0, Math.round(f.x / 4)));
      if (f.y >= this.h - this.drift[cell]) {
        for (let k = -3; k <= 3; k++) {
          const at = cell + k;
          if (at in this.drift) this.drift[at] = Math.min(16, this.drift[at] + (4 - Math.abs(k)) * 0.07 * f.r);
        }
        this.flakes[i] = this.flake();
      }
    });
    this.draw();
  }

  draw() {
    const { ctx, w, h } = this;
    if (!w) return;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = this.color || '#fff';
    for (const f of this.flakes) {
      ctx.globalAlpha = f.a;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, 6.3);
      ctx.fill();
    }
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(0, h);
    this.drift.forEach((height, i) => ctx.lineTo(i * 4, h - height));
    ctx.lineTo(w, h);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// ---------- string lights: every keystroke lights the next bulb ----------

const BULBS = ['#e5484d', '#f2b84b', '#4fae6f', '#5aa9e6', '#f08bb4'];
const SVG = 'http://www.w3.org/2000/svg';

export class Lights {
  constructor(host) {
    this.host = host;
    this.bulbs = [];
    this.next = 0;
    new ResizeObserver(() => this.build()).observe(host);
  }

  build() {
    const width = this.host.clientWidth;
    if (!width || width === this.width) return;
    this.width = width;
    const gap = 44;
    const count = Math.ceil(width / gap) + 1;
    let wire = 'M -10 4';
    let bulbs = '';
    for (let i = 0; i < count; i++) {
      const x = i * gap;
      wire += ` Q ${x + gap / 2 - 10} 15 ${x + gap - 10} 4`;
      const color = BULBS[i % BULBS.length];
      bulbs += `<g class="bulb" style="--bulb:${color};--delay:${((i * 0.7) % 5).toFixed(1)}s" transform="translate(${x + gap / 2 - 10} 9)">
        <rect class="cap" x="-2.5" y="-1" width="5" height="4" rx="1"/><path class="glass" d="M-3.6 3h7.2c1.6 3.6-.6 8-3.6 10.400c-3-2.400-5.200-6.800-3.600-10.400z"/></g>`;
    }
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('width', width);
    svg.setAttribute('height', 26);
    svg.innerHTML = `<path class="wire" d="${wire}"/>${bulbs}`;
    this.host.replaceChildren(svg);
    this.bulbs = [...svg.querySelectorAll('.bulb')];
  }

  pulse() {
    if (!this.bulbs.length) return;
    const bulb = this.bulbs[this.next++ % this.bulbs.length];
    bulb.classList.add('lit');
    setTimeout(() => bulb.classList.remove('lit'), 900);
  }
}

// ---------- sleigh ----------

export function flySleigh(sky, artwork) {
  if (sky.childElementCount) return;
  const sleigh = document.createElement('div');
  sleigh.className = 'sleigh';
  sleigh.innerHTML = artwork;
  sky.append(sleigh);
  const w = innerWidth;
  const h = innerHeight;
  const frames = calm.matches
    ? [{ opacity: 0, transform: `translate(${w / 2 - 200}px, ${h * 0.3}px)` }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 0.7 }, { opacity: 0, transform: `translate(${w / 2 - 200}px, ${h * 0.3}px)` }]
    : [
        { transform: `translate(-440px, ${h * 0.62}px) rotate(-10deg)` },
        { transform: `translate(${w * 0.35}px, ${h * 0.3}px) rotate(-7deg)`, offset: 0.45 },
        { transform: `translate(${w + 60}px, ${h * 0.06}px) rotate(-12deg)` },
      ];
  sleigh.animate(frames, { duration: 5200, easing: 'linear' }).finished.finally(() => sleigh.remove());
}

// ---------- bells (Web Audio, no sound files) ----------

let audio;

function bell(at, frequency, volume = 0.16, length = 1.1) {
  for (const [ratio, level] of [[1, 1], [2.76, 0.35], [5.4, 0.15]]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = frequency * ratio;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume * level, at + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length / ratio ** 0.5);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + length);
  }
}

const E5 = 659.25, G5 = 783.99, C5 = 523.25, D5 = 587.33, F5 = 698.46;
// "Jingle Bells" (1857), as [note, beats].
const CHORUS = [
  [E5, 1], [E5, 1], [E5, 2], [E5, 1], [E5, 1], [E5, 2], [E5, 1], [G5, 1], [C5, 1.5], [D5, 0.5], [E5, 4],
  [F5, 1], [F5, 1], [F5, 1.5], [F5, 0.5], [F5, 1], [E5, 1], [E5, 1.5], [E5, 0.5], [G5, 1], [G5, 1], [F5, 1], [D5, 1], [C5, 4],
];

export function playJingle(notes = CHORUS.length) {
  audio ??= new AudioContext();
  audio.resume();
  let at = audio.currentTime + 0.05;
  for (const [note, beats] of CHORUS.slice(0, notes)) {
    bell(at, note);
    at += beats * 0.27;
  }
}
