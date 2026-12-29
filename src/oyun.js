import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

const $ = id => document.getElementById(id);
const O = window.OYUN, { sorular } = O;
const test = new URLSearchParams(location.search).get('test'); // ?test=1 tek başına, ?test=ekran izleme
const N = O.duraklar, BOY = 26, SON = -N * BOY;
const sinir = Array.from({ length: N }, (_, i) => Math.round(sorular.length * (i + 1) / N)); // her durağın son sorusu

// ---------- renk düzenleme (color grading) ----------
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    color = ACESFilmicToneMapping( color );
    float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
    color = mix( vec3( l ), color, 1.12 );
    color *= mix( vec3( 0.93, 0.99, 1.09 ), vec3( 1.07, 1.01, 0.93 ), smoothstep( 0.05, 0.6, l ) );
    return clamp( ( color - 0.18 ) * 1.07 + 0.18, 0.0, 1.0 );
  }`);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.CustomToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);
const sahne = new THREE.Scene();
const sis = sahne.fog = new THREE.FogExp2(0xaebccb, 0.011);  // atmosferik perspektif
const kamera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 600);
kamera.rotation.order = 'YXZ';
addEventListener('resize', () => { kamera.aspect = innerWidth / innerHeight; kamera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// gökyüzü: prosedürel bulutlar; aynı gökyüzü PBR ortam ışığı olarak da kullanılır
const gok = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `varying vec3 v;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float g(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec3 d = normalize(v); float y = max(d.y, 0.0);
      vec3 c = mix(vec3(0.43,0.52,0.60), vec3(0.11,0.24,0.46), pow(y, 0.55));
      vec2 p = d.xz / (d.y + 0.18) * 1.6; float n = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) { n += a * g(p); p *= 2.1; a *= 0.5; }
      c = mix(c, vec3(0.80,0.79,0.78), smoothstep(0.45, 0.8, n) * smoothstep(0.02, 0.25, d.y));
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
sahne.add(gok);
{ const pm = new THREE.PMREMGenerator(renderer), s2 = new THREE.Scene(); s2.add(gok.clone());
  sahne.environment = pm.fromScene(s2, 0, 1, 600).texture; pm.dispose(); }
sahne.environmentIntensity = 0.7;
sahne.add(new THREE.HemisphereLight(0xcfe0ff, 0x4a4a30, 0.7));
const gunes = new THREE.DirectionalLight(0xffdfb0, 2.6); gunes.position.set(25, 30, 14); sahne.add(gunes);

// ---------- prosedürel gürültü dokuları: renk + normal + pürüzlülük ----------
const gurultu = new ImprovedNoise();
function fbm(x, y, p) { let t = 0, a = 0.5, f = 1; for (let i = 0; i < 4; i++) {
  // döşenebilir olması için koordinatlar çember üzerinde örneklenir
  const u = x * Math.PI * 2, v = y * Math.PI * 2, r = p * f / (Math.PI * 2);
  t += a * gurultu.noise(Math.cos(u) * r + i * 7.3, Math.sin(u) * r + Math.cos(v) * r, Math.sin(v) * r); a *= 0.5; f *= 2; } return t; }
function doku(yukseklik, ton, guc, tekrar = 1) {
  const B = 256, h = new Float32Array(B * B);
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) h[y * B + x] = yukseklik(x / B, y / B);
  const yap = (fn, srgb) => {
    const c = document.createElement('canvas'); c.width = c.height = B;
    const g = c.getContext('2d'), im = g.createImageData(B, B);
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const [r, gr, b] = fn(x, y), i = (y * B + x) * 4; im.data[i] = r; im.data[i + 1] = gr; im.data[i + 2] = b; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(tekrar, tekrar); t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const H = (x, y) => h[((y + B) % B) * B + ((x + B) % B)];
  return {
    map: yap((x, y) => ton(H(x, y), x / B, y / B), true),
    normalMap: yap((x, y) => { const dx = (H(x + 1, y) - H(x - 1, y)) * guc, dy = (H(x, y + 1) - H(x, y - 1)) * guc, u = Math.hypot(dx, dy, 1);
      return [(-dx / u * 0.5 + 0.5) * 255, (dy / u * 0.5 + 0.5) * 255, (1 / u * 0.5 + 0.5) * 255]; }),
    roughnessMap: yap((x, y) => { const r = 240 - H(x, y) * 60; return [r, r, r]; })
  };
}
const kis = v => Math.max(0, Math.min(255, v));
const gri = (r, g, b, k) => h => [kis(r + h * k), kis(g + h * k), kis(b + h * k)];
const std = o => new THREE.MeshStandardMaterial(o);
const tasM = std({ ...doku((x, y) => fbm(x, y, 8) + 0.35 * fbm(x, y, 32), gri(176, 165, 148, 90), 5), vertexColors: true, roughness: 1 });
const odunM = std({ ...doku((x, y) => (x * 6 % 1 < 0.05 ? -0.8 : 0) + 0.5 * fbm(x * 8, y, 3), gri(120, 78, 45, 70), 4) });
const kayaM = std({ ...doku((x, y) => fbm(x, y, 6), gri(100, 94, 86, 130), 9, 8), flatShading: true });
const cimM = std({ ...doku((x, y) => fbm(x, y, 40), h => [kis(92 + h * 90), kis(116 + h * 130), kis(60 + h * 60)], 3, 10), vertexColors: true });
const yolM = std({ ...doku((x, y) => { const sat = Math.floor(y * 8), u = (x * 6 + (sat % 2) * 0.5) % 1, v = y * 8 % 1;
  return Math.min(0.5, Math.min(u, 1 - u, v, 1 - v) * 3) + 0.4 * fbm(x, y, 16); }, gri(110, 104, 94, 90), 6) });
yolM.map.repeat.set(2, 36); yolM.normalMap.repeat.set(2, 36); yolM.roughnessMap.repeat.set(2, 36);
const cati = std({ ...doku((x, y) => (y * 10 % 1) * 0.5 + 0.3 * fbm(x, y, 24), gri(62, 72, 90, 60), 4, 3), roughness: 0.6 });
const duz = (renk, metal = 0, puruz = 0.8) => std({ color: renk, metalness: metal, roughness: puruz });

// ---------- kale ----------
const engeller = [], kapilar = [];
const engel = (x, z, w, d, o) => engeller.push({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2, o });
function ag(g, m, x, y, z) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); sahne.add(o); return o; }
const kutu = (x, y, z, w, h, d, m) => ag(new THREE.BoxGeometry(w, h, d), m, x, y, z);

// Blender'dan gelen modellere kutu izdüşümü ile UV verilir
function uvVer(g, olcek) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    uv[i * 2] = (ax > ay && ax > az ? p.getZ(i) : p.getX(i)) / olcek;
    uv[i * 2 + 1] = (ay >= ax && ay >= az ? p.getZ(i) : p.getY(i)) / olcek;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

async function kur() {
  const yukle = new GLTFLoader();
  const adlar = ['duvar_tek', 'duvar_cift', 'kule', 'fici', 'top'];
  const geo = {}, yerler = {};
  await Promise.all(adlar.map(async a => {
    const g = await yukle.loadAsync(`modeller/${a}.glb`);
    g.scene.traverse(o => { if (o.isMesh) geo[a] = o.geometry; });
    uvVer(geo[a], 3); yerler[a] = [];
  }));
  const koy = (ad, x, z, don = 0, sx = 1) => yerler[ad].push(new THREE.Matrix4().compose(
    new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), don), new THREE.Vector3(sx, 1, 1)));
  // boyu verilen duvarı 4 m'lik Blender parçalarıyla döşe
  function duvar(ad, x, z, boy, don) {
    const n = Math.max(1, Math.round(boy / 4)), b = boy / n, cx = Math.cos(don), cz = -Math.sin(don);
    for (let i = 0; i < n; i++) { const k = (i + 0.5) * b - boy / 2; koy(ad, x + cx * k, z + cz * k, don, b / 4); }
    engel(x, z, Math.abs(cx) * boy + Math.abs(cz) * 2, Math.abs(cz) * boy + Math.abs(cx) * 2);
  }
  function kule(x, z) {
    koy('kule', x, z);
    ag(new THREE.ConeGeometry(3.7, 4.5, 20), cati, x, 13, z);
    ag(new THREE.CylinderGeometry(0.08, 0.08, 3), duz(0x333333, 0.8, 0.4), x, 16.3, z);
    kutu(x + 1.1, 17, z, 2.2, 1.3, 0.08, duz(0x0065bd));
    for (const a of [0.53, -0.53]) for (const s of [-0.06, 0.06]) kutu(x + 1.1, 17, z + s, 2.45, 0.18, 0.02, duz(0xffffff)).rotation.z = a;
    engel(x, z, 6.4, 6.4);
  }
  const orta = (6 + SON - 12) / 2, boyu = 6 - (SON - 12);
  // zemin: çimen (renk gürültüyle değişir), taş yol, gürültüyle yer değiştirmiş kaya
  const cg = new THREE.PlaneGeometry(40, boyu, 40, 100).rotateX(-Math.PI / 2), cp = cg.attributes.position, renk = [];
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), z = cp.getZ(i);
    const t = 0.85 + 0.45 * gurultu.noise(x / 7, z / 7, 1) - (Math.abs(x) > 16 ? 0.2 : 0); renk.push(t, t, t); }
  cg.setAttribute('color', new THREE.Float32BufferAttribute(renk, 3));
  ag(cg, cimM, 0, 0, orta);
  ag(new THREE.PlaneGeometry(6, boyu).rotateX(-Math.PI / 2), yolM, 0, 0.02, orta);
  const kg = new THREE.BoxGeometry(46, 14, boyu + 6, 30, 7, 90), kp = kg.attributes.position;
  for (let i = 0; i < kp.count; i++) { const x = kp.getX(i), y = kp.getY(i), z = kp.getZ(i);
    if (y > 6.9) continue;
    const n = (a, b, c) => gurultu.noise(a / 5, b / 4, c / 5) * 3.5 + gurultu.noise(a / 1.7, b / 1.7, c / 1.7);
    kp.setXYZ(i, x + n(x, y, z), y + n(y, z, x) * 0.4, z + n(z, x, y)); }
  kg.computeVertexNormals();
  ag(kg, kayaM, 0, -7.05, orta);

  duvar('duvar_tek', -19, orta, boyu, Math.PI / 2); duvar('duvar_tek', 19, orta, boyu, -Math.PI / 2);
  duvar('duvar_tek', 0, 7, 40, Math.PI); duvar('duvar_tek', 0, SON - 13, 40, 0);
  for (let i = 0; i < N; i++) {
    const z = -(i + 1) * BOY;
    duvar('duvar_cift', -10.5, z, 15, 0); duvar('duvar_cift', 10.5, z, 15, 0);
    kutu(0, 6, z, 6.2, 2, 2.2, std({ map: tasM.map, normalMap: tasM.normalMap, color: 0xc0b8ac }));
    const kapi = kutu(0, 2.5, z, 6, 5, 0.5, odunM);
    for (const y of [-1.4, 1.4]) { const d = new THREE.Mesh(new THREE.BoxGeometry(6, 0.25, 0.6), duz(0x222226, 0.9, 0.35)); d.position.y = y; kapi.add(d); }
    kapilar.push(kapi); engel(0, z, 6, 0.5, kapi);
    kule(-18, z); kule(18, z);
  }
  kule(-18, 6); kule(18, 6);
  for (const [x, z] of [[-12, -8], [-10.5, -9], [-11, -6.8], [13, -16], [14, -60], [13, -61.2]]) { koy('fici', x, z); engel(x, z, 1.4, 1.4); }
  for (const z of [-34, -44]) { koy('top', -14, z, Math.PI); engel(-14, z, 3, 1.6); }
  const siva = std({ map: tasM.map, normalMap: tasM.normalMap, color: 0xb9ae9d });
  for (const [x, z] of [[-12, -63], [12, -71], [11, -37]]) {
    kutu(x, 2, z, 7, 4, 8, siva); engel(x, z, 7, 8);
    ag(new THREE.ConeGeometry(6, 3, 4), cati, x, 5.5, z).rotation.y = Math.PI / 4;
    kutu(x > 0 ? x - 3.55 : x + 3.55, 1.2, z, 0.1, 2.4, 1.6, odunM);
  }
  kutu(0, 0.15, SON + 3, 12, 0.3, 4, duz(0x8c1c2b));
  kutu(-3.5, 1.5, SON + 2, 1.5, 3, 1, duz(0xd4a62a, 0.9, 0.3)); engel(-3.5, SON + 2, 1.5, 1);
  ag(new THREE.CylinderGeometry(3.5, 3.5, 0.2, 32), std({ color: 0xffd54a, emissive: 0x886600 }), 0, 0.1, SON - 7);

  for (const ad of adlar) {
    const im = new THREE.InstancedMesh(geo[ad], tasM, yerler[ad].length);
    if (ad === 'fici' || ad === 'top') im.material = std({ vertexColors: true, roughness: 0.55, metalness: 0.25 });
    yerler[ad].forEach((m, i) => im.setMatrixAt(i, m)); sahne.add(im);
  }
}
const bitisZ = SON - 7;

// ---------- soru noktaları ----------
function figur(renk) {
  const g = new THREE.Group();
  const govde = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.8, 4, 10), duz(renk)); govde.position.y = 0.85;
  const bas = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), duz(0xe8b896)); bas.position.y = 1.95;
  g.add(govde, bas);
  for (const x of [-0.12, 0.12]) { const goz = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), duz(0x111111)); goz.position.set(x, 2, -0.31); g.add(goz); }
  sahne.add(g); return g;
}
function yaziSprite(yazi, w, h, boyut, zemin) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = zemin; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; g.font = `bold ${boyut}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(yazi, w / 2, h / 2, w - 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t }));
}
function etiket(yazi, ebeveyn, y) { const s = yaziSprite(yazi, 256, 64, 32, '#000a'); s.scale.set(2.4, 0.6, 1); s.position.y = y; ebeveyn.add(s); }
const nokta = Array.from({ length: N }, (_, i) => {
  const x = i % 2 ? 7 : -7, z = -i * BOY - 17;
  ag(new THREE.CylinderGeometry(0.7, 0.9, 1, 8), std({ color: 0x8d8478, roughness: 0.9 }), x, 0.5, z);
  const s = yaziSprite('?', 128, 128, 100, '#d9568c'); s.position.set(x, 1.8, z); s.scale.set(0.9, 0.9, 1); sahne.add(s);
  return { x, z, s };
});
const ok = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 4), new THREE.MeshBasicMaterial({ color: 0xffe14a, fog: false }));
ok.rotation.x = Math.PI; sahne.add(ok);

// ---------- sesler ----------
const Ctx = window.AudioContext || window.webkitAudioContext, ses = new Ctx(), sesler = {};
let calan = null, sira = 0;
function yukleSes(u) { return sesler[u] ||= fetch(u).then(r => r.arrayBuffer()).then(b => ses.decodeAudioData(b)).catch(() => null); }
function sustur() { sira++; if (calan) { calan.stop(); calan = null; } }
async function cal(u) {
  sustur(); if (!u) return; const no = sira, b = await yukleSes(u);
  if (!b || no !== sira) return;
  calan = ses.createBufferSource(); calan.buffer = b; calan.connect(ses.destination); calan.start();
}
for (const t of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(t, () => { if (ses.state !== 'running') ses.resume(); }, true);

// ---------- oyuncu durumu ----------
let ben = null, ekran = false, takip = null;
const digerleri = new Map(); // id -> {p, g}
const durum = { x: 0, z: 2, yaw: 0, pitch: 0, cozulen: 0, yanlis: 0, bitti: 0, acik: false, basla: Date.now() };
const npcNo = () => sinir.findIndex(s => durum.cozulen < s); // -1: hepsi bitti

function kapiAc(i) { kapilar[i].visible = false; const e = engeller.find(e => e.o === kapilar[i]); if (e) engeller.splice(engeller.indexOf(e), 1); }
function kapilariGuncelle(cozulen) { sinir.forEach((s, i) => { if (cozulen >= s) kapiAc(i); }); }

function hud() {
  const i = npcNo();
  $('ust').textContent = durum.bitti ? `You finished! Time: ${durum.bitti}s · Mistakes: ${durum.yanlis}`
    : i < 0 ? 'All gates are open. Run to the golden circle!'
    : `Find the "?" · Questions ${durum.cozulen}/${sorular.length}`;
}

// ---------- diyalog (visual novel) ----------
const rastgele = a => a[Math.floor(Math.random() * a.length)];
function portre(u) { const img = $('portre'); if (img.getAttribute('src') !== u) img.src = u; }
function dugme(yazi, islev, sinif = '') { const b = document.createElement('button'); b.textContent = yazi; b.className = sinif; b.onclick = () => islev(b); $('secenekler').append(b); return b; }
function ac(i) { durum.acik = true; nokta[i].s.visible = false; $('ust').style.display = 'none'; joyBitir(); bakisId = null; $('diyalog').style.display = 'block'; sor(i); }
function kapat() { sustur(); durum.acik = false; $('diyalog').style.display = 'none'; $('ust').style.display = ''; nokta.forEach(n => n.s.visible = true); hud(); }
function sor(i) {
  const s = sorular[durum.cozulen];
  portre(O.soruResmi); $('metin').textContent = s.soru; $('secenekler').replaceChildren();
  s.cevaplar.forEach((c, n) => dugme(`${'ABCD'[n]}) ${c}`, b => {
    if (n + 1 !== s.dogru) {
      b.disabled = true; durum.yanlis++; ben.setState('yanlis', durum.yanlis, true);
      portre(O.yanlisResim); cal(rastgele(O.yanlisSesler));
      $('metin').textContent = 'Not quite, try again!\n\n' + s.soru; return;
    }
    sustur(); durum.cozulen++; ben.setState('cozulen', durum.cozulen, true);
    portre(rastgele(O.dogruResimler.filter(r => r !== $('portre').getAttribute('src'))));
    $('secenekler').replaceChildren();
    if (durum.cozulen >= sinir[i]) { kapiAc(i); $('metin').textContent = 'Correct! The gate is open. Off you go!'; dugme('Continue', kapat); }
    else { $('metin').textContent = 'Correct!'; dugme('Next question', () => sor(i)); }
  }, 'cevap'));
  if (s.ses) { dugme('🔊 Listen again', () => cal(s.ses), 'tekrar'); cal(s.ses); } else sustur();
}

// ---------- kontroller ----------
let joyId = null, bakisId = null, jx = 0, jy = 0, bx = 0, by = 0, ox = 0, oy = 0;
const tus = {};
function joyBitir() { joyId = null; jx = jy = 0; $('joy').style.display = $('top').style.display = 'none'; }
const tuval = renderer.domElement;
tuval.addEventListener('pointerdown', e => {
  if (ekran || durum.acik) return;
  tuval.setPointerCapture(e.pointerId);
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth / 2 && joyId === null) {
    joyId = e.pointerId; ox = e.clientX; oy = e.clientY;
    for (const id of ['joy', 'top']) Object.assign($(id).style, { display: 'block', left: ox + 'px', top: oy + 'px' });
  } else if (bakisId === null) { bakisId = e.pointerId; bx = e.clientX; by = e.clientY; }
});
tuval.addEventListener('pointermove', e => {
  if (e.pointerId === joyId) {
    let dx = e.clientX - ox, dy = e.clientY - oy; const u = Math.hypot(dx, dy) || 1, k = Math.min(1, 55 / u);
    dx *= k; dy *= k; jx = dx / 55; jy = dy / 55;
    $('top').style.left = ox + dx + 'px'; $('top').style.top = oy + dy + 'px';
  } else if (e.pointerId === bakisId) {
    durum.yaw -= (e.clientX - bx) * 0.006; durum.pitch = Math.max(-1, Math.min(1, durum.pitch - (e.clientY - by) * 0.004));
    bx = e.clientX; by = e.clientY;
  }
});
for (const t of ['pointerup', 'pointercancel']) tuval.addEventListener(t, e => { if (e.pointerId === joyId) joyBitir(); if (e.pointerId === bakisId) bakisId = null; });
addEventListener('keydown', e => tus[e.code] = 1);
addEventListener('keyup', e => tus[e.code] = 0);

const carpar = (x, z) => engeller.some(e => x > e.x1 - 0.5 && x < e.x2 + 0.5 && z > e.z1 - 0.5 && z < e.z2 + 0.5);
let yakindaydi = false;
function yuru(dt) {
  if (durum.acik) return;
  const ix = jx + (tus.KeyD || 0) - (tus.KeyA || 0), iz = jy + (tus.KeyS || 0) - (tus.KeyW || 0);
  const u = Math.max(1, Math.hypot(ix, iz)), hiz = 7 * dt / u, s = Math.sin(durum.yaw), c = Math.cos(durum.yaw);
  const nx = durum.x + (ix * c + iz * s) * hiz, nz = durum.z + (iz * c - ix * s) * hiz;
  if (!carpar(nx, durum.z)) durum.x = nx;
  if (!carpar(durum.x, nz)) durum.z = nz;
  const i = npcNo();
  const yakin = i >= 0 && Math.hypot(durum.x - nokta[i].x, durum.z - nokta[i].z) < 3.2;
  if (yakin && !yakindaydi) ac(i);
  yakindaydi = yakin;
  if (!durum.bitti && i < 0 && Math.hypot(durum.x, durum.z - bitisZ) < 3.5) {
    durum.bitti = Math.round((Date.now() - durum.basla) / 1000); ben.setState('bitti', durum.bitti, true); hud();
  }
}

// ---------- diğer oyuncular ve izleme ekranı ----------
function ekle(p) {
  if (ben && p.id === ben.id) return;
  const pr = p.getProfile(), g = figur(pr.color ? pr.color.hex : 0x3388ff);
  etiket(pr.name || 'Player', g, 2.8); g.position.set(0, 0, 2);
  digerleri.set(p.id, { p, g });
  p.onQuit(() => { sahne.remove(g); digerleri.delete(p.id); if (takip === p.id) takip = null; });
}
function panel() {
  const el = $('panel');
  const sira = [...digerleri.values()].sort((a, b) =>
    (a.p.getState('bitti') || 1e9) - (b.p.getState('bitti') || 1e9) || (b.p.getState('cozulen') || 0) - (a.p.getState('cozulen') || 0));
  const imza = takip + JSON.stringify(sira.map(({ p }) => [p.id, p.getState('cozulen'), p.getState('yanlis'), p.getState('bitti')]));
  if (el.dataset.imza === imza) return;
  el.dataset.imza = imza;
  const dugmeYap = (yazi, id, renk) => { const b = document.createElement('button'); b.textContent = (takip === id ? '▶ ' : '') + yazi; b.style.background = renk; b.onpointerdown = () => takip = id; return b; };
  el.replaceChildren(dugmeYap('Bird\'s-eye view', null, '#456'), ...sira.map(({ p }) => {
    const pr = p.getProfile(), bitti = p.getState('bitti');
    return dugmeYap(`${pr.name || 'Player'}: ${p.getState('cozulen') || 0}/${sorular.length} · ✗${p.getState('yanlis') || 0}${bitti ? ' · 🏁 ' + bitti + 's' : ''}`, p.id, pr.color ? pr.color.hexString : '#38f');
  }));
  kapilariGuncelle(Math.max(0, ...sira.map(({ p }) => p.getState('cozulen') || 0)));
}

let once = performance.now(), gonder = 0;
function dongu(t) {
  const dt = Math.min(0.05, (t - once) / 1000); once = t;
  for (const { p, g } of digerleri.values()) {
    const k = p.getState('pos');
    if (k) { g.position.x += (k[0] - g.position.x) * 0.25; g.position.z += (k[1] - g.position.z) * 0.25; g.rotation.y = k[2]; }
    g.visible = takip !== p.id; g.scale.setScalar(ekran && !takip ? 2.2 : 1);
  }
  if (ekran) {
    panel(); sis.density = takip ? 0.011 : 0.0025;
    const h = takip && digerleri.get(takip);
    if (h) { kamera.fov = 70; kamera.position.set(h.g.position.x, 1.8, h.g.position.z); kamera.rotation.set(-0.05, h.g.rotation.y, 0); }
    else {
      const orta = (6 + SON - 12) / 2, uzak = Math.max(1, 1.7 / kamera.aspect);
      kamera.fov = 45; kamera.position.set(55 * uzak, 80 * uzak, orta); kamera.lookAt(0, 0, orta);
    }
    kamera.updateProjectionMatrix(); ok.visible = false;
  } else {
    yuru(dt);
    kamera.position.set(durum.x, 1.8, durum.z); kamera.rotation.set(durum.pitch, durum.yaw, 0);
    const i = npcNo();
    ok.position.set(i < 0 ? 0 : nokta[i].x, 4.2 + Math.sin(t / 250) * 0.25, i < 0 ? bitisZ : nokta[i].z); ok.rotation.y = t / 400;
    ok.visible = !durum.bitti;
    if (ben && t - gonder > 80) { gonder = t; ben.setState('pos', [+durum.x.toFixed(2), +durum.z.toFixed(2), +durum.yaw.toFixed(2)], false); }
  }
  gok.position.copy(kamera.position);
  renderer.render(sahne, kamera);
}

function sahteOyuncu(id, ad, hex, veri) { return { id, getProfile: () => ({ name: ad, color: { hex, hexString: '#' + hex.toString(16).padStart(6, '0') } }), getState: k => veri[k], setState: (k, v) => veri[k] = v, onQuit() {} }; }

async function basla() {
  $('ust').textContent = 'Loading...';
  [...O.dogruResimler, O.yanlisResim].forEach(u => new Image().src = u);
  await kur();
  if (test) {
    ekran = test === 'ekran';
    ben = ekran ? null : sahteOyuncu('ben', 'Me', 0x3388ff, {});
    if (ekran) { ekle(sahteOyuncu('a', 'Ayse', 0xd9568c, { pos: [3, -30, 0], cozulen: 3 })); ekle(sahteOyuncu('b', 'Mert', 0x2e9e6b, { pos: [-4, -8, 0], cozulen: 1, yanlis: 2 })); }
  } else {
    $('ust').textContent = 'Connecting...';
    const P = window.Playroom;
    await P.insertCoin({ streamMode: true, maxPlayersPerRoom: 4 });
    ekran = P.isStreamScreen();
    if (!ekran) ben = P.myPlayer();
    P.onPlayerJoin(ekle);
  }
  if (ekran) { $('panel').style.display = 'block'; $('ust').textContent = ''; }
  else {
    durum.cozulen = ben.getState('cozulen') || 0; durum.yanlis = ben.getState('yanlis') || 0;
    durum.x = (Math.random() - 0.5) * 4;
    kapilariGuncelle(durum.cozulen); hud();
  }
  if (!ekran) [...O.yanlisSesler, ...sorular.map(s => s.ses).filter(Boolean)].forEach(yukleSes);
  window.oyun = { durum, renderer };
  renderer.setAnimationLoop(dongu);
}
basla().catch(e => $('ust').textContent = 'Error: ' + e.message);
