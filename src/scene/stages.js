// Cada sección del home tiene un "escenario" 3D. Un escenario es un Group
// colocado a lo largo del eje Z más una función update(t) para animarlo.
// Para agregar uno nuevo: escribe un builder aquí y regístralo en STAGES.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group,
  IcosahedronGeometry, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, OctahedronGeometry, PlaneGeometry, Points, PointsMaterial,
  RingGeometry, SphereGeometry, TorusGeometry, TorusKnotGeometry, BoxGeometry,
  EdgesGeometry, Vector3,
} from 'three';
import { ctSliceTexture } from './textures.js';

export const PALETTE = {
  blue: new Color('#0A84FF'),
  cyan: new Color('#64D2FF'),
  white: new Color('#EAF4FF'),
  magenta: new Color('#FF2E9A'),
  violet: new Color('#8B5CF6'),
};

function points(positions, color, size, glow) {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(positions, 3));
  return new Points(geo, new PointsMaterial({
    color, size, map: glow, transparent: true, depthWrite: false,
    blending: AdditiveBlending, sizeAttenuation: true,
  }));
}

// Puntos repartidos en una esfera deformada (parece un órgano/volumen escaneado).
function volumeCloud(count, radius) {
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const phi = Math.random() * Math.PI * 2;
    const r = radius * Math.cbrt(Math.random()) * (1 + 0.18 * Math.sin(phi * 3) * u);
    const s = Math.sqrt(1 - u * u);
    arr.set([r * s * Math.cos(phi), r * u * 1.15, r * s * Math.sin(phi)], i * 3);
  }
  return arr;
}

function hero(ctx) {
  const group = new Group();
  const gantry = new Mesh(
    new TorusGeometry(3.2, 0.55, 32, 120),
    new MeshStandardMaterial({ color: '#dfe8f5', metalness: 0.55, roughness: 0.25 }),
  );
  const innerGlow = new Mesh(
    new TorusGeometry(2.62, 0.04, 8, 160),
    new MeshBasicMaterial({ color: PALETTE.cyan }),
  );
  const scanPlane = new Mesh(
    new RingGeometry(0.2, 2.55, 96),
    new MeshBasicMaterial({ color: PALETTE.cyan, transparent: true, opacity: 0.12, side: DoubleSide, depthWrite: false }),
  );
  const cloud = points(volumeCloud(ctx.lowPower ? 1400 : 3200, 1.45), PALETTE.blue, 0.09, ctx.glow);
  group.add(gantry, innerGlow, scanPlane, cloud);
  return {
    group,
    update(t) {
      cloud.rotation.y = t * 0.25;
      scanPlane.position.z = Math.sin(t * 1.3) * 1.2;
      innerGlow.material.color.lerpColors(PALETTE.cyan, PALETTE.white, (Math.sin(t * 2.6) + 1) / 2);
    },
  };
}

function salud(ctx) {
  const group = new Group();
  const slices = [];
  const count = ctx.lowPower ? 8 : 12;
  const geo = new PlaneGeometry(2.4, 2.4);
  for (let i = 0; i < count; i++) {
    const mat = new MeshBasicMaterial({
      map: ctSliceTexture(i + 1), transparent: true, opacity: 0.5,
      side: DoubleSide, depthWrite: false,
    });
    const m = new Mesh(geo, mat);
    m.userData.base = (i - count / 2) * 0.34;
    slices.push(m);
    group.add(m);
  }
  group.rotation.set(-0.35, 0.65, 0);
  return {
    group,
    update(t) {
      slices.forEach((m, i) => {
        const spread = 1 + 0.35 * Math.sin(t * 0.8 + i * 0.25);
        m.position.set(m.userData.base * 0.4 * spread, 0, m.userData.base * spread);
      });
    },
  };
}

function servicios() {
  const group = new Group();
  const mats = [PALETTE.blue, PALETTE.cyan, PALETTE.white];
  const shapes = [new IcosahedronGeometry(0.9, 0), new OctahedronGeometry(0.95, 0), new BoxGeometry(1.2, 1.2, 1.2)];
  const items = shapes.map((geo, i) => {
    const solid = new Mesh(geo, new MeshStandardMaterial({
      color: '#0b1a2e', metalness: 0.3, roughness: 0.4, emissive: mats[i], emissiveIntensity: 0.18,
    }));
    const edges = new LineSegments(new EdgesGeometry(geo), new LineBasicMaterial({ color: mats[i] }));
    const g = new Group();
    g.add(solid, edges);
    group.add(g);
    return g;
  });
  return {
    group,
    update(t) {
      items.forEach((g, i) => {
        const a = t * 0.35 + (i * Math.PI * 2) / 3;
        g.position.set(Math.cos(a) * 2.2, Math.sin(t * 0.9 + i) * 0.35, Math.sin(a) * 2.2);
        g.rotation.set(t * 0.4 + i, t * 0.55, 0);
      });
    },
  };
}

function stack(ctx) {
  const group = new Group();
  const n = ctx.lowPower ? 40 : 70;
  const nodes = [];
  for (let i = 0; i < n; i++) {
    nodes.push(new Vector3().randomDirection().multiplyScalar(1.2 + Math.random() * 1.8));
  }
  const pos = new Float32Array(n * 3);
  nodes.forEach((v, i) => v.toArray(pos, i * 3));
  const linePos = [];
  nodes.forEach((a, i) => {
    for (let j = i + 1; j < n; j++) if (a.distanceTo(nodes[j]) < 1.25) linePos.push(...a.toArray(), ...nodes[j].toArray());
  });
  const lineGeo = new BufferGeometry();
  lineGeo.setAttribute('position', new BufferAttribute(new Float32Array(linePos), 3));
  const lines = new LineSegments(lineGeo, new LineBasicMaterial({
    color: PALETTE.blue, transparent: true, opacity: 0.45, blending: AdditiveBlending, depthWrite: false,
  }));
  group.add(lines, points(pos, PALETTE.cyan, 0.22, ctx.glow));
  return { group, update(t) { group.rotation.y = t * 0.12; group.rotation.x = Math.sin(t * 0.2) * 0.2; } };
}

function confianza() {
  const group = new Group();
  const shell = new LineSegments(
    new EdgesGeometry(new IcosahedronGeometry(2.1, 1)),
    new LineBasicMaterial({ color: PALETTE.cyan, transparent: true, opacity: 0.7 }),
  );
  const core = new Mesh(
    new SphereGeometry(0.85, 48, 32),
    new MeshStandardMaterial({ color: '#0d2a4a', emissive: PALETTE.blue, emissiveIntensity: 0.6, metalness: 0.2, roughness: 0.3 }),
  );
  const ring = new Mesh(new TorusGeometry(1.45, 0.03, 8, 120), new MeshBasicMaterial({ color: PALETTE.white }));
  group.add(shell, core, ring);
  return {
    group,
    update(t) {
      shell.rotation.set(t * 0.1, t * 0.15, 0);
      ring.rotation.set(Math.PI / 2 + Math.sin(t * 0.7) * 0.4, t * 0.6, 0);
      core.scale.setScalar(1 + Math.sin(t * 2) * 0.04);
    },
  };
}

// Escenario de Orbix Studio: cambia a la paleta de consumo (magenta/violeta)
// para que se note que es otra marca dentro del mismo sitio.
function orbix(ctx) {
  const group = new Group();
  const knot = new Mesh(
    new TorusKnotGeometry(1.3, 0.32, ctx.lowPower ? 120 : 220, 24),
    new MeshStandardMaterial({ color: '#1a0b2e', emissive: PALETTE.magenta, emissiveIntensity: 0.45, metalness: 0.6, roughness: 0.2 }),
  );
  const halo = new Mesh(new TorusGeometry(2.6, 0.025, 8, 160), new MeshBasicMaterial({ color: PALETTE.violet }));
  group.add(knot, halo);
  return {
    group,
    update(t) {
      knot.rotation.set(t * 0.3, t * 0.45, 0);
      halo.rotation.set(Math.PI / 2.3, 0, t * 0.2);
    },
  };
}

function contacto(ctx) {
  const group = new Group();
  const grid = [];
  const size = 14, step = 0.7;
  for (let x = -size; x <= size; x += step) grid.push(x, 0, -size, x, 0, size, -size, 0, x, size, 0, x);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(grid), 3));
  const floor = new LineSegments(geo, new LineBasicMaterial({ color: PALETTE.blue, transparent: true, opacity: 0.22 }));
  floor.position.y = -1.6;
  const beacon = points(new Float32Array([0, 0, 0]), PALETTE.cyan, 1.6, ctx.glow);
  group.add(floor, beacon);
  return { group, update(t) { beacon.material.size = 1.4 + Math.sin(t * 2) * 0.3; } };
}

// El orden no importa: cada sección del HTML elige su escenario con data-stage.
export const STAGES = { hero, salud, servicios, stack, confianza, orbix, contacto };
