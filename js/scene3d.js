// ==========================================
// THREE.JS 3D SCENE & RENDER ENGINE
// ==========================================
let scene, camera, renderer, controls;
let raycaster = new THREE.Raycaster();
let mouse = new THREE.Vector2();
let interactiveMeshes = [];
let hoverableMeshes = [];
let flyingCards = [];

const ZONE_COORDS = {
  playerDeck: new THREE.Vector3(6.8, 0.4, 4.3),
  cpuDeck: new THREE.Vector3(-6.8, 0.4, -4.3),
  playerConcerto: new THREE.Vector3(-6.8, 0.4, 1.5),
  cpuConcerto: new THREE.Vector3(6.8, 0.4, -1.5),
  playerTrash: new THREE.Vector3(6.8, 0.4, 1.5),
  cpuTrash: new THREE.Vector3(-6.8, 0.4, -1.5),
  playerHand: new THREE.Vector3(0, 1.8, 7.6),
  cpuHand: new THREE.Vector3(0, 2.2, -7.6),
  playerArena: new THREE.Vector3(0, 0.2, 1.15),
  cpuArena: new THREE.Vector3(0, 0.2, -1.15)
};

let sceneMeshes = {
  playerChars: { leader: null, back1: null, back2: null },
  cpuChars: { leader: null, back1: null, back2: null },
  playerAction: null,
  cpuAction: null,
  playerDeck: null,
  cpuDeck: null,
  playerTrash: null,
  cpuTrash: null,
  playerConcerto: null,
  cpuConcerto: null,
  playerCharDeck: null,
  cpuCharDeck: null,
  particles: null
};

let cameraTargetPos = new THREE.Vector3(0, 14.0, 15.0);
let cameraLookAtTarget = new THREE.Vector3(0, 0, 1.0);
let sharedCardBackTexture = null;
let sharedLeaderCardBackTexture = null;

function init3D() {
  const container = document.getElementById('canvas-container');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05080f);
  scene.fog = new THREE.FogExp2(0x05080f, 0.02);

  camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.copy(cameraTargetPos);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI / 2.15;
  controls.minDistance = 6;
  controls.maxDistance = 28;
  controls.target.copy(cameraLookAtTarget);

  sharedCardBackTexture = createCardBackTexture();
  sharedLeaderCardBackTexture = createLeaderCardBackTexture();

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.65);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
  dirLight.position.set(8, 18, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  scene.add(dirLight);

  const goldPoint = new THREE.PointLight(0xf3c669, 0.9, 18);
  goldPoint.position.set(0, 4, 0);
  scene.add(goldPoint);

  const cyanPoint = new THREE.PointLight(0x38bdf8, 0.65, 22);
  cyanPoint.position.set(0, 5, 8);
  scene.add(cyanPoint);

  build3DBoard();
  buildAmbientParticles();

  window.addEventListener('resize', onWindowResize);
  renderer.domElement.addEventListener('pointerdown', onCanvasClick);
  renderer.domElement.addEventListener('pointermove', onCanvasPointerMove);

  animate3D();
}

function createZoneLabelPlane(text, colorHex, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(10, 15, 26, 0.65)';
  ctx.fillRect(0, 0, 256, 320);

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 308);

  ctx.fillStyle = colorHex;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 128, 170);

  const tex = new THREE.CanvasTexture(canvas);
  const geo = new THREE.PlaneGeometry(w, h);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function build3DBoard() {
  // Main Table Surface
  const tableGeo = new THREE.BoxGeometry(24, 0.5, 16);
  const tableMat = new THREE.MeshStandardMaterial({
    color: 0x0e1522,
    roughness: 0.4,
    metalness: 0.3
  });
  const tableMesh = new THREE.Mesh(tableGeo, tableMat);
  tableMesh.position.y = -0.25;
  tableMesh.receiveShadow = true;
  scene.add(tableMesh);

  // Glowing Grid Lines
  const gridHelper = new THREE.GridHelper(24, 24, 0x38bdf8, 0x1e293b);
  gridHelper.position.y = 0.01;
  gridHelper.material.opacity = 0.25;
  gridHelper.material.transparent = true;
  scene.add(gridHelper);

  // Center Battle Arena Ring
  const arenaRingGeo = new THREE.RingGeometry(2.3, 2.45, 48);
  const arenaRingMat = new THREE.MeshBasicMaterial({ color: 0xf3c669, side: THREE.DoubleSide, transparent: true, opacity: 0.65 });
  const arenaRing = new THREE.Mesh(arenaRingGeo, arenaRingMat);
  arenaRing.rotation.x = -Math.PI / 2;
  arenaRing.position.y = 0.02;
  scene.add(arenaRing);

  const innerDiscGeo = new THREE.CircleGeometry(2.3, 48);
  const innerDiscMat = new THREE.MeshStandardMaterial({ color: 0x121b2b, roughness: 0.3, metalness: 0.5 });
  const innerDisc = new THREE.Mesh(innerDiscGeo, innerDiscMat);
  innerDisc.rotation.x = -Math.PI / 2;
  innerDisc.position.y = 0.015;
  innerDisc.receiveShadow = true;
  scene.add(innerDisc);

  // Character & Action Slot Frames
  const slotPositions = [
    { x: -3.1, z: 4.6, w: 1.85, h: 2.55, color: 0x2a374a },
    { x: 0,    z: 4.1, w: 2.05, h: 2.75, color: 0xf3c669 },
    { x: 3.1,  z: 4.6, w: 1.85, h: 2.55, color: 0x2a374a },
    { x: -3.1, z: -4.6, w: 1.85, h: 2.55, color: 0x2a374a },
    { x: 0,    z: -4.1, w: 2.05, h: 2.75, color: 0xf3c669 },
    { x: 3.1,  z: -4.6, w: 1.85, h: 2.55, color: 0x2a374a },
    { x: 0, z: 1.15, w: 1.7, h: 2.3, color: 0x38bdf8 },
    { x: 0, z: -1.15, w: 1.7, h: 2.3, color: 0xf87171 }
  ];

  slotPositions.forEach(s => {
    const frameGeo = new THREE.PlaneGeometry(s.w, s.h);
    const frameMat = new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.18, side: THREE.DoubleSide });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.rotation.x = -Math.PI / 2;
    frameMesh.position.set(s.x, 0.02, s.z);
    scene.add(frameMesh);

    const edges = new THREE.EdgesGeometry(frameGeo);
    const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: s.color }));
    line.rotation.x = -Math.PI / 2;
    line.position.set(s.x, 0.025, s.z);
    scene.add(line);
  });

  // Zones
  const pCharDeckBase = createZoneLabelPlane("キャラデッキ", "#818cf8", 1.75, 2.35);
  pCharDeckBase.position.set(-6.8, 0.02, 4.3);
  scene.add(pCharDeckBase);

  const pConcertoBase = createZoneLabelPlane("協奏エリア", "#38bdf8", 1.75, 2.35);
  pConcertoBase.position.set(-6.8, 0.02, 1.5);
  pConcertoBase.userData = { type: 'concertoZone', hoverType: 'concerto', owner: 'player', label: 'あなたの協奏エリア' };
  interactiveMeshes.push(pConcertoBase);
  hoverableMeshes.push(pConcertoBase);
  scene.add(pConcertoBase);

  const pDeckBase = createZoneLabelPlane("山札", "#94a3b8", 1.75, 2.35);
  pDeckBase.position.set(6.8, 0.02, 4.3);
  pDeckBase.userData = { type: 'deckZone', hoverType: 'deck', owner: 'player', label: 'あなたの山札' };
  interactiveMeshes.push(pDeckBase);
  hoverableMeshes.push(pDeckBase);
  scene.add(pDeckBase);

  const pTrashBase = createZoneLabelPlane("トラッシュ", "#f87171", 1.75, 2.35);
  pTrashBase.position.set(6.8, 0.02, 1.5);
  pTrashBase.userData = { type: 'trashZone', hoverType: 'trash', owner: 'player', label: 'あなたのトラッシュ' };
  interactiveMeshes.push(pTrashBase);
  hoverableMeshes.push(pTrashBase);
  scene.add(pTrashBase);

  const cCharDeckBase = createZoneLabelPlane("CPU キャラ", "#818cf8", 1.75, 2.35);
  cCharDeckBase.position.set(6.8, 0.02, -4.3);
  cCharDeckBase.rotation.z = Math.PI;
  scene.add(cCharDeckBase);

  const cConcertoBase = createZoneLabelPlane("CPU 協奏", "#38bdf8", 1.75, 2.35);
  cConcertoBase.position.set(6.8, 0.02, -1.5);
  cConcertoBase.rotation.z = Math.PI;
  cConcertoBase.userData = { type: 'concertoZone', hoverType: 'concerto', owner: 'cpu', label: 'CPUの協奏エリア' };
  interactiveMeshes.push(cConcertoBase);
  hoverableMeshes.push(cConcertoBase);
  scene.add(cConcertoBase);

  const cDeckBase = createZoneLabelPlane("CPU 山札", "#94a3b8", 1.75, 2.35);
  cDeckBase.position.set(-6.8, 0.02, -4.3);
  cDeckBase.rotation.z = Math.PI;
  cDeckBase.userData = { type: 'deckZone', hoverType: 'deck', owner: 'cpu', label: 'CPUの山札' };
  interactiveMeshes.push(cDeckBase);
  hoverableMeshes.push(cDeckBase);
  scene.add(cDeckBase);

  const cTrashBase = createZoneLabelPlane("CPU トラッシュ", "#f87171", 1.75, 2.35);
  cTrashBase.position.set(-6.8, 0.02, -1.5);
  cTrashBase.rotation.z = Math.PI;
  cTrashBase.userData = { type: 'trashZone', hoverType: 'trash', owner: 'cpu', label: 'CPUのトラッシュ' };
  interactiveMeshes.push(cTrashBase);
  hoverableMeshes.push(cTrashBase);
  scene.add(cTrashBase);

  // 3D Card Stacks
  sceneMeshes.playerCharDeck = createDeckStackMesh(-6.8, 4.3, sharedLeaderCardBackTexture);
  sceneMeshes.playerCharDeck.userData = { type: 'charDeck', owner: 'player' };
  interactiveMeshes.push(sceneMeshes.playerCharDeck);

  sceneMeshes.playerConcerto = createDeckStackMesh(-6.8, 1.5, sharedCardBackTexture);
  sceneMeshes.playerConcerto.userData = { type: 'concertoZone', hoverType: 'concerto', owner: 'player', label: 'あなたの協奏エリア' };
  interactiveMeshes.push(sceneMeshes.playerConcerto);
  hoverableMeshes.push(sceneMeshes.playerConcerto);

  sceneMeshes.playerDeck = createDeckStackMesh(6.8, 4.3, sharedCardBackTexture);
  sceneMeshes.playerDeck.userData = { type: 'deckZone', hoverType: 'deck', owner: 'player', label: 'あなたの山札' };
  interactiveMeshes.push(sceneMeshes.playerDeck);
  hoverableMeshes.push(sceneMeshes.playerDeck);

  sceneMeshes.playerTrash = createDeckStackMesh(6.8, 1.5, sharedCardBackTexture);
  sceneMeshes.playerTrash.userData = { type: 'trashZone', hoverType: 'trash', owner: 'player', label: 'あなたのトラッシュ' };
  interactiveMeshes.push(sceneMeshes.playerTrash);
  hoverableMeshes.push(sceneMeshes.playerTrash);

  sceneMeshes.cpuCharDeck = createDeckStackMesh(6.8, -4.3, sharedLeaderCardBackTexture);
  sceneMeshes.cpuCharDeck.userData = { type: 'charDeck', owner: 'cpu' };
  interactiveMeshes.push(sceneMeshes.cpuCharDeck);

  sceneMeshes.cpuConcerto = createDeckStackMesh(6.8, -1.5, sharedCardBackTexture);
  sceneMeshes.cpuConcerto.userData = { type: 'concertoZone', hoverType: 'concerto', owner: 'cpu', label: 'CPUの協奏エリア' };
  interactiveMeshes.push(sceneMeshes.cpuConcerto);
  hoverableMeshes.push(sceneMeshes.cpuConcerto);

  sceneMeshes.cpuDeck = createDeckStackMesh(-6.8, -4.3, sharedCardBackTexture);
  sceneMeshes.cpuDeck.userData = { type: 'deckZone', hoverType: 'deck', owner: 'cpu', label: 'CPUの山札' };
  interactiveMeshes.push(sceneMeshes.cpuDeck);
  hoverableMeshes.push(sceneMeshes.cpuDeck);

  sceneMeshes.cpuTrash = createDeckStackMesh(-6.8, -1.5, sharedCardBackTexture);
  sceneMeshes.cpuTrash.userData = { type: 'trashZone', hoverType: 'trash', owner: 'cpu', label: 'CPUのトラッシュ' };
  interactiveMeshes.push(sceneMeshes.cpuTrash);
  hoverableMeshes.push(sceneMeshes.cpuTrash);
}

function createDeckStackMesh(x, z, topTex = sharedCardBackTexture) {
  const geo = new THREE.BoxGeometry(1.5, 0.4, 2.1);
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.6 });
  const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.4 });
  const mats = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];

  const mesh = new THREE.Mesh(geo, mats);
  mesh.position.set(x, 0.2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function createCardBackTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 356;
  const ctx = canvas.getContext('2d');

  const baseGrad = ctx.createLinearGradient(0, 0, 256, 356);
  baseGrad.addColorStop(0, '#2a2a2d');
  baseGrad.addColorStop(0.5, '#1b1b1e');
  baseGrad.addColorStop(1, '#121215');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 356);

  const whiteGrad = ctx.createLinearGradient(0, 0, 0, 356);
  whiteGrad.addColorStop(0, '#e5e7eb');
  whiteGrad.addColorStop(0.5, '#ffffff');
  whiteGrad.addColorStop(1, '#d1d5db');
  ctx.fillStyle = whiteGrad;
  ctx.fillRect(92, 0, 72, 356);

  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 5;
  for (let i = -140; i < 140; i += 24) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(190, i + 190);
    ctx.stroke();
  }

  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(132, 0);
  ctx.lineTo(0, 195);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#52525b';
  ctx.lineWidth = 4;
  for (let offset = -80; offset <= 110; offset += 24) {
    ctx.beginPath();
    ctx.moveTo(offset - 60, 0);
    ctx.lineTo(offset + 90, 150);
    ctx.stroke();
  }

  ctx.fillStyle = '#141417';
  ctx.beginPath();
  ctx.moveTo(256, 225);
  ctx.quadraticCurveTo(165, 265, 115, 356);
  ctx.lineTo(256, 356);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#111113';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(256, 75);
  ctx.lineTo(0, 265);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 178);
  ctx.lineTo(256, 178);
  ctx.stroke();

  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 12);
  ctx.lineTo(128, 344);
  ctx.stroke();

  const drawMiniStar = (cx, cy, r) => {
    ctx.fillStyle = '#111113';
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx, cy, cx + r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy + r);
    ctx.quadraticCurveTo(cx, cy, cx - r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy - r);
    ctx.fill();
  };
  drawMiniStar(48, 178, 22);
  drawMiniStar(208, 178, 22);

  ctx.fillStyle = '#1c1c20';
  ctx.strokeStyle = '#111113';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 92);
  ctx.quadraticCurveTo(136, 168, 176, 178);
  ctx.quadraticCurveTo(136, 188, 128, 264);
  ctx.quadraticCurveTo(120, 188, 80, 178);
  ctx.quadraticCurveTo(120, 168, 128, 92);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(116, 46);
  ctx.lineTo(140, 46);
  ctx.lineTo(128, 68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.moveTo(122, 50);
  ctx.lineTo(134, 50);
  ctx.lineTo(128, 61);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('鳴潮', 128, 156);
  ctx.font = 'bold 34px serif';
  ctx.fillText('对決', 128, 198);

  ctx.strokeStyle = '#71717a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 365, 118, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  ctx.strokeStyle = '#52525b';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 340);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

function createLeaderCardBackTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 356;
  const ctx = canvas.getContext('2d');

  const bgGrad = ctx.createLinearGradient(0, 0, 256, 356);
  bgGrad.addColorStop(0, '#f7f1db');
  bgGrad.addColorStop(0.5, '#f2e8c9');
  bgGrad.addColorStop(1, '#e8dab4');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 256, 356);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 4;
  for (let i = -90; i < 120; i += 22) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.quadraticCurveTo(75, i + 45, 130, i + 135);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.moveTo(256, 225);
  ctx.quadraticCurveTo(165, 265, 118, 356);
  ctx.lineTo(256, 356);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#23201e';
  ctx.beginPath();
  ctx.moveTo(86, 118);
  ctx.lineTo(170, 12);
  ctx.lineTo(170, 344);
  ctx.lineTo(86, 344);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 252, 240, 0.85)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(256, 78);
  ctx.lineTo(0, 265);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 185, 125, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, 178);
  ctx.lineTo(246, 178);
  ctx.stroke();

  ctx.strokeStyle = '#c9a66b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(128, 12);
  ctx.lineTo(128, 344);
  ctx.stroke();

  const drawGoldStar = (cx, cy, r) => {
    ctx.fillStyle = '#f8f4e6';
    ctx.strokeStyle = '#d4b47c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx, cy, cx + r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy + r);
    ctx.quadraticCurveTo(cx, cy, cx - r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy - r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  drawGoldStar(46, 178, 22);
  drawGoldStar(210, 178, 22);

  ctx.fillStyle = '#faf6ea';
  ctx.strokeStyle = '#c9a66b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 92);
  ctx.quadraticCurveTo(136, 168, 176, 178);
  ctx.quadraticCurveTo(136, 188, 128, 264);
  ctx.quadraticCurveTo(120, 188, 80, 178);
  ctx.quadraticCurveTo(120, 168, 128, 92);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(201, 166, 107, 0.35)';
  ctx.lineWidth = 1;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 16) {
    ctx.beginPath();
    ctx.moveTo(128, 178);
    ctx.lineTo(128 + Math.cos(a) * 44, 178 + Math.sin(a) * 86);
    ctx.stroke();
  }

  ctx.fillStyle = '#faf6ea';
  ctx.strokeStyle = '#b99352';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(116, 46);
  ctx.lineTo(140, 46);
  ctx.lineTo(128, 68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#23201e';
  ctx.beginPath();
  ctx.moveTo(122, 50);
  ctx.lineTo(134, 50);
  ctx.lineTo(128, 61);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#18181b';
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('鳴潮', 128, 156);
  ctx.font = 'bold 34px serif';
  ctx.fillText('对決', 128, 198);

  ctx.strokeStyle = '#c9a66b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(128, 365, 118, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(128, 375, 118, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  ctx.strokeStyle = '#d8b77a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 346);

  ctx.strokeStyle = '#b8924d';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 232, 332);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

function createCardFrontTexture(card, isChar = false, isLeader = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 320, 440);
  if (isChar) {
    grad.addColorStop(0, '#312e81');
    grad.addColorStop(1, '#17153b');
  } else if (card.color === '赤') {
    grad.addColorStop(0, '#991b1b');
    grad.addColorStop(1, '#450a0a');
  } else if (card.color === '緑') {
    grad.addColorStop(0, '#166534');
    grad.addColorStop(1, '#052e16');
  } else {
    grad.addColorStop(0, '#1e40af');
    grad.addColorStop(1, '#172554');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 320, 440);

  ctx.strokeStyle = isLeader ? '#f3c669' : (isChar ? '#818cf8' : '#e2e8f0');
  ctx.lineWidth = isLeader ? 14 : 8;
  ctx.strokeRect(6, 6, 308, 428);

  if (isChar) {
    ctx.fillStyle = '#f3c669';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Lv.${card.level}`, 22, 46);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(card.name, 296, 46);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(card.code, 22, 76);

    if (isLeader) {
      ctx.fillStyle = '#f3c669';
      ctx.fillRect(20, 90, 280, 30);
      ctx.fillStyle = '#000000';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ LEADER (出撃中)', 160, 111);
    }

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(18, 135, 284, 275);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'left';
    const text = isLeader ? card.leaderSkill : card.skill;
    wrapCanvasText(ctx, text, 28, 168, 264, 26);

  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`[${card.color}]`, 22, 46);

    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'right';
    ctx.fillText(`コスト: ${card.cost}`, 296, 46);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(card.name, 22, 92);

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(20, 112, 280, 48);
    ctx.fillStyle = '#f3c669';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`速度: ${card.speed}`, 34, 144);
    ctx.fillStyle = '#f87171';
    ctx.textAlign = 'right';
    ctx.fillText(`威力: ${card.damage}`, 286, 144);

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(20, 175, 280, 235);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'left';
    wrapCanvasText(ctx, card.skill, 30, 208, 260, 26);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
  let line = '';
  for (let i = 0; i < text.length; i++) {
    const testLine = line + text[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && i > 0) {
      ctx.fillText(line, x, y);
      line = text[i];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, x, y);
}

function create3DCardMesh(card, isChar = false, isLeader = false, faceDown = false) {
  const w = isChar ? 1.75 : 1.55;
  const h = isChar ? 2.4 : 2.15;
  const geo = new THREE.BoxGeometry(w, 0.04, h);

  const frontTex = createCardFrontTexture(card, isChar, isLeader);
  const backTex = isChar ? sharedLeaderCardBackTexture : sharedCardBackTexture;

  const edgeMat = new THREE.MeshStandardMaterial({ color: isChar ? 0xe8dab4 : 0xd4d4d8 });
  const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.35 });
  const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.45 });

  const mats = [edgeMat, edgeMat, frontMat, backMat, edgeMat, edgeMat];
  const mesh = new THREE.Mesh(geo, mats);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.rotation.z = faceDown ? Math.PI : 0;
  return mesh;
}

function spawnFlyingCard(card, startVec, endVec, options = {}) {
  if (!scene) return;
  const {
    faceDown = true,
    arcHeight = 2.2,
    duration = 420,
    scale = 1.05
  } = options;

  const dummyCard = card || { name: 'カード', color: '赤', cost: 0, speed: 0, damage: 0, skill: '' };
  const mesh = create3DCardMesh(dummyCard, false, false, faceDown);
  mesh.position.copy(startVec);
  mesh.scale.setScalar(scale);
  scene.add(mesh);

  flyingCards.push({
    mesh,
    start: startVec.clone(),
    end: endVec.clone(),
    arcHeight,
    duration,
    elapsed: 0,
    faceDown
  });
}

function buildAmbientParticles() {
  const count = 140;
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i += 3) {
    positions[i] = (Math.random() - 0.5) * 24;
    positions[i + 1] = Math.random() * 9;
    positions[i + 2] = (Math.random() - 0.5) * 20;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xf3c669, size: 0.08, transparent: true, opacity: 0.55 });
  sceneMeshes.particles = new THREE.Points(geo, mat);
  scene.add(sceneMeshes.particles);
}

function sync3DScene() {
  if (!scene) return;

  interactiveMeshes = interactiveMeshes.filter(
    m => m.userData.type === 'charDeck' || m.userData.type === 'trashZone' || m.userData.type === 'concertoZone' || m.userData.type === 'deckZone'
  );

  hoverableMeshes = hoverableMeshes.filter(m => m.userData.hoverType !== 'arenaAction');

  const updateStackByFives = (mesh, count) => {
    if (!mesh) return;
    if (count <= 0) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    const tier = Math.ceil(count / 5);
    const height = tier * 0.11;
    mesh.scale.y = height / 0.4;
    mesh.position.y = height / 2 + 0.02;
  };

  const updateStackBySingle = (mesh, count) => {
    if (!mesh) return;
    if (count <= 0) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    const height = count * 0.075;
    mesh.scale.y = height / 0.4;
    mesh.position.y = height / 2 + 0.02;
  };

  updateStackByFives(sceneMeshes.playerCharDeck, gameState.player.charDeck.length);
  updateStackByFives(sceneMeshes.playerDeck, gameState.player.deck.length);
  updateStackByFives(sceneMeshes.playerTrash, gameState.player.trash.length);

  updateStackByFives(sceneMeshes.cpuCharDeck, gameState.cpu.charDeck.length);
  updateStackByFives(sceneMeshes.cpuDeck, gameState.cpu.deck.length);
  updateStackByFives(sceneMeshes.cpuTrash, gameState.cpu.trash.length);

  updateStackBySingle(sceneMeshes.playerConcerto, gameState.player.concertoCards.length);
  updateStackBySingle(sceneMeshes.cpuConcerto, gameState.cpu.concertoCards.length);

  if (gameState.player.trash.length > 0 && sceneMeshes.playerTrash) {
    const topCard = gameState.player.trash[gameState.player.trash.length - 1];
    if (sceneMeshes.playerTrash.userData.lastTopUid !== topCard.uid) {
      sceneMeshes.playerTrash.material[2].map = createCardFrontTexture(topCard, false, false);
      sceneMeshes.playerTrash.material[2].needsUpdate = true;
      sceneMeshes.playerTrash.userData.lastTopUid = topCard.uid;
    }
  }
  if (gameState.cpu.trash.length > 0 && sceneMeshes.cpuTrash) {
    const topCard = gameState.cpu.trash[gameState.cpu.trash.length - 1];
    if (sceneMeshes.cpuTrash.userData.lastTopUid !== topCard.uid) {
      sceneMeshes.cpuTrash.material[2].map = createCardFrontTexture(topCard, false, false);
      sceneMeshes.cpuTrash.material[2].needsUpdate = true;
      sceneMeshes.cpuTrash.userData.lastTopUid = topCard.uid;
    }
  }

  const syncSideChars = (ownerKey, zBase, isPlayer) => {
    const slotConfigs = [
      { key: 'back1', x: -3.1, z: zBase + (isPlayer ? 0.4 : -0.4), isLeader: false },
      { key: 'leader', x: 0,   z: zBase, isLeader: true },
      { key: 'back2', x: 3.1,  z: zBase + (isPlayer ? 0.4 : -0.4), isLeader: false }
    ];

    slotConfigs.forEach(cfg => {
      const targetMap = isPlayer ? sceneMeshes.playerChars : sceneMeshes.cpuChars;
      if (targetMap[cfg.key]) {
        scene.remove(targetMap[cfg.key]);
        targetMap[cfg.key] = null;
      }

      const stack = gameState[ownerKey].chars[cfg.key];
      const topChar = stack[stack.length - 1];
      if (topChar) {
        const mesh = create3DCardMesh(topChar, true, cfg.isLeader, false);
        const stackOffset = (stack.length - 1) * 0.06;
        mesh.position.set(cfg.x, 0.06 + stackOffset + (cfg.isLeader ? 0.12 : 0), cfg.z);
        if (!isPlayer) mesh.rotation.y = Math.PI;

        if (isPlayer && gameState.switchMode && gameState.selectedCharSlot === cfg.key) {
          mesh.position.y += 0.35;
        }

        mesh.userData = { type: 'charSlot', owner: ownerKey, slotKey: cfg.key, isLeader: cfg.isLeader };
        scene.add(mesh);
        targetMap[cfg.key] = mesh;
        interactiveMeshes.push(mesh);
      }
    });
  };

  syncSideChars('player', 4.1, true);
  syncSideChars('cpu', -4.1, false);

  if (sceneMeshes.playerAction) {
    scene.remove(sceneMeshes.playerAction);
    sceneMeshes.playerAction = null;
  }
  if (gameState.player.actionCardPlayed) {
    const mesh = create3DCardMesh(gameState.player.actionCardPlayed, false, false, gameState.player.isFacedDown);
    mesh.position.set(0, 0.15, 1.15);
    mesh.userData = { type: 'arenaAction', hoverType: 'arenaAction', owner: 'player' };
    scene.add(mesh);
    sceneMeshes.playerAction = mesh;
    interactiveMeshes.push(mesh);
    hoverableMeshes.push(mesh);
  }

  if (sceneMeshes.cpuAction) {
    scene.remove(sceneMeshes.cpuAction);
    sceneMeshes.cpuAction = null;
  }
  if (gameState.cpu.actionCardPlayed) {
    const mesh = create3DCardMesh(gameState.cpu.actionCardPlayed, false, false, gameState.cpu.isFacedDown);
    mesh.position.set(0, 0.15, -1.15);
    mesh.rotation.y = Math.PI;
    mesh.userData = { type: 'arenaAction', hoverType: 'arenaAction', owner: 'cpu' };
    scene.add(mesh);
    sceneMeshes.cpuAction = mesh;
    interactiveMeshes.push(mesh);
    hoverableMeshes.push(mesh);
  }
}

function setCameraView(preset) {
  if (preset === 'default') {
    cameraTargetPos.set(0, 14.0, 15.0);
    cameraLookAtTarget.set(0, 0, 1.0);
  } else if (preset === 'top') {
    cameraTargetPos.set(0, 19.0, 2.5);
    cameraLookAtTarget.set(0, 0, 0.8);
  } else if (preset === 'arena') {
    cameraTargetPos.set(0, 6.8, 7.2);
    cameraLookAtTarget.set(0, 0, 0);
  }
  camera.position.copy(cameraTargetPos);
  controls.target.copy(cameraLookAtTarget);
  controls.update();
}

function onCanvasPointerMove(event) {
  const tooltip = document.getElementById('hover-tooltip');
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObjects(hoverableMeshes);

  if (intersects.length > 0) {
    const data = intersects[0].object.userData;
    const ownerObj = gameState[data.owner];

    if (data.hoverType === 'arenaAction') {
      const card = ownerObj.actionCardPlayed;
      if (!card) {
        tooltip.style.display = 'none';
        return;
      }
      if (data.owner === 'cpu' && ownerObj.isFacedDown) {
        tooltip.textContent = 'CPUの伏せカード (オープン後に詳細閲覧可)';
      } else {
        tooltip.textContent = `【${card.name}】 (クリックでカード詳細)`;
      }
    } else {
      let count = 0;
      if (data.hoverType === 'deck') {
        count = ownerObj.deck.length;
      } else if (data.hoverType === 'trash') {
        count = ownerObj.trash.length;
      } else if (data.hoverType === 'concerto') {
        count = ownerObj.concertoCards.length;
      }
      tooltip.textContent = `${data.label}: ${count}枚 (クリックで詳細)`;
    }

    tooltip.style.display = 'block';
    tooltip.style.left = `${event.clientX + 14}px`;
    tooltip.style.top = `${event.clientY - 12}px`;
  } else {
    tooltip.style.display = 'none';
  }
}

function onCanvasClick(event) {
  if (event.target !== renderer.domElement) return;
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObjects(interactiveMeshes);

  if (intersects.length > 0) {
    const data = intersects[0].object.userData;
    if (data.type === 'charDeck') {
      openCharDeckModal(data.owner);
    } else if (data.type === 'trashZone') {
      openTrashModal(data.owner);
    } else if (data.type === 'concertoZone') {
      openConcertoModal(data.owner);
    } else if (data.type === 'deckZone') {
      openDeckInfoModal(data.owner);
    } else if (data.type === 'arenaAction') {
      openArenaCardModal(data.owner);
    } else if (data.type === 'charSlot') {
      if (data.owner === 'player' && gameState.switchMode && !gameState.isBusy) {
        handleCharClickForSwitch(data.slotKey);
      } else {
        const stack = gameState[data.owner].chars[data.slotKey];
        openStackedCharModal(stack, data.isLeader);
      }
    }
  }
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

let lastAnimTime = performance.now();
function animate3D() {
  requestAnimationFrame(animate3D);
  const now = performance.now();
  const dt = Math.min(now - lastAnimTime, 50);
  lastAnimTime = now;

  if (sceneMeshes.particles) {
    sceneMeshes.particles.rotation.y += 0.0012;
  }

  for (let i = flyingCards.length - 1; i >= 0; i--) {
    const fc = flyingCards[i];
    fc.elapsed += dt;
    const rawT = Math.min(1, fc.elapsed / fc.duration);
    const t = 1 - Math.pow(1 - rawT, 3);

    fc.mesh.position.lerpVectors(fc.start, fc.end, t);
    fc.mesh.position.y += Math.sin(rawT * Math.PI) * fc.arcHeight;

    if (rawT >= 1) {
      scene.remove(fc.mesh);
      flyingCards.splice(i, 1);
    }
  }

  if (sceneMeshes.playerAction) {
    const targetZ = gameState.player.isFacedDown ? Math.PI : 0;
    sceneMeshes.playerAction.rotation.z += (targetZ - sceneMeshes.playerAction.rotation.z) * 0.18;
  }
  if (sceneMeshes.cpuAction) {
    const targetZ = gameState.cpu.isFacedDown ? Math.PI : 0;
    sceneMeshes.cpuAction.rotation.z += (targetZ - sceneMeshes.cpuAction.rotation.z) * 0.18;
  }

  controls.update();
  renderer.render(scene, camera);
}