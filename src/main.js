import * as THREE from 'three';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import './style.css';

const $ = (id) => document.getElementById(id);
const video = $('cam');
const canvas = $('scene');
const statusEl = $('status');
const hintEl = $('hint');
const countEl = $('count');
const fpsEl = $('fps');
const errorEl = $('error');
const startBtn = $('startBtn');

/* ---------- Cena 3D ---------- */
const renderer = new THREE.WebGLRenderer({
  canvas, alpha: true, antialias: true, powerPreference: 'high-performance'
});
let pixelRatio = Math.min(devicePixelRatio, 1.5);
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
camera.position.set(0, 0, 10);

scene.add(new THREE.HemisphereLight(0xdff3ff, 0x203038, 1.5));
const key = new THREE.DirectionalLight(0xffffff, 2.4);
key.position.set(-4, 6, 8);
scene.add(key);
const rim = new THREE.DirectionalLight(0x8de0bd, 1.6);
rim.position.set(5, -3, 4);
scene.add(rim);
const fill = new THREE.PointLight(0x79c7ff, 12, 20);
fill.position.set(3, 4, 6);
scene.add(fill);

/* ---------- Formas ---------- */
// Todas medem 1 de lado ou de diâmetro, para o tamanho sair da mão.
const SHAPE_DEFS = {
  box: { geo: new THREE.BoxGeometry(1, 1, 1), edge: 12 },
  pyramid: { geo: new THREE.ConeGeometry(0.75, 1.05, 4), edge: 12 },
  sphere: { geo: new THREE.SphereGeometry(0.5, 16, 12), edge: 1 },
  cylinder: { geo: new THREE.CylinderGeometry(0.5, 0.5, 1, 24, 1), edge: 20 },
  octa: { geo: new THREE.OctahedronGeometry(0.6), edge: 12 }
};
for (const def of Object.values(SHAPE_DEFS)) {
  def.edges = new THREE.EdgesGeometry(def.geo, def.edge);
}

const EDGE_MAT = new THREE.LineBasicMaterial({
  color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false
});

const PALETTE = [0x8de0bd, 0x79c7ff, 0xffd27a, 0xff9c8a, 0xc7a6ff, 0x9ef0d4];
const CUBE_LIMIT = 60;
const cubes = [];
let currentShape = 'box';

function pickColor() {
  return PALETTE[Math.floor(Math.random() * PALETTE.length)];
}

function applyShape(cube, shapeKey) {
  const def = SHAPE_DEFS[shapeKey];
  if (!def) return;
  cube.geometry = def.geo;
  const lines = cube.children[0];
  if (lines) lines.geometry = def.edges;
  cube.userData.shape = shapeKey;
}

function spawnCube(position, size) {
  const color = pickColor();
  const material = new THREE.MeshStandardMaterial({
    color, roughness: 0.26, metalness: 0.28,
    emissive: color, emissiveIntensity: 0.12
  });
  const def = SHAPE_DEFS[currentShape];
  const cube = new THREE.Mesh(def.geo, material);
  cube.add(new THREE.LineSegments(def.edges, EDGE_MAT));

  cube.position.copy(position);
  cube.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
  cube.scale.setScalar(0.01);
  cube.userData = {
    base: position.clone(),
    phase: Math.random() * Math.PI * 2,
    size,
    pop: 0,
    held: true,
    shape: currentShape,
    spin: new THREE.Vector3(
      (Math.random() - 0.5) * 0.5,
      (Math.random() - 0.5) * 0.5,
      (Math.random() - 0.5) * 0.5
    )
  };
  scene.add(cube);
  cubes.push(cube);
  countEl.textContent = String(cubes.length);

  if (cubes.length > CUBE_LIMIT) {
    // Nunca apaga um objeto que está na mão.
    const idx = cubes.findIndex((c) => !c.userData.held);
    if (idx >= 0) {
      const old = cubes.splice(idx, 1)[0];
      scene.remove(old);
      old.material.dispose(); // geometria e linhas são compartilhadas
    }
  }
  return cube;
}

// Botões de forma: mudam o objeto na mão na hora.
const shapeBtns = [...document.querySelectorAll('.shape')];
for (const btn of shapeBtns) {
  btn.addEventListener('click', () => {
    currentShape = btn.dataset.shape;
    for (const b of shapeBtns) b.classList.toggle('on', b === btn);
    for (const cube of cubes) {
      if (cube.userData.held) applyShape(cube, currentShape);
    }
  });
}

function layout() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', layout);
layout();

/* ---------- Mapa: ponto do vídeo -> mundo ---------- */
const Z_PLANE = 0.8;
let halfH = 1;
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const bestA = new THREE.Vector3();
const bestB = new THREE.Vector3();
const tmpTarget = new THREE.Vector3();

// O vídeo usa object-fit: cover e é espelhado no CSS.
// O enquadramento muda pouco, então fica em cache para poupar contas por quadro.
const frameCache = { vw: 0, vh: 0, w: 0, h: 0, dw: 0, dh: 0, ox: 0, oy: 0 };

function fitVideo() {
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const w = innerWidth;
  const h = innerHeight;
  const c = frameCache;
  if (c.vw === vw && c.vh === vh && c.w === w && c.h === h) return c;
  const scale = Math.max(w / vw, h / vh);
  c.vw = vw; c.vh = vh; c.w = w; c.h = h;
  c.dw = vw * scale; c.dh = vh * scale;
  c.ox = (w - c.dw) / 2; c.oy = (h - c.dh) / 2;
  return c;
}

function videoToWorld(nx, ny, out) {
  const c = fitVideo();
  const sx = c.ox + (1 - nx) * c.dw; // espelhado na horizontal
  const sy = c.oy + ny * c.dh;
  const halfW = halfH * camera.aspect;
  return out.set(
    (sx / c.w) * 2 * halfW - halfW,
    -((sy / c.h) * 2 * halfH - halfH),
    Z_PLANE
  );
}

function updateProjection() {
  halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z - Z_PLANE);
}

/* ---------- Leitor de mão ---------- */
let landmarker = null;

async function createLandmarker() {
  const fileset = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
  const options = {
    baseOptions: {
      modelAssetPath: '/hand_landmarker.task',
      delegate: 'GPU'
    },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5
  };
  try {
    return await HandLandmarker.createFromOptions(fileset, options);
  } catch {
    // Sem GPU: tenta a CPU.
    options.baseOptions.delegate = 'CPU';
    return await HandLandmarker.createFromOptions(fileset, options);
  }
}

/* ---------- Estado ---------- */
let running = false;
// id da mão ("Left"/"Right") -> { obj, target, vel, size, lastSeen }
const hands = new Map();
const HAND_LOST_MS = 300;

async function start() {
  startBtn.disabled = true;
  errorEl.textContent = '';
  statusEl.textContent = 'PEDINDO ACESSO À CÂMERA...';

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      // 960x540 é mais leve para o leitor de mão e o vídeo continua nítido.
      video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 540 } },
      audio: false
    });
    video.srcObject = stream;
    await video.play();
  } catch (err) {
    startBtn.disabled = false;
    errorEl.textContent = 'Não foi possível abrir a câmera. Verifique a permissão do navegador e tente de novo.';
    statusEl.textContent = 'CÂMERA INDISPONÍVEL';
    console.error(err);
    return;
  }

  statusEl.textContent = 'CARREGANDO LEITOR DE MÃO...';
  try {
    landmarker ??= await createLandmarker();
  } catch (err) {
    startBtn.disabled = false;
    errorEl.textContent = 'Falha ao carregar o leitor de mão.';
    statusEl.textContent = 'LEITOR COM ERRO';
    console.error(err);
    return;
  }

  $('start').classList.add('hidden');
  statusEl.textContent = 'PRONTO — LEVANTE A MÃO';
  statusEl.classList.add('ok');
  running = true;
  last = performance.now();
  requestAnimationFrame(loop);
}

// Pontas dos dedos: polegar 4, indicador 8, médio 12, anelar 16, mindinho 20.
const TIP_PAIRS = [[4, 8], [8, 12], [12, 16], [16, 20], [4, 20], [4, 12]];
const MIN_SIZE = 0.24;
const MAX_SIZE = 2.4;

// Acha o par de pontas mais distante. O tamanho é essa distância e o centro
// do objeto é o meio entre as duas pontas.
function measureHand(hand, centerOut) {
  let best = -1;
  for (const [a, b] of TIP_PAIRS) {
    videoToWorld(hand[a].x, hand[a].y, tmpA);
    videoToWorld(hand[b].x, hand[b].y, tmpB);
    const d = tmpA.distanceToSquared(tmpB);
    if (d > best) {
      best = d;
      bestA.copy(tmpA);
      bestB.copy(tmpB);
    }
  }
  centerOut.copy(bestA).add(bestB).multiplyScalar(0.5);
  return THREE.MathUtils.clamp(Math.sqrt(best), MIN_SIZE, MAX_SIZE);
}

function detect(now) {
  if (!landmarker || video.readyState < 2) return;

  const nowTime = performance.now();
  let result;
  try {
    result = landmarker.detectForVideo(video, now);
  } catch (err) {
    console.error(err);
    return;
  }

  const seen = new Set();
  const count = result.landmarks.length;

  for (let i = 0; i < count; i++) {
    const hand = result.landmarks[i];
    const size = measureHand(hand, tmpTarget);

    // "Left"/"Right" dão identidade estável, mesmo quando a mão se move.
    const id = result.handednesses?.[i]?.[0]?.categoryName || `h${i}`;
    seen.add(id);

    const entry = hands.get(id);
    if (entry) {
      const dtSafe = Math.max((nowTime - entry.lastSeen) / 1000, 1 / 240);
      // Velocidade estimada da mão, usada para prever a posição e tirar o atraso.
      tmpA.copy(tmpTarget).sub(entry.target).divideScalar(dtSafe);
      tmpA.x = THREE.MathUtils.clamp(tmpA.x, -6, 6);
      tmpA.y = THREE.MathUtils.clamp(tmpA.y, -6, 6);
      entry.vel.lerp(tmpA, 0.45);
      entry.target.copy(tmpTarget);
      entry.size = size;
      entry.lastSeen = nowTime;
    } else {
      hands.set(id, {
        obj: spawnCube(tmpTarget, size),
        target: tmpTarget.clone(),
        vel: new THREE.Vector3(),
        size,
        lastSeen: nowTime
      });
    }
  }

  // Mão sumiu: solta o objeto no lugar onde ele estava.
  for (const [id, entry] of hands) {
    if (seen.has(id)) continue;
    if (nowTime - entry.lastSeen > HAND_LOST_MS) {
      entry.obj.userData.held = false;
      entry.obj.userData.base.copy(entry.obj.position);
      hands.delete(id);
    }
  }

  if (count > 0) {
    hintEl.textContent = 'NA MÃO — MOVA A MÃO';
    hintEl.classList.add('live');
  } else {
    hintEl.textContent = 'MOSTRE A MÃO PARA A CÂMERA';
    hintEl.classList.remove('live');
  }
}

/* ---------- Animação ---------- */
let elapsed = 0;
let last = performance.now();
let frames = 0;
let fpsTime = 0;
let fpsSmooth = 60;
let adaptChecks = 0;

const predicted = new THREE.Vector3();

function loop(now) {
  if (!running) return;
  requestAnimationFrame(loop);

  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  elapsed += dt;

  detect(now);

  // Medidor de FPS.
  frames++;
  fpsTime += dt;
  if (fpsTime >= 0.5) {
    fpsSmooth = frames / fpsTime;
    fpsEl.textContent = String(Math.round(fpsSmooth));
    frames = 0;
    fpsTime = 0;

    // Baixa a resolução interna se o aparelho estiver lento.
    if (adaptChecks < 2 && elapsed > 2 && fpsSmooth < 48 && pixelRatio > 1) {
      pixelRatio = adaptChecks === 0 ? 1.25 : 1;
      renderer.setPixelRatio(Math.max(1, pixelRatio));
      layout();
      adaptChecks++;
    }
  }

  // Objeto na mão: previsão de velocidade + suavização curta = movimento liso.
  const follow = 1 - Math.exp(-22 * dt);
  for (const entry of hands.values()) {
    predicted.copy(entry.target).addScaledVector(entry.vel, 0.045);
    entry.obj.position.lerp(predicted, follow);
    entry.obj.userData.size = THREE.MathUtils.damp(
      entry.obj.userData.size, entry.size, 10, dt
    );
  }

  for (const cube of cubes) {
    const u = cube.userData;

    if (u.held) {
      // Giro bem devagar quando está na mão, para não parecer tremor.
      cube.rotation.y += dt * 0.35;
      cube.rotation.x += dt * 0.12;
    } else {
      cube.rotation.x += u.spin.x * dt;
      cube.rotation.y += u.spin.y * dt;
      cube.rotation.z += u.spin.z * dt;
      cube.position.y = u.base.y + Math.sin(elapsed * 1.3 + u.phase) * 0.09;
    }

    u.pop = Math.min(1, u.pop + dt * 6);
    cube.scale.setScalar(u.size * (0.2 + 0.8 * u.pop));
  }

  renderer.render(scene, camera);
}

updateProjection();
startBtn.addEventListener('click', start);
