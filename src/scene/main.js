// Escena 3D de fondo del home. El contenido (HTML) siempre es legible sin
// esto: si no hay WebGL o algo falla, el sitio queda con fondo estático.
//
// Cómo funciona:
//  - Cada <section data-stage="..."> del HTML tiene un escenario 3D (stages.js).
//  - Los escenarios se colocan en fila sobre el eje Z.
//  - El scroll se convierte en un índice continuo (0 → n-1) y la cámara vuela
//    entre los encuadres de cada escenario (CAMERA_SHOTS).
//  - data-side="left|right|center" decide de qué lado queda el objeto para
//    no tapar el texto en escritorio.
import {
  AdditiveBlending, AmbientLight, BufferAttribute, BufferGeometry, Color,
  DirectionalLight, Fog, PerspectiveCamera, PointLight, Points, PointsMaterial,
  Scene, Vector3, WebGLRenderer,
} from 'three';
import { STAGES, PALETTE } from './stages.js';
import { glowTexture } from './textures.js';

const SPACING = 18;
const DESKTOP_MIN = 900;

// Encuadre de cámara por escenario: posición relativa al objeto.
const CAMERA_SHOTS = {
  hero: [0, 0.3, 11],
  salud: [4.5, 1.6, 5.5],
  servicios: [0, 4.2, 6.2],
  stack: [1.2, -0.4, 4.6],
  confianza: [-3.4, 0.6, 5.8],
  orbix: [0, -0.8, 7],
  contacto: [0, 3.6, 10],
};
const BG = { base: new Color('#03070f'), orbix: new Color('#0c0418') };
const SIDE = { left: -1, right: 1, center: 0 };

const canvas = document.getElementById('scene');
const sections = [...document.querySelectorAll('section[data-stage]')]
  .filter((s) => STAGES[s.dataset.stage]);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

function start() {
  const lowPower = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
  const renderer = new WebGLRenderer({ canvas, antialias: !lowPower, powerPreference: 'high-performance' });
  let pixelRatio = Math.min(devicePixelRatio || 1, lowPower ? 1.5 : 1.75);
  renderer.setPixelRatio(pixelRatio);

  const scene = new Scene();
  scene.background = BG.base.clone();
  scene.fog = new Fog(BG.base.clone(), 9, 30);
  const camera = new PerspectiveCamera(50, 1, 0.1, 120);

  scene.add(new AmbientLight('#8fb4ff', 0.5));
  const key = new DirectionalLight('#ffffff', 1.6);
  key.position.set(5, 8, 6);
  scene.add(key);
  const rim = new PointLight(PALETTE.cyan, 30, 20);
  scene.add(rim);

  const ctx = { lowPower, glow: glowTexture() };
  const stages = sections.map((section, i) => {
    const name = section.dataset.stage;
    const stage = STAGES[name](ctx);
    const anchor = new Vector3(0, 0, -i * SPACING);
    stage.group.position.copy(anchor);
    scene.add(stage.group);
    return {
      ...stage, name, section, anchor,
      eye: anchor.clone().add(new Vector3(...(CAMERA_SHOTS[name] || [0, 0, 8]))),
      side: SIDE[section.dataset.side] ?? 0,
    };
  });

  // Polvo de fondo a lo largo de todo el recorrido: da sensación de velocidad.
  addDust(scene, ctx, stages.length);

  const eye = new Vector3(), look = new Vector3();
  const wantEye = new Vector3(), wantLook = new Vector3();
  const pointer = { x: 0, y: 0 };
  let progress = 0, side = stages[0]?.side ?? 0, width = 0, height = 0;

  function resize() {
    width = innerWidth; height = innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  // Índice continuo según qué sección está en el centro de la pantalla.
  function readProgress() {
    const mid = innerHeight / 2;
    const centers = stages.map((s) => {
      const r = s.section.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    if (mid <= centers[0]) return 0;
    for (let i = 0; i < centers.length - 1; i++) {
      if (mid < centers[i + 1]) return i + (mid - centers[i]) / (centers[i + 1] - centers[i]);
    }
    return stages.length - 1;
  }

  const ease = (x) => x * x * (3 - 2 * x);

  function target() {
    const i = Math.min(Math.floor(progress), stages.length - 1);
    const j = Math.min(i + 1, stages.length - 1);
    const f = ease(progress - i);
    wantEye.lerpVectors(stages[i].eye, stages[j].eye, f);
    wantLook.lerpVectors(stages[i].anchor, stages[j].anchor, f);
    wantEye.x += pointer.x * 0.6;
    wantEye.y += pointer.y * 0.4;
    const wantSide = width >= DESKTOP_MIN ? stages[i].side + (stages[j].side - stages[i].side) * f : 0;
    const tint = stages[i].name === 'orbix' ? 1 - f : stages[j].name === 'orbix' ? f : 0;
    return { wantSide, tint };
  }

  function frame(dt, t) {
    progress = readProgress();
    const { wantSide, tint } = target();
    const k = reduceMotion.matches ? 1 : 1 - Math.exp(-dt * 3.5);
    eye.lerp(wantEye, k);
    look.lerp(wantLook, k);
    side += (wantSide - side) * k;
    camera.position.copy(eye);
    camera.lookAt(look);
    // Corre el centro óptico para que el objeto quede al lado del texto.
    camera.setViewOffset(width, height, -side * width * 0.24, 0, width, height);
    rim.position.copy(eye);

    scene.background.lerpColors(BG.base, BG.orbix, tint);
    scene.fog.color.copy(scene.background);

    const animT = reduceMotion.matches ? 0 : t;
    stages.forEach((s, i) => {
      const near = Math.abs(i - progress) < 1.6;
      s.group.visible = near;
      if (near) s.update(animT);
    });
    renderer.render(scene, camera);
  }

  // Si el equipo no aguanta, baja resolución; si aún así no, se detiene.
  const watchdog = { acc: 0, frames: 0, downgrades: 0 };
  function checkPerf(dt) {
    watchdog.acc += dt; watchdog.frames++;
    if (watchdog.acc < 2) return true;
    const avg = watchdog.acc / watchdog.frames;
    watchdog.acc = 0; watchdog.frames = 0;
    if (avg <= 1 / 30) return true;
    if (watchdog.downgrades++ < 2) {
      pixelRatio = Math.max(0.75, pixelRatio * 0.7);
      renderer.setPixelRatio(pixelRatio);
      resize();
      return true;
    }
    return false;
  }

  let last = performance.now(), raf = 0, running = false;
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    frame(dt, now / 1000);
    if (!checkPerf(dt)) {
      stop();
      document.documentElement.classList.add('scene-static');
      return;
    }
    raf = requestAnimationFrame(loop);
  }
  function run() {
    if (running || document.hidden) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  resize();
  progress = readProgress();
  target();
  eye.copy(wantEye); look.copy(wantLook);

  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = -((e.clientY / innerHeight) * 2 - 1);
  }, { passive: true });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : run()));
  // Con movimiento reducido no hay animación continua: un cuadro por scroll.
  const still = () => frame(0, 0);
  function applyMotionPref() {
    if (reduceMotion.matches) { stop(); still(); addEventListener('scroll', still, { passive: true }); }
    else { removeEventListener('scroll', still); run(); }
  }
  reduceMotion.addEventListener('change', applyMotionPref);
  applyMotionPref();
  document.documentElement.classList.add('scene-ready');
}

function addDust(scene, ctx, count) {
  const n = ctx.lowPower ? 900 : 2200;
  const arr = new Float32Array(n * 3);
  const depth = count * SPACING + 20;
  for (let i = 0; i < n; i++) {
    arr.set([(Math.random() - 0.5) * 40, (Math.random() - 0.5) * 24, 10 - Math.random() * depth], i * 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(arr, 3));
  scene.add(new Points(geo, new PointsMaterial({
    color: '#7fb8ff', size: 0.07, map: ctx.glow, transparent: true, opacity: 0.7,
    depthWrite: false, blending: AdditiveBlending,
  })));
}

if (canvas && sections.length && webglAvailable()) {
  try {
    start();
  } catch (err) {
    console.warn('[scene] 3D desactivado:', err);
    document.documentElement.classList.add('scene-static');
  }
} else {
  document.documentElement.classList.add('scene-static');
}
