import * as THREE from 'three';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import './style.css';

const $ = (id) => document.getElementById(id);
const video = $('cam');
const canvas = $('scene');
const statusEl = $('status');
const hintEl = $('hint');
const countEl = $('count');
const errorEl = $('error');
const startBtn = $('startBtn');

/* ---------- Cena 3D ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 60);
camera.position.set(0, 0, 10);

scene.add(new THREE.HemisphereLight(0xdff3ff, 0x203038, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(-4, 6, 8);
scene.add(key);
const rim = new THREE.DirectionalLight(0x8de0bd, 1.4);
rim.position.set(5, -3, 4);
scene.add(rim);

const PALETTE = [0x8de0bd, 0x79c7ff, 0xffd27a, 0xff9c8a, 0xc7a6ff, 0x9ef0d4];
const CUBE_LIMIT = 60;
const cubes = [];

function pickColor() {
  return PALETTE[Math.floor(Math.random() * PALETTE.length)];
}

// Cria um cubo na posição dada. `size` vem do tamanho da mão na imagem.
function spawnCube(position, size = 1) {
  const color = pickColor();
  const material = new THREE.MeshStandardMaterial({
    color, roughness: 0.32, metalness: 0.18,
    emissive: color, emissiveIntensity: 0.14
  });
  const cube = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);

  cube.position.copy(position);
  cube.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
  cube.scale.setScalar(0.01);
  cube.userData = {
    base: position.clone(),
    phase: Math.random() * Math.PI * 2,
    size,
    pop: 0,
    held: true,
    spin: new THREE.Vector3(
      (Math.random() - 0.5) * 0.9,
      (Math.random() - 0.5) * 0.9,
      (Math.random() - 0.5) * 0.9
    )
  };
  scene.add(cube);
  cubes.push(cube);
  countEl.textContent = String(cubes.length);

  if (cubes.length > CUBE_LIMIT) {
    // Nunca apaga um cubo que está na mão.
    const idx = cubes.findIndex((c) => !c.userData.held);
    if (idx >= 0) {
      const old = cubes.splice(idx, 1)[0];
      scene.remove(old);
      old.geometry.dispose();
      old.material.dispose();
    }
  }
  return cube;
}

function layout() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', layout);
layout();

/* ---------- Mapa: pixel da tela -> mundo ---------- */
// O vídeo usa object-fit: cover e é espelhado no CSS.
function screenFromVideoPoint(nx, ny) {
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const scale = Math.max(innerWidth / vw, innerHeight / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  const ox = (innerWidth - dw) / 2;
  const oy = (innerHeight - dh) / 2;
  return {
    x: ox + (1 - nx) * dw, // espelhado na horizontal
    y: oy + ny * dh
  };
}

function worldFromScreen(x, y, z = 0) {
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z - z);
  const halfW = halfH * camera.aspect;
  return new THREE.Vector3(
    (x / innerWidth) * 2 * halfW - halfW,
    -((y / innerHeight) * 2 * halfH - halfH),
    z
  );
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

/* ---------- Estado da câmera e das mãos ---------- */
let running = false;
// id da mão ("Left"/"Right") -> { cube, target, lastSeen }
const hands = new Map();

// Mão vira "sumida" depois de 300 ms sem detecção.
const HAND_LOST_MS = 300;

async function start() {
  startBtn.disabled = true;
  errorEl.textContent = '';
  statusEl.textContent = 'PEDINDO ACESSO À CÂMERA...';

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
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
  requestAnimationFrame(loop);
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
  result.landmarks.forEach((hand, i) => {
    // Palma = média do pulso (0) com a base do dedo médio (9).
    const palm = {
      x: (hand[0].x + hand[9].x) / 2,
      y: (hand[0].y + hand[9].y) / 2
    };
    // Tamanho da mão na imagem: mão perto cresce, mão longe encolhe.
    const span = Math.hypot(hand[0].x - hand[9].x, hand[0].y - hand[9].y);
    const size = THREE.MathUtils.clamp(span * 4.5, 0.45, 1.7);

    // "Left"/"Right" dão identidade estável, mesmo quando a mão se move.
    const id = result.handednesses?.[i]?.[0]?.categoryName || `h${i}`;
    seen.add(id);

    const p = screenFromVideoPoint(palm.x, palm.y);
    const target = worldFromScreen(p.x, p.y, 0.8);

    const entry = hands.get(id);
    if (entry) {
      entry.target.copy(target);
      entry.size = size;
      entry.lastSeen = nowTime;
    } else {
      hands.set(id, { cube: spawnCube(target, size), target, size, lastSeen: nowTime });
    }
  });

  // Mão sumiu: solta o cubo no lugar onde ele estava.
  for (const [id, entry] of hands) {
    if (seen.has(id)) continue;
    if (nowTime - entry.lastSeen > HAND_LOST_MS) {
      entry.cube.userData.held = false;
      entry.cube.userData.base.copy(entry.cube.position);
      hands.delete(id);
    }
  }

  if (seen.size) {
    hintEl.textContent = 'CUBO NA MÃO — MOVA A MÃO';
    hintEl.classList.add('live');
  } else {
    hintEl.textContent = 'MOSTRE A MÃO PARA A CÂMERA';
    hintEl.classList.remove('live');
  }
}

/* ---------- Animação ---------- */
let elapsed = 0;
let last = performance.now();

function loop(now) {
  if (!running) return;
  requestAnimationFrame(loop);

  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  elapsed += dt;

  detect(now);

  // Cubos na mão seguem a palma com suavização.
  const follow = 1 - Math.exp(-14 * dt);
  for (const entry of hands.values()) {
    entry.cube.position.lerp(entry.target, follow);
    entry.cube.userData.size = THREE.MathUtils.lerp(
      entry.cube.userData.size, entry.size, 1 - Math.exp(-8 * dt)
    );
  }

  for (const cube of cubes) {
    const u = cube.userData;
    cube.rotation.x += u.spin.x * dt;
    cube.rotation.y += u.spin.y * dt;
    cube.rotation.z += u.spin.z * dt;

    // Cubo solto balança devagar no ar.
    if (!u.held) cube.position.y = u.base.y + Math.sin(elapsed * 1.3 + u.phase) * 0.09;

    u.pop = Math.min(1, u.pop + dt * 5);
    cube.scale.setScalar(u.size * (0.15 + 0.85 * u.pop));
  }

  renderer.render(scene, camera);
}

startBtn.addEventListener('click', start);
