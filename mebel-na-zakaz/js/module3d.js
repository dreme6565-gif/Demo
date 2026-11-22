/* 3D-шкафчик (ревизия 01): facade-module-v3.glb, 28 деталей.
   Сборка по группам: корпус → наполнение → столешница → фасады. Один контекст WebGL. */
import * as THREE from 'three';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
// Индивидуальные отрезки сборки групп (доли общего прогресса)
const SPAN = { case: [0, .58], inside: [.07, .65], top: [.10, .72], 'door-l': [.23, .84], 'door-c': [.32, .94], 'door-r': [.42, 1] };
const CAM = {
  d: { az: [20, 12], r: [5.15, 4.50], y: 1.35 },
  m: { az: [16, 11], r: [5.30, 4.60], y: 1.35 }
};

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(0,0,0,1)'); grd.addColorStop(.55, 'rgba(0,0,0,.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function createModule(canvas, host, startProgress = 0, startMobile = false) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .45;
  const camera = new THREE.PerspectiveCamera(46, 1, .1, 50);
  const target = new THREE.Vector3(0, .04, 0);

  // Тёплый ключ сверху слева, мягкий рассеянный, лёгкий контровой
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x2a1d12, .55));
  const key = new THREE.DirectionalLight(0xffe2bd, 2.4);
  key.position.set(-2.4, 3.2, 3.0);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd29a, .7);
  rim.position.set(2.6, 1.6, -2.4);
  scene.add(rim);

  const gltf = await new GLTFLoader().loadAsync('img/revision-01/assembly/facade-module-v3.glb');
  const root = gltf.scene;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const parts = [];
  root.traverse((o) => {
    if (o.isMesh) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m[k]) { m[k].anisotropy = maxAniso; m[k].needsUpdate = true; }
    }
    const ex = o.userData || {};
    if (ex.explosionDelta) {
      const d = ex.explosionDelta;
      parts.push({ o, base: o.position.clone(), delta: new THREE.Vector3(d[0], d[1], d[2]), span: SPAN[ex.assemblyGroup] || [0, 1] });
    }
  });
  scene.add(root);

  // Контактная тень под собранным шкафом
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(size.x * 1.35, size.z * 2.6),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: .28, depthWrite: false, toneMapped: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, box.min.y + .002, (box.min.z + box.max.z) / 2 + .05);
  scene.add(shadow);

  let w = 0, h = 0, visible = true, dirty = true, raf = 0, last = 0;
  const st = { cur: startProgress, goal: startProgress, mobile: startMobile };

  function resize() {
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    if (r.width === w && r.height === h) return;
    w = r.width; h = r.height;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, st.mobile ? 2 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Узкий кадр: отодвигаем камеру, чтобы шкаф с разлётом помещался в безопасные поля
    camera.updateProjectionMatrix();
    dirty = true; kick();
  }
  new ResizeObserver(resize).observe(host);

  function apply(a) {
    for (const p of parts) {
      const t = (a - p.span[0]) / (p.span[1] - p.span[0]);
      const rest = 1 - ss(t);                           // доля оставшегося разлёта
      p.o.position.copy(p.base).addScaledVector(p.delta, rest);
    }
    shadow.material.opacity = .28 * lerp(.45, 1, ss(a));
    const c = CAM[st.mobile ? 'm' : 'd'], e = ss(a);
    const az = THREE.MathUtils.degToRad(lerp(c.az[0], c.az[1], e));
    // запас по ширине кадра: в узком окне камера чуть дальше
    const aspectFix = Math.max(1, .95 / Math.max(.5, camera.aspect));
    const rad = lerp(c.r[0], c.r[1], e) * aspectFix;
    camera.position.set(Math.sin(az) * rad, c.y, Math.cos(az) * rad);
    camera.lookAt(target);
  }
  function draw(now) {
    raf = 0;
    if (!visible) return;
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    if (st.goal === 0 && st.cur !== 0) st.cur = 0;      // вернулись за границу — сразу исходный разлёт
    else if (st.cur !== st.goal) {
      st.cur += (st.goal - st.cur) * (1 - Math.exp(-dt / .12));
      if (Math.abs(st.goal - st.cur) < .0008) st.cur = st.goal;
      dirty = true;
    }
    if (dirty) { apply(st.cur); renderer.render(scene, camera); dirty = false; }
    if (st.cur !== st.goal) kick(); else last = 0;
  }
  function kick() { if (!raf && visible) raf = requestAnimationFrame(draw); }

  resize();
  apply(st.cur);
  return {
    setTarget(a, mobile) {
      if (mobile !== st.mobile) { st.mobile = mobile; w = 0; resize(); }
      if (a === st.goal && !dirty) return;
      st.goal = a; dirty = true; kick();
    },
    setVisible(v) { visible = v; if (v) { dirty = true; kick(); } }
  };
}
