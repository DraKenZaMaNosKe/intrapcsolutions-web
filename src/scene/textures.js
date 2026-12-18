// Texturas procedurales (canvas 2D → textura). Así no se descargan imágenes
// extra y todo queda con la paleta del sitio.
import { CanvasTexture, SRGBColorSpace } from 'three';

function makeTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

// Halo suave para partículas y destellos (se usa con blending aditivo).
export function glowTexture() {
  return makeTexture(64, (g, s) => {
    const r = s / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,255,255,.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  });
}

// Corte axial estilo tomografía, en escala de grises con tinte azul.
// `seed` cambia la forma para que cada corte del apilado sea distinto.
export function ctSliceTexture(seed) {
  return makeTexture(256, (g, s) => {
    const c = s / 2;
    let state = seed * 9301 + 49297;
    const rand = () => ((state = (state * 9301 + 49297) % 233280) / 233280);

    g.fillStyle = '#02060d';
    g.fillRect(0, 0, s, s);

    const skull = s * (0.36 + 0.04 * Math.sin(seed));
    g.lineWidth = s * 0.035;
    g.strokeStyle = 'rgba(220,235,255,.95)';
    g.beginPath();
    g.ellipse(c, c, skull * 0.86, skull, 0, 0, Math.PI * 2);
    g.stroke();

    const tissue = g.createRadialGradient(c, c, 0, c, c, skull);
    tissue.addColorStop(0, 'rgba(120,150,190,.55)');
    tissue.addColorStop(1, 'rgba(60,80,120,.25)');
    g.fillStyle = tissue;
    g.beginPath();
    g.ellipse(c, c, skull * 0.8, skull * 0.94, 0, 0, Math.PI * 2);
    g.fill();

    for (let i = 0; i < 7; i++) {
      g.fillStyle = `rgba(${150 + rand() * 80},${180 + rand() * 60},255,${0.15 + rand() * 0.3})`;
      g.beginPath();
      g.ellipse(c + (rand() - 0.5) * skull, c + (rand() - 0.5) * skull,
        s * (0.03 + rand() * 0.07), s * (0.02 + rand() * 0.06), rand() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }

    g.strokeStyle = 'rgba(100,210,255,.8)';
    g.lineWidth = 2;
    g.strokeRect(6, 6, s - 12, s - 12);
  });
}
