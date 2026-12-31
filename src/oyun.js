import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as iskeletKopyala } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import mqtt from 'mqtt';
import QRCode from 'qrcode';

const $ = id => document.getElementById(id);
const O = window.OYUN, { sorular } = O;
const P = new URLSearchParams(location.search);
const N = O.duraklar, BOY = 24, SON = -N * BOY, GEN = 9, YUK = 6;
const sinir = Array.from({ length: N }, (_, i) => Math.round(sorular.length * (i + 1) / N));
const rastgele = a => a[Math.floor(Math.random() * a.length)];

// ---------- görüntü ----------
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    color = ACESFilmicToneMapping( color );
    float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
    color = mix( vec3( l ), color, 0.62 );
    color *= mix( vec3( 0.90, 0.97, 1.12 ), vec3( 1.02, 1.0, 0.97 ), smoothstep( 0.05, 0.6, l ) );
    return clamp( ( color - 0.16 ) * 1.04 + 0.17, 0.0, 1.0 );
  }`);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.domElement.id = 'sahne'; document.body.prepend(renderer.domElement);
const ENYUKSEK = Math.min(devicePixelRatio, 2);
let dpr = Math.min(devicePixelRatio, 1.6);
// tuvalin gerçek CSS boyutunu kullan: telefon yan çevrilince ölçü bozulmasın
function boyutla() {
  const w = renderer.domElement.clientWidth || innerWidth, h = renderer.domElement.clientHeight || innerHeight;
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); kamera.aspect = w / h; kamera.updateProjectionMatrix();
}
renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.25;
const SIS = 0.022, ORTAM = 2.1;
const sahne = new THREE.Scene(); sahne.background = new THREE.Color(0x10141a);
const sis = sahne.fog = new THREE.FogExp2(0x151a22, SIS);
const kamera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 400); kamera.rotation.order = 'YXZ';
new ResizeObserver(boyutla).observe(renderer.domElement);
boyutla();
const ortam = new THREE.HemisphereLight(0xc3d0e4, 0x454a54, ORTAM); sahne.add(ortam);
const fener = new THREE.PointLight(0xe6eeff, 10, 13, 1.4); sahne.add(fener);
const havuz = Array.from({ length: 3 }, () => { const l = new THREE.PointLight(0xffc08a, 20, 16, 1.6); sahne.add(l); return l; });

// ---------- dokular (Poly Haven, fotoğraf taraması) ----------
const doku = new THREE.TextureLoader();
function malzeme(ad, ek = {}) {
  const yap = (tur, srgb) => { const t = doku.load(`dokular/${ad}_${tur}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const orm = yap('orm');
  return new THREE.MeshStandardMaterial({ map: yap('color', true), normalMap: yap('normal'), aoMap: orm, roughnessMap: orm, metalnessMap: orm, vertexColors: true, ...ek });
}
const duvarM = malzeme('castle_wall'), zeminM = malzeme('flagstone'), tavanM = malzeme('dark_stone'), ahsapM = malzeme('planks'), demirM = malzeme('iron', { metalness: 1, color: 0x6e7078 });

// ---------- zindan ----------
const engeller = [], kapilar = [], alevler = [], tavan = new THREE.Group(); sahne.add(tavan);
const engel = (x, z, w, d, kapi) => engeller.push({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2, kapi });
const kis = (v, a, b) => Math.max(a, Math.min(b, v));
// kutu geometrisi: dünya ölçekli UV + köşelerde koyulaşma (ambient occlusion)
function blok(x, y, z, w, h, d, mat, ebeveyn = sahne, olcek = 3) {
  const g = new THREE.BoxGeometry(w, h, d, Math.ceil(w / 1.5), Math.ceil(h / 1), Math.ceil(d / 1.5));
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, renk = [];
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i) + x, Y = p.getY(i) + y, Z = p.getZ(i) + z, nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    uv.setXY(i, (nx > 0.5 ? Z : X) / olcek, (ny > 0.5 ? Z : Y) / olcek);
    let a = ny > 0.5 ? 0.5 + 0.5 * kis((GEN - Math.abs(X)) / 2.5, 0, 1) : 0.4 + 0.6 * kis(Math.min(Y / 1.4, (YUK - Y) / 2), 0, 1);
    renk.push(a, a, a);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(renk, 3));
  const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); ebeveyn.add(o); return o;
}
const hale = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  r.addColorStop(0, '#fff3c0'); r.addColorStop(0.18, '#ff9a2eee'); r.addColorStop(0.45, '#ff5a1030'); r.addColorStop(1, '#0000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c); })();
const alevM = new THREE.SpriteMaterial({ map: hale, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
function alev(x, y, z, b) { const s = new THREE.Sprite(alevM); s.position.set(x, y, z); s.scale.set(b, b * 1.3, 1); sahne.add(s); alevler.push({ s, b, x, y, z, faz: Math.random() * 9 }); }

const yukle = new GLTFLoader(); yukle.setMeshoptDecoder(MeshoptDecoder);
const gltf = {};
function koy(ad, x, y, z, hedef, don = 0) {
  const o = gltf[ad].scene.clone(true), k = new THREE.Box3().setFromObject(o), s = hedef / (k.max.y - k.min.y);
  o.scale.multiplyScalar(s); o.position.set(x, y - k.min.y * s, z); o.rotation.y = don; sahne.add(o); return o;
}

function kur() {
  const uzun = -SON + 14, orta = 4 - uzun / 2;
  blok(0, -0.25, orta, GEN * 2 + 1, 0.5, uzun, zeminM);
  blok(0, YUK + 0.25, orta, GEN * 2 + 1, 0.5, uzun, tavanM, tavan, 4);
  blok(-GEN - 0.5, YUK / 2, orta, 1, YUK, uzun, duvarM);
  // sağ duvar: hücre için açıklık bırakılır (z -4..-8)
  blok(GEN + 0.5, YUK / 2, 0, 1, YUK, 8, duvarM);
  blok(GEN + 0.5, YUK / 2, (-8 + 4 - uzun) / 2, 1, YUK, uzun - 12, duvarM);
  blok(GEN + 0.5, 5, -6, 1, 2, 4, duvarM);
  blok(13.5, -0.25, -6, 8, 0.5, 11, zeminM); blok(13.5, YUK + 0.25, -6, 8, 0.5, 11, tavanM, tavan, 4);
  blok(17.5, YUK / 2, -6, 1, YUK, 11, duvarM);
  for (const z of [-0.5, -11.5]) blok(13.5, YUK / 2, z, 8, YUK, 1, duvarM);
  alev(16.6, 3.25, -6, 1.1); blok(16.9, 3, -6, 0.2, 0.3, 0.2, demirM);
  blok(0, YUK / 2, 4.5, GEN * 2, YUK, 1, duvarM); blok(0, YUK / 2, SON - 10.5, GEN * 2, YUK, 1, duvarM);
  for (let z = -2; z > SON - 10; z -= 6) {
    blok(0, YUK - 0.25, z, GEN * 2, 0.5, 0.5, ahsapM, tavan, 2);
    for (const x of [-GEN + 0.15, GEN - 0.15]) if (!(x > 0 && z < -2 && z > -10)) { blok(x, YUK / 2, z, 0.35, YUK, 0.7, tavanM); engel(x, z, 0.35, 0.7); }
  }
  for (let i = 0; i < N; i++) {
    const z0 = -i * BOY, z = z0 - BOY;
    for (const s of [-1, 1]) { blok(s * 5.5, YUK / 2, z, 7, YUK, 1.2, duvarM); engel(s * 5.5, z, 7, 1.2);
      blok(s * 2.15, 2, z, 0.5, 4, 1.5, tavanM); engel(s * 2.15, z, 0.5, 1.5); }
    blok(0, 5, z, 4, 2, 1.2, duvarM);
    const kapi = new THREE.Group(); kapi.position.z = z; sahne.add(kapi);
    for (let x = -1.75; x <= 1.8; x += 0.5) blok(x, 2, 0, 0.11, 4, 0.11, demirM, kapi, 1);
    for (const y of [0.7, 2, 3.3]) blok(0, y, 0, 4, 0.14, 0.15, demirM, kapi, 1);
    kapilar.push(kapi); engel(0, z, 4, 0.5, i);
    for (const sx of [-4.6, 4.6]) for (const dz of [6, 18]) { blok(sx, YUK / 2, z0 - dz, 1.1, YUK, 1.1, tavanM); blok(sx, 0.25, z0 - dz, 1.5, 0.5, 1.5, duvarM); engel(sx, z0 - dz, 1.3, 1.3); }
    for (const dz of [3, 12, 21]) for (const s of [-1, 1]) {
      koy('mesale', s * (GEN - 0.2), 2.3, z0 - dz, 0.8, s > 0 ? -Math.PI / 2 : Math.PI / 2);
      alev(s * (GEN - 0.45), 3.25, z0 - dz, 1.1);
    }
    const yan = i % 2 ? -1 : 1;
    koy('mangal', yan * 3, 0, z0 - 20.5, 1.1); alev(yan * 3, 1.45, z0 - 20.5, 1.4); engel(yan * 3, z0 - 20.5, 1, 1);
    for (const [dx, dz] of [[8.1, 9], [8.1, 10.1], [7, 9.3]]) { koy('fici', yan * dx, 0, z0 - dz, 1.2, dz); engel(yan * dx, z0 - dz, 1, 1); }
    koy('kafes', -yan * 7.3, 2.4, z0 - 15, 2.4, 0.6); blok(-yan * 7.3, 5.4, z0 - 15, 0.08, 1.2, 0.08, demirM);
    for (const [dx, dz, r] of [[-8.3, 7, 1], [-7.7, 7.6, 4], [6.5, 22.3, 2]]) koy('kafatasi', yan * dx, 0, z0 - dz, 0.28, r);
  }
  const isik = new THREE.Mesh(new THREE.PlaneGeometry(4, 4.6), new THREE.MeshBasicMaterial({ color: 0xfff1bd, fog: false })); isik.position.set(0, 2.3, SON - 9.95); sahne.add(isik);
  alev(0, 2.4, SON - 9.5, 5);
}
function birlestir(kok) {
  const gruplar = new Map();
  for (const o of [...kok.children]) if (o.isMesh && o.material.vertexColors) {
    const anahtar = o.material.uuid + '|' + Math.floor(-o.position.z / BOY);
    (gruplar.get(anahtar) || gruplar.set(anahtar, []).get(anahtar)).push(o);
  }
  for (const l of gruplar.values()) {
    const g = mergeGeometries(l.map(o => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); }));
    l.forEach(o => { kok.remove(o); o.geometry.dispose(); }); kok.add(new THREE.Mesh(g, l[0].material));
  }
}
const bitisZ = SON - 8;

// ---------- karakterler ----------
const TIPLER = [
  { ad: 'Peasant man', bas: 'erkek_bas', govde: 'erkek_koylu', sac: 'erkek_sac1', sacRengi: 0x5a3a22, ton: 0xffffff },
  { ad: 'Peasant woman', bas: 'kadin_bas', govde: 'kadin_koylu', sac: 'kadin_sac1', sacRengi: 0xa8481c, ton: 0xffffff },
  { ad: 'Miller (man)', bas: 'erkek_bas', govde: 'erkek_koylu', sac: 'erkek_sac2', sacRengi: 0x2a1d14, ton: 0x8fb0e8 },
  { ad: 'Weaver (woman)', bas: 'kadin_bas', govde: 'kadin_koylu', sac: 'kadin_sac2', sacRengi: 0xd9a45a, ton: 0xe89090 }
];
let klipler = [];
function karakter(t) {
  const grup = new THREE.Group(), mikser = [];
  for (const [ad, boyali] of [[t.bas], [t.govde, true], [t.sac]]) {
    const o = iskeletKopyala(gltf[ad].scene);
    o.traverse(m => { if (!m.isMesh) return; m.frustumCulled = false;
      if (/Hair|brow/i.test(m.material.name)) { m.material = m.material.clone(); m.material.color.set(t.sacRengi); }
      if (boyali && /Peasant/.test(m.material.name)) { m.material = m.material.clone(); m.material.color.set(t.ton); } });
    const mx = new THREE.AnimationMixer(o), eylem = klipler.map(k => mx.clipAction(k));
    eylem.forEach((e, i) => { if (i < 3) e.play(); e.setEffectiveWeight(i ? 0 : 1); });
    mikser.push({ mx, eylem, boyun: o.getObjectByName('neck_01'), taban: new THREE.Quaternion(), ilk: true }); grup.add(o);
  }
  grup.userData = { mikser, yuru: 0 }; sahne.add(grup); return grup;
}
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qe = new THREE.Quaternion(), eksen = new THREE.Vector3();
// gövde yavaş döner, kafa bakılan yönü hemen izler
function bakisAyarla(g, yaw, pitch, yuruyor, dt) {
  const u = g.userData, fark = a => Math.atan2(Math.sin(a), Math.cos(a));
  u.govde ??= yaw; let d = fark(yaw - u.govde);
  if (yuruyor) u.govde += d * Math.min(1, dt * 8); else if (Math.abs(d) > 0.9) u.govde += d - Math.sign(d) * 0.9;
  u.basYaw = kis(fark(yaw - u.govde), -1, 1); u.basPitch = kis(pitch, -0.7, 0.7); g.rotation.y = u.govde + Math.PI;
}
function emoteOynat(g, i) {
  const u = g.userData; u.emote = i; u.kalan = i === 5 ? 4 : klipler[i].duration;
  for (const { eylem } of u.mikser) eylem.forEach((e, n) => { if (n >= 3) { e.stop(); if (n === i) e.reset().play(); } });
}
function canlandir(g, dt, hiz) {
  const u = g.userData; u.yuru += ((hiz > 0.4 ? 1 : 0) - u.yuru) * Math.min(1, dt * 8);
  u.konus = (u.konus || 0) + ((u.konusuyor ? 1 : 0) - (u.konus || 0)) * Math.min(1, dt * 6);
  u.kalan = Math.max(0, (u.kalan || 0) - dt);
  const em = u.kalan > 0 && hiz <= 0.4 ? Math.min(1, u.kalan * 4) : 0;
  for (const m of u.mikser) {
    const e = m.eylem, temel = 1 - em;
    e[0].setEffectiveWeight((1 - u.yuru) * (1 - u.konus) * temel); e[1].setEffectiveWeight(u.yuru * temel); e[2].setEffectiveWeight((1 - u.yuru) * u.konus * temel);
    for (let n = 3; n < e.length; n++) e[n].setEffectiveWeight(n === u.emote ? em : 0);
    if (m.boyun && !m.ilk) m.boyun.quaternion.copy(m.taban);
    m.mx.update(dt);
    if (!m.boyun) continue;
    m.taban.copy(m.boyun.quaternion); m.ilk = false;
    // konuşurken başını hafifçe sallar
    const salla = u.konus * Math.sin(performance.now() / 260) * 0.09;
    q1.setFromAxisAngle(eksen.set(0, 1, 0), u.basYaw || 0);
    g.getWorldQuaternion(q2); q1.multiply(qe.setFromAxisAngle(eksen.set(1, 0, 0).applyQuaternion(q2), -(u.basPitch || 0) + salla));
    m.boyun.parent.getWorldQuaternion(q2);
    m.boyun.quaternion.premultiply(qe.copy(q2).invert().multiply(q1).multiply(q2));
  }
}
function etiket(yazi, g, y = 2.15) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const k = c.getContext('2d');
  k.fillStyle = '#000b'; k.fillRect(0, 0, 256, 64); k.fillStyle = '#fff'; k.font = 'bold 32px sans-serif'; k.textAlign = 'center'; k.fillText(yazi, 128, 43, 244);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(0.9, 0.225, 1); s.position.y = y; g.add(s);
}

// ---------- hizmetçiler ----------
let maidler = [];
function maidKur() {
  const beyaz = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.9, side: THREE.DoubleSide });
  maidler = O.hizmetciler.slice(0, N).map((h, i) => {
    const g = karakter({ bas: 'kadin_bas', govde: 'kadin_koylu', sac: 'kadin_sac2', sacRengi: rastgele([0x6b3a1e, 0x8f3f17, 0x33221a]), ton: 0x8d8fb8 });
    const x = i % 2 ? 2.8 : -2.8, z = -i * BOY - 8; g.position.set(x, 0, z);
    // uzun ortaçağ eteği + önlük
    const kumas = new THREE.MeshStandardMaterial({ color: 0x3b3247, roughness: 0.95, side: THREE.DoubleSide });
    const etekG = new THREE.CylinderGeometry(0.155, 0.36, 0.98, 24, 4, true), ep = etekG.attributes.position;
    for (let n = 0; n < ep.count; n++) { const a = Math.atan2(ep.getX(n), ep.getZ(n)), k = 1 + 0.07 * Math.sin(a * 11) * (0.5 - ep.getY(n)); ep.setX(n, ep.getX(n) * k); ep.setZ(n, ep.getZ(n) * k * 0.85); }
    etekG.computeVertexNormals();
    const etek = new THREE.Mesh(etekG, kumas); etek.position.y = 0.55; g.add(etek);
    const onluk = new THREE.Mesh(new THREE.CylinderGeometry(0.163, 0.345, 0.76, 14, 1, true, -0.6, 1.2), beyaz); onluk.position.y = 0.66; onluk.scale.z = 0.9; g.add(onluk);
    const kusak = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.162, 0.06, 20, 1, true), beyaz); kusak.position.y = 1.05; kusak.scale.z = 0.86; g.add(kusak);
    const basligi = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 8, 0, Math.PI * 2, 0, 1.25), beyaz);
    g.updateMatrixWorld(true);
    const k = new THREE.Box3().setFromObject(g.children[0]); basligi.position.set(0, k.max.y - 0.082, -0.02); g.add(basligi); g.updateMatrixWorld(true); g.children[0].getObjectByName('Head').attach(basligi);
    etiket(h.isim, g); engel(x, z, 0.5, 0.5);
    return { ...h, g, x, z, sira: 0 };
  });
}

// ---------- soru noktaları ----------
const nokta = [];
function noktaKur() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#d9568c'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 90px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 70);
  const m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false });
  for (let i = 0; i < N; i++) {
    const x = i % 2 ? -6.3 : 6.3, z = -i * BOY - 15;
    blok(x, 0.45, z, 1, 0.9, 1, duvarM); engel(x, z, 1, 1);
    const s = new THREE.Sprite(m); s.position.set(x, 1.75, z); s.scale.set(0.8, 0.8, 1); sahne.add(s); nokta.push({ x, z, s });
  }
}
const ok = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 4), new THREE.MeshBasicMaterial({ color: 0xffe14a, fog: false })); ok.rotation.x = Math.PI; sahne.add(ok);

// ---------- ses ----------
const Ctx = window.AudioContext || window.webkitAudioContext, ses = new Ctx(), sesler = {};
let calan = null, sesSira = 0;
function yukleSes(u) { return sesler[u] ||= fetch(u).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => ses.decodeAudioData(b)).catch(() => null); }
function sustur() { sesSira++; if (calan) { calan.stop(); calan = null; } window.speechSynthesis?.cancel(); }
async function cal(u) {
  sustur(); if (!u) return; const no = sesSira, b = await yukleSes(u);
  if (!b || no !== sesSira) return;
  calan = ses.createBufferSource(); calan.buffer = b; calan.connect(ses.destination); calan.start();
}
function oku(yazi) {
  sustur(); const s = window.speechSynthesis; if (!s) return;
  const v = s.getVoices(), u = new SpeechSynthesisUtterance(yazi);
  u.voice = v.find(x => /fiona|scot/i.test(x.name + x.lang)) || v.find(x => /en[-_]GB/i.test(x.lang) && /female|serena|kate|martha|libby|sonia/i.test(x.name)) || v.find(x => /en[-_]GB/i.test(x.lang)) || null;
  u.lang = 'en-GB'; u.rate = 0.95; u.pitch = 1.1; s.speak(u);
}
for (const t of ['pointerdown', 'touchend', 'keydown']) addEventListener(t, () => { if (ses.state !== 'running') ses.resume(); }, true);

// ---------- oyuncu durumu ----------
const durum = { x: 0, z: 1.5, h: 0, vy: 0, yaw: 0, pitch: 0, cozulen: 0, yanlis: 0, bitti: 0, acik: false, basla: Date.now(),
  can: 100, mahkum: false, anahtar: 0, iksir: 0, soru: -1, elenen: 0, emote: -1, emoteNo: 0, aranan: [] };
let ben = null, ekran = false, tek = false, takip = null, oyunda = false, bitisGosterildi = false;
const npcNo = () => sinir.findIndex(s => durum.cozulen < s);

// ortak dünya durumu: açılan kapılar herkes için açılır (bit maskesi)
let bayrak = 0, hapisSure = 0;
const kapiAcik = i => (bayrak >> i) & 1;
const bayrakEkle = f => bayrak |= f & ((1 << N) - 1);

// ---------- arayüz ----------
let ileti = 0;
function duyur(yazi) { const t = $('duyuru'); t.textContent = yazi; t.style.display = 'block'; clearTimeout(ileti); ileti = setTimeout(() => t.style.display = 'none', 2600); }
function hud() {
  const i = npcNo(), n = sorular.length;
  $('ust').textContent = durum.mahkum ? 'You are in the prison cell! Find a key and unlock the door.'
    : durum.bitti ? 'You are out! Waiting for your teammates...'
    : i < 0 ? 'Escape into the light!'
    : kapiAcik(N - 1) && durum.z < SON ? `Go back: you still have ${n - durum.cozulen} questions` : `Find the "?" · Questions ${durum.cozulen}/${n}`;
  $('canIc').style.width = durum.can + '%';
  $('canYazi').textContent = '❤ ' + durum.can;
  $('cantaSayi').textContent = durum.anahtar + durum.iksir;
  $('yAnahtar').textContent = durum.anahtar; $('yIksir').textContent = durum.iksir;
}
const arayuz = goster => { for (const id of ['joy', 'tuslar', 'ustSol', 'canta']) $(id).style.display = goster ? '' : 'none'; if (!goster) $('envanter').style.display = 'none'; };

// ---------- diyalog ----------
function portre(u) { const img = $('portre'); img.style.display = u ? 'block' : 'none'; if (u && img.getAttribute('src') !== u) img.src = u; }
function dugme(yazi, islev, sinif = '') { const b = document.createElement('button'); b.textContent = yazi; b.className = sinif; b.onclick = () => islev(b); $('secenekler').append(b); return b; }
function diyalogAc(isim) { durum.acik = true; joyBitir(); bakisId = null; $('isim').textContent = isim; $('diyalog').style.display = 'block'; $('ust').style.display = 'none'; arayuz(false); $('emoteMenu').style.display = 'none'; $('secenekler').replaceChildren(); }
function kapat() { sustur(); durum.acik = false; durum.soru = -1; konusan = null; $('diyalog').style.display = 'none'; $('ust').style.display = ''; arayuz(true); nokta.forEach(n => n.s.visible = true); hud(); }

const elenenler = {};
function sor(i) {
  const q = durum.cozulen, s = sorular[q];
  durum.soru = q; durum.elenen = elenenler[q] || 0;
  portre(O.soruResmi); $('metin').textContent = s.soru; $('secenekler').replaceChildren();
  s.cevaplar.forEach((c, n) => {
    const b = dugme(`${'ABCD'[n]}) ${c}`, () => {
      if (n + 1 !== s.dogru) {
        elenenler[q] = durum.elenen |= 1 << n; durum.yanlis++;
        portre(O.yanlisResim); cal(rastgele(O.yanlisSesler));
        $('metin').textContent = 'Wrong answer! Off to the prison cell!'; $('secenekler').replaceChildren();
        dugme('Continue', () => { kapat(); hapseAt(); }, 'devam'); return;
      }
      sustur(); durum.cozulen++; durum.soru = -1;
      portre(rastgele(O.dogruResimler.filter(r => r !== $('portre').getAttribute('src')))); $('secenekler').replaceChildren();
      if (durum.cozulen >= sinir[i]) { bayrakEkle(1 << i); $('metin').textContent = 'Correct! The gate is open for everyone!'; dugme('Continue', kapat); }
      else { $('metin').textContent = 'Correct!'; dugme('Next question', () => sor(i)); }
      kaydet();
    }, 'cevap');
    b.disabled = !!(durum.elenen & (1 << n));
  });
  if (s.ses) { dugme('🔊 Listen again', () => cal(s.ses), 'tekrar'); cal(s.ses); } else sustur();
}
let konusan = null;
function maidKonus(m) {
  diyalogAc(m.isim); portre(null); konusan = m;
  const goster = () => { const s = m.satirlar[m.sira++ % m.satirlar.length]; $('metin').textContent = s.yazi; s.ses ? cal(s.ses) : oku(s.yazi); };
  dugme('Tell me more', goster); dugme('Bye', kapat); goster();
}

// ---------- hapishane, sandıklar, tuzaklar ----------
const HAPIS_X = 9.5;
let hapisKapi = null;
const aramalar = [], tuzaklar = [];
function sandik(x, z, don) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = don; sahne.add(g);
  blok(0, 0.28, 0, 1, 0.55, 0.65, ahsapM, g, 1);
  for (const dx of [-0.38, 0.38]) blok(dx, 0.29, 0, 0.09, 0.58, 0.68, demirM, g, 1);
  const kapak = new THREE.Group(); kapak.position.set(0, 0.56, -0.32); g.add(kapak);
  blok(0, 0.08, 0.32, 1.02, 0.17, 0.67, ahsapM, kapak, 1); blok(0, 0.04, 0.66, 0.14, 0.2, 0.04, demirM, kapak, 1);
  birlestir(g); birlestir(kapak);
  return kapak;
}
function etkilesimKur() {
  // hapishane kapısı
  hapisKapi = new THREE.Group(); hapisKapi.position.set(HAPIS_X, 0, -6); sahne.add(hapisKapi);
  for (let z = -1.8; z <= 1.85; z += 0.4) blok(0, 2, z, 0.1, 4, 0.1, demirM, hapisKapi, 1);
  for (const y of [0.7, 2, 3.3]) blok(0, y, 0, 0.14, 0.14, 4, demirM, hapisKapi, 1);
  birlestir(hapisKapi);
  // zindandaki sandıklar: içerik sabit, her oyuncu her sandığı bir kez açar
  [[7.9, -2, 'iksir'], [-7.9, -19, 'anahtar'], [-7.9, -27, 'iksir'], [7.9, -45, 'anahtar'], [7.9, -52, 'iksir'], [-7.9, -67, 'anahtar']].forEach(([x, z, ne], n) => {
    const kapak = sandik(x, z, x > 0 ? -Math.PI / 2 : Math.PI / 2); engel(x, z, 0.75, 1.1);
    aramalar.push({ id: 's' + n, x, z, ne, kapak, ad: 'Open chest' });
  });
  // hücredeki aranacak yerler: anahtar her seferinde rastgele birinde
  [[16.2, -2, 'fici', 'Search barrel'], [16.2, -10, 'kafatasi', 'Search bones'], [11, -10.2, 'fici', 'Search barrel'], [13.5, -1.8, 'kafatasi', 'Search bones']].forEach(([x, z, model, ad], n) => {
    koy(model, x, 0, z, model === 'fici' ? 1.2 : 0.35, n); if (model === 'fici') engel(x, z, 0.9, 0.9);
    aramalar.push({ id: 'h' + n, x, z, hucre: n, ad });
  });
  // dikenli tuzaklar
  const koni = new THREE.ConeGeometry(0.09, 0.7, 6), kenar = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.6, metalness: 0.6 }), celik = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, metalness: 0.8, roughness: 0.35 });
  for (let i = 0; i < N; i++) for (const [x, dz, faz] of [[0, 11, 0], [i % 2 ? 5.8 : -5.8, 9.5, 1.5]]) {
    const z = -i * BOY - dz, g = new THREE.InstancedMesh(koni, celik, 24), m = new THREE.Matrix4();
    for (let n = 0; n < 24; n++) g.setMatrixAt(n, m.makeTranslation((n % 6) * 0.45 - 1.125, 0, Math.floor(n / 6) * 0.4 - 0.6));
    g.position.set(x, -0.4, z); sahne.add(g);
    const plaka = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.8).rotateX(-Math.PI / 2), kenar); plaka.position.set(x, 0.015, z); sahne.add(plaka);
    tuzaklar.push({ x, z, faz: faz + i * 0.7, g });
  }
}
let anahtarYeri = 0, sonDarbe = 0;
function hapseAt() {
  durum.mahkum = true; durum.x = 13.5; durum.z = -6; durum.h = 0; durum.yaw = Math.PI / 2; durum.pitch = 0;
  anahtarYeri = Math.floor(Math.random() * 4); durum.aranan = durum.aranan.filter(id => id[0] !== 'h'); hud(); kaydet();
}
function ara(a) {
  if (durum.aranan.includes(a.id)) return duyur('You already searched this.');
  durum.aranan.push(a.id);
  const ne = a.hucre === undefined ? a.ne : a.hucre === anahtarYeri ? 'anahtar' : null;
  if (ne === 'anahtar') { durum.anahtar++; duyur('🗝️ You found a key!'); }
  else if (ne === 'iksir') { durum.iksir++; duyur('🧪 You found a healing potion!'); }
  else duyur('Nothing here... keep looking.');
  hud(); kaydet();
}
function kilidiAc() {
  if (!durum.anahtar) return duyur('The door is locked. You need a key.');
  durum.anahtar--; hapisSure = 7; gonderOlay({ olay: 'hapis' }); duyur('🔓 The cell is open!'); hud(); kaydet();
}
function iksirIc() {
  if (!durum.iksir) return duyur('You have no potion.');
  if (durum.can >= 100) return duyur('Your health is already full.');
  durum.iksir--; durum.can = Math.min(100, durum.can + 50); duyur('🧪 +50 health'); hud(); kaydet();
}
function hasar(miktar) {
  durum.can = Math.max(0, durum.can - miktar); sonDarbe = performance.now();
  $('kan').style.opacity = 1; setTimeout(() => $('kan').style.opacity = 0, 250); navigator.vibrate?.(120);
  if (!durum.can) {
    duyur('💀 You fell! You wake up at the start of the hall.');
    const oda = kis(Math.floor(-durum.z / BOY), 0, N - 1);
    durum.can = 100; durum.mahkum = false; durum.x = 0; durum.z = -oda * BOY - 2; durum.h = 0;
  }
  hud(); kaydet();
}
const tuzakYuksek = (t, simdi) => { const f = (simdi / 1000 + t.faz) % 3.5; return f < 1.2 ? 1 : f > 3 ? 0.25 : 0; };

// ---------- tuşlar ve etkileşim ----------
function hedef() {
  const uzak = (x, z) => Math.hypot(durum.x - x, durum.z - z);
  if (Math.abs(durum.x - HAPIS_X) < 2 && durum.z < -3.5 && durum.z > -8.5 && hapisSure <= 0 && (durum.mahkum || (durum.x < HAPIS_X && [...digerleri.values()].some(d => d.m)))) return { ad: 'Unlock door', yap: kilidiAc };
  const a = aramalar.find(a => uzak(a.x, a.z) < 1.8 && !durum.aranan.includes(a.id)); if (a) return { ad: a.ad, yap: () => ara(a) };
  const m = maidler.find(m => uzak(m.x, m.z) < 2.4); if (m) return { ad: 'Talk to ' + m.isim, yap: () => maidKonus(m) };
  return null;
}
const eylem = {
  zipla() { if (!durum.acik && oyunda && durum.h === 0) durum.vy = 4.6; },
  etkiles() { if (!durum.acik && oyunda) { const h = hedef(); h ? h.yap() : duyur('Nothing to use here.'); } },
  esya() { if (!durum.acik && oyunda) iksirIc(); },
  emote() { if (!durum.acik && oyunda) $('emoteMenu').style.display = $('emoteMenu').style.display === 'flex' ? 'none' : 'flex'; }
};
const EMOTLAR = [['👋 Wave', 3], ['🎉 Cheer', 4], ['💃 Dance', 5], ['👍 Yes', 6]];
function emoteYap(i) { durum.emote = EMOTLAR[i][1]; durum.emoteNo++; $('emoteMenu').style.display = 'none'; duyur('You: ' + EMOTLAR[i][0]); }
EMOTLAR.forEach(([ad], i) => { const b = document.createElement('button'); b.textContent = ad; b.onclick = () => emoteYap(i); $('emoteMenu').append(b); });
for (const [id, f] of [['tZipla', 'zipla'], ['tEtkile', 'etkiles'], ['tEsya', 'esya'], ['tEmote', 'emote']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); eylem[f](); });
$('canta').onclick = () => $('envanter').style.display = $('envanter').style.display === 'block' ? 'none' : 'block';
$('kullanIksir').onclick = iksirIc;
$('kullanAnahtar').onclick = () => { const h = hedef(); h?.yap === kilidiAc ? kilidiAc() : duyur('Use the key at the prison cell door.'); };

// ---------- joystick ve bakış ----------
let joyId = null, bakisId = null, jx = 0, jy = 0, bx = 0, by = 0, ox = 0, oy = 0;
const tus = {};
function joyBitir() { joyId = null; jx = jy = 0; Object.assign($('joy').style, { left: '', top: '', bottom: '' }); $('top').style.transform = ''; }
const tuval = renderer.domElement;
tuval.addEventListener('pointerdown', e => {
  if (ekran || durum.acik || !oyunda) return;
  tuval.setPointerCapture(e.pointerId);
  if (e.clientX < innerWidth / 2 && joyId === null) {
    joyId = e.pointerId; ox = e.clientX; oy = e.clientY;
    Object.assign($('joy').style, { left: ox - $('joy').offsetWidth / 2 + 'px', top: oy - $('joy').offsetHeight / 2 + 'px', bottom: 'auto' });
  } else if (bakisId === null) { bakisId = e.pointerId; bx = e.clientX; by = e.clientY; }
});
tuval.addEventListener('pointermove', e => {
  if (e.pointerId === joyId) {
    let dx = e.clientX - ox, dy = e.clientY - oy; const k = Math.min(1, 50 / (Math.hypot(dx, dy) || 1)); dx *= k; dy *= k;
    jx = dx / 50; jy = dy / 50; $('top').style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === bakisId) {
    durum.yaw -= (e.clientX - bx) * 0.007; durum.pitch = kis(durum.pitch - (e.clientY - by) * 0.005, -0.9, 0.9); bx = e.clientX; by = e.clientY;
  }
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) tuval.addEventListener(t, e => { if (e.pointerId === joyId) joyBitir(); if (e.pointerId === bakisId) bakisId = null; });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  tus[e.code] = 1; if (e.repeat) return;
  ({ Space: eylem.zipla, KeyE: eylem.etkiles, KeyQ: eylem.esya, KeyF: eylem.emote })[e.code]?.();
  const n = +e.key; if (n >= 1 && n <= EMOTLAR.length && oyunda && !durum.acik) emoteYap(n - 1);
});
addEventListener('keyup', e => tus[e.code] = 0);
addEventListener('blur', () => { for (const k in tus) tus[k] = 0; joyBitir(); });

// ---------- hareket ve çarpışma ----------
const R = 0.45;
const YURUNEBILIR = [[-GEN + R, GEN - R, SON - 9.5 + R, 4 - R], [GEN - R - 0.1, 10 + R + 0.1, -8 + R, -4 - R], [10 + R, 17 - R, -11 + R, -1 - R]];
const kapaliMi = e => e.kapi === undefined || !kapiAcik(e.kapi);
function carpar(x, z) {
  if (!YURUNEBILIR.some(([a, b, c, d]) => x >= a && x <= b && z >= c && z <= d)) return true;
  if (engeller.some(e => kapaliMi(e) && x > e.x1 - R && x < e.x2 + R && z > e.z1 - R && z < e.z2 + R)) return true;
  // hücre kapısı: kapalıyken mahkûm çıkamaz, dışarıdaki giremez
  return hapisSure <= 0 && (durum.mahkum || durum.x < HAPIS_X) && Math.abs(x - HAPIS_X) < Math.min(R, Math.abs(durum.x - HAPIS_X)) && z > -8 && z < -4;
}
// başka oyuncuların modelleri ara değer alırken kolonların içinden geçmesin
function itekle(p) {
  for (const e of engeller) {
    if (!kapaliMi(e)) continue;
    const s = p.x - (e.x1 - R), sg = e.x2 + R - p.x, o = p.z - (e.z1 - R), a = e.z2 + R - p.z;
    if (s <= 0 || sg <= 0 || o <= 0 || a <= 0) continue;
    const m = Math.min(s, sg, o, a);
    if (m === s) p.x -= s; else if (m === sg) p.x += sg; else if (m === o) p.z -= o; else p.z += a;
  }
}
let yakindaydi = false, sonHud = 0;
function yuru(dt, t) {
  durum.vy -= 13 * dt; durum.h = Math.max(0, durum.h + durum.vy * dt); if (!durum.h) durum.vy = 0;
  const h = durum.acik ? null : hedef();
  $('tEtkile').classList.toggle('hazir', !!h); $('ipucu').textContent = h ? h.ad : ''; $('ipucu').style.display = h ? 'block' : 'none';
  if (durum.acik) return;
  const ix = jx + (tus.KeyD || 0) - (tus.KeyA || 0), iz = jy + (tus.KeyS || 0) - (tus.KeyW || 0);
  const hiz = 4.8 * dt / Math.max(1, Math.hypot(ix, iz)), s = Math.sin(durum.yaw), c = Math.cos(durum.yaw);
  const nx = durum.x + (ix * c + iz * s) * hiz, nz = durum.z + (iz * c - ix * s) * hiz;
  if (!carpar(nx, durum.z)) durum.x = nx;
  if (!carpar(durum.x, nz)) durum.z = nz;
  if (durum.mahkum && durum.x < HAPIS_X - R) { durum.mahkum = false; duyur('You are free!'); hud(); kaydet(); }
  const simdi = Date.now();
  if (t - sonDarbe > 1500 && durum.h < 0.3 && tuzaklar.some(k => tuzakYuksek(k, simdi) === 1 && Math.abs(durum.x - k.x) < 1.35 && Math.abs(durum.z - k.z) < 0.85)) hasar(25);
  const i = npcNo(), yakin = !durum.mahkum && i >= 0 && Math.hypot(durum.x - nokta[i].x, durum.z - nokta[i].z) < 2.2;
  if (yakin && !yakindaydi) { diyalogAc('Demoman'); nokta[i].s.visible = false; sor(i); }
  yakindaydi = yakin;
  if (!durum.bitti && i < 0 && durum.z < bitisZ) { durum.bitti = Math.round((Date.now() - durum.basla) / 1000); hud(); kaydet(); }
  if (t - sonHud > 500) { sonHud = t; hud(); }
}

// ---------- ağ: ücretsiz MQTT sunucuları ----------
const SUNUCULAR = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
if (location.hostname === 'localhost' && P.get('broker')) SUNUCULAR.splice(0, 2, P.get('broker'));
const digerleri = new Map();
let istemci = null, oda = '', sunucu = 0;
const kimlik = Math.random().toString(36).slice(2, 10);
const kanal = () => `kaleoyunu/v3/${oda}/o/`;
function baglan(degisti) {
  return new Promise((tamam, hata) => {
    const c = mqtt.connect(SUNUCULAR[sunucu], { clientId: 'kale_' + kimlik, connectTimeout: 7000, reconnectPeriod: 2500, will: { topic: kanal() + kimlik, payload: '', qos: 0, retain: false } });
    const sure = setTimeout(() => { c.end(true); hata(new Error('timeout')); }, 8000);
    c.on('connect', () => { clearTimeout(sure); c.subscribe(kanal() + '+', () => { istemci = c; degisti?.(true); tamam(); }); });
    c.on('offline', () => degisti?.(false));
    c.on('message', (konu, veri) => mesaj(konu.slice(kanal().length), veri.toString()));
  });
}
const sayi = (v, a, b) => Number.isFinite(v) ? kis(v, a, b) : 0;
function mesaj(id, metin) {
  if (id === kimlik) return;
  let v = null; try { v = JSON.parse(metin); } catch {}
  let d = digerleri.get(id);
  if (!v) { if (d) sil(id); return; }
  if (v.olay === 'hapis') { hapisSure = 7; return; }
  if (!d) {
    if (digerleri.size >= 8) return;
    const k = sayi(v.k | 0, 0, 3), ad = String(v.ad || 'Player').slice(0, 14);
    const g = karakter(TIPLER[k]); etiket(ad, g);
    d = { ad, k, g, iz: [], emoteNo: v.en | 0, yan: v.yan | 0, yanlisAn: -1e9 }; digerleri.set(id, d);
  }
  const simdi = performance.now(), yan = sayi(v.yan | 0, 0, 999);
  if (yan > d.yan) d.yanlisAn = simdi;
  if ((v.en | 0) !== d.emoteNo) { d.emoteNo = v.en | 0; emoteOynat(d.g, sayi(v.e | 0, 3, 6)); }
  Object.assign(d, { c: sayi(v.c | 0, 0, sorular.length), yan, b: sayi(v.b | 0, 0, 99999), can: sayi(v.hp | 0, 0, 100), q: sayi(v.q | 0, -1, sorular.length - 1), w: v.w | 0, m: !!v.m, son: simdi });
  d.iz.push({ t: simdi, x: sayi(v.x, -GEN, 17), z: sayi(v.z, SON - 10, 4), h: sayi(v.h, 0, 3), y: sayi(v.y, -1e4, 1e4), p: sayi(v.p, -1, 1) });
  if (d.iz.length > 12) d.iz.shift();
  bayrakEkle(v.f | 0);
}
function sil(id) { const d = digerleri.get(id); if (!d) return; sahne.remove(d.g); digerleri.delete(id); if (takip === id) takip = null; }
const aciFark = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
// paketler arasını yumuşatmak için 120 ms geriden ara değer alınır
function araDeger(d, t) {
  const z = t - 120, iz = d.iz; let i = iz.length - 1;
  while (i > 0 && iz[i - 1].t > z) i--;
  const b = iz[i], a = iz[i - 1] || b, k = b.t === a.t ? 1 : kis((z - a.t) / (b.t - a.t), 0, 1), l = (x, y) => x + (y - x) * k;
  return { x: l(a.x, b.x), z: l(a.z, b.z), h: l(a.h, b.h), y: a.y + aciFark(b.y, a.y) * k, p: l(a.p, b.p) };
}
const yayinEt = veri => istemci?.publish(kanal() + kimlik, veri);
function gonderOlay(o) { yayinEt(JSON.stringify(o)); }
let sonGonder = 0, sonVeri = '';
function yayinla(t) {
  if (!istemci || !ben || !oyunda) return;
  const veri = JSON.stringify({ ad: ben.ad, k: ben.k, x: +durum.x.toFixed(2), z: +durum.z.toFixed(2), h: +durum.h.toFixed(2), y: +durum.yaw.toFixed(2), p: +durum.pitch.toFixed(2),
    c: durum.cozulen, yan: durum.yanlis, b: durum.bitti, f: bayrak, hp: durum.can, q: durum.soru, w: durum.elenen, m: +durum.mahkum, e: durum.emote, en: durum.emoteNo });
  if (t - sonGonder < 70 || (veri === sonVeri && t - sonGonder < 1000)) return;
  sonGonder = t; sonVeri = veri; yayinEt(veri);
}
const ALANLAR = ['cozulen', 'yanlis', 'bitti', 'x', 'z', 'basla', 'can', 'mahkum', 'anahtar', 'iksir', 'aranan'];
function kaydet() { if (tek) return; try { sessionStorage.setItem('kale_' + oda, JSON.stringify({ ...Object.fromEntries(ALANLAR.map(k => [k, durum[k]])), bayrak, anahtarYeri })); } catch {} }
function yukleKayit() {
  try { const k = JSON.parse(sessionStorage.getItem('kale_' + oda)); if (!k) return false;
    ALANLAR.forEach(a => { if (k[a] !== undefined) durum[a] = k[a]; }); bayrakEkle(k.bayrak | 0); anahtarYeri = k.anahtarYeri | 0; return true; } catch { return false; }
}

// ---------- oyun sonu: herkes çıkınca ----------
let hepsiAn = 0;
function sonKontrol(t) {
  const hepsi = [...digerleri.values()].map(d => ({ ad: d.ad, b: d.b, yan: d.yan }));
  if (ben && oyunda) hepsi.push({ ad: ben.ad, b: durum.bitti, yan: durum.yanlis });
  const bitti = hepsi.length && hepsi.every(o => o.b);
  if (!bitti) { hepsiAn = 0; return; }
  hepsiAn ||= t;
  if (bitisGosterildi || t - hepsiAn < 1500) return;
  bitisGosterildi = true; joyBitir(); arayuz(false); $('diyalog').style.display = 'none'; $('ust').style.display = 'none';
  $('sonuc').replaceChildren(...hepsi.sort((a, b) => a.b - b.b).map((o, n) => { const li = document.createElement('div'); li.textContent = `${['🥇', '🥈', '🥉', '🏅'][n] || '🏅'} ${o.ad} · ${o.b}s · mistakes: ${o.yan}`; return li; }));
  $('zafer').style.display = 'flex';
}
$('bKapat').onclick = () => { $('zafer').style.display = 'none'; $('ust').style.display = ''; if (!ekran) arayuz(true); };

// ---------- sunum ekranı ----------
let panelImza = '', izleImza = '';
function panel() {
  const sira = [...digerleri].sort((a, b) => (a[1].b || 1e9) - (b[1].b || 1e9) || b[1].c - a[1].c);
  const durumu = d => d.b ? ` · 🏁 ${d.b}s` : d.q >= 0 ? ` · answering Q${d.q + 1}` : d.m ? ' · 🔒 prison' : '';
  const imza = takip + JSON.stringify(sira.map(([id, d]) => [id, d.c, d.yan, d.can, durumu(d)]));
  if (imza === panelImza) return; panelImza = imza;
  const yap = (yazi, id) => { const b = document.createElement('button'); b.textContent = (takip === id ? '▶ ' : '') + yazi; b.onpointerdown = () => takip = id; return b; };
  $('liste').replaceChildren(yap("Bird's-eye view", null), ...sira.map(([id, d]) => yap(`${d.ad}: ${d.c}/${sorular.length} · ✗${d.yan} · ❤${d.can}${durumu(d)}`, id)));
}
// izlenen oyuncunun gördüğü soru moderatörde de görünür
function izleSoru(t) {
  const d = takip && digerleri.get(takip), yanlis = d && t - d.yanlisAn < 4000;
  const imza = d && (d.q >= 0 || yanlis) ? `${takip}|${d.q}|${d.w}|${yanlis}` : '';
  if (imza === izleImza) return; izleImza = imza;
  $('diyalog').style.display = imza ? 'block' : 'none'; if (!imza) return;
  $('isim').textContent = `Demoman → ${d.ad}`; $('secenekler').replaceChildren();
  portre(yanlis ? O.yanlisResim : O.soruResmi);
  if (yanlis) { $('metin').textContent = `${d.ad} gave a wrong answer and goes to prison!`; return; }
  const s = sorular[d.q]; $('metin').textContent = s.soru;
  s.cevaplar.forEach((c, n) => dugme(`${d.w & (1 << n) ? '✗ ' : ''}${'ABCD'[n]}) ${c}`, () => {}).disabled = !!(d.w & (1 << n)));
}
async function ekranBaslat() {
  ekran = true; $('menu').style.display = 'none'; $('panel').style.display = 'block'; arayuz(false); document.body.classList.add('ekran'); $('ust').textContent = 'Connecting...';
  const harf = 'ABCDEFGHJKLMNPRSTUVYZ';
  oda = sessionStorage.getItem('kale_oda') || Array.from({ length: 4 }, () => rastgele(harf)).join('');
  sessionStorage.setItem('kale_oda', oda);
  for (sunucu = 0; sunucu < SUNUCULAR.length; sunucu++) {
    try { await baglan(ac => $('durumYazi').textContent = ac ? 'Scan the QR code to join' : 'Connection lost, retrying...'); break; } catch {}
  }
  if (!istemci) { $('ust').textContent = 'Could not reach the game server. Check the internet and reload.'; return; }
  const adres = new URL(location.href); adres.search = ''; adres.searchParams.set('oda', oda); if (sunucu) adres.searchParams.set('s', sunucu);
  if (P.get('broker')) adres.searchParams.set('broker', P.get('broker'));
  QRCode.toCanvas($('qr'), adres.href, { width: 200, margin: 1 }); $('kod').textContent = oda; $('ust').textContent = '';
  tavan.visible = false; oyunda = true; $('qr').dataset.adres = adres.href;
}

// ---------- giriş ve tam ekran ----------
const dokunmatik = matchMedia('(pointer: coarse)').matches;
function tamEkran() { const e = document.documentElement; if (!document.fullscreenElement) e.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); }
$('bTam').onclick = () => document.fullscreenElement ? document.exitFullscreen() : e_tam();
function e_tam() { document.documentElement.requestFullscreen ? tamEkran() : duyur('iPhone: tap Share, then "Add to Home Screen" for full screen.'); }
// yatay çevrildiyse ilk dokunuşta tam ekrana geç
addEventListener('pointerup', () => { if (dokunmatik && oyunda && !ekran && innerWidth > innerHeight) tamEkran(); });
function oyuncuBaslat() {
  $('menu').style.display = 'none'; $('giris').style.display = 'flex';
  let secili = Math.floor(Math.random() * 4);
  const ciz = () => $('secim').replaceChildren(...TIPLER.map((t, i) => { const b = document.createElement('button'); b.textContent = t.ad; b.className = i === secili ? 'secili' : ''; b.onclick = () => { secili = i; ciz(); }; return b; }));
  ciz();
  $('bGir').onclick = async () => {
    ses.resume(); window.speechSynthesis?.speak(new SpeechSynthesisUtterance(''));
    if (dokunmatik) tamEkran();
    ben = { ad: $('ad').value.trim() || 'Player', k: secili };
    $('bGir').disabled = true; $('bGir').textContent = 'Connecting...';
    let kayitli = false;
    if (!tek) {
      try { await baglan(); } catch { $('bGir').disabled = false; $('bGir').textContent = 'Connection failed, tap to retry'; return; }
      await new Promise(r => setTimeout(r, 1300));
      if (digerleri.size >= 4) { istemci.end(); istemci = null; $('bGir').textContent = 'This room is full (4 players)'; return; }
      kayitli = yukleKayit();
    }
    if (!kayitli) { durum.x = (Math.random() - 0.5) * 3; durum.basla = Date.now(); }
    oyunda = true; $('giris').style.display = 'none'; arayuz(true); $('bTam').style.display = 'block'; hud();
    [...O.yanlisSesler, ...sorular.map(s => s.ses).filter(Boolean)].forEach(yukleSes);
  };
}

// ---------- döngü ----------
let once = performance.now(), kare = 0, olcum = once, sinema = 0;
const goz = new THREE.Vector3(), gozQ = new THREE.Quaternion(), sinemaYer = new THREE.Vector3(), sinemaQ = new THREE.Quaternion(), bakM = new THREE.Matrix4(), UST = new THREE.Vector3(0, 1, 0);
function dongu(t) {
  const dt = Math.min(0.1, (t - once) / 1000); once = t;
  // çözünürlük telefonun hızına göre ayarlanır
  if (++kare >= 90) { const fps = kare * 1000 / (t - olcum); kare = 0; olcum = t;
    if (fps < 30 && dpr > 0.75) { dpr = Math.max(0.75, dpr * 0.85); boyutla(); } else if (fps > 55 && dpr < ENYUKSEK) { dpr = Math.min(ENYUKSEK, dpr * 1.1); boyutla(); } }
  for (const [id, d] of digerleri) {
    if (t - d.son > 15000) { sil(id); continue; }
    const g = d.g, r = d.r = araDeger(d, t), p = { x: r.x, z: r.z }; itekle(p);
    const hiz = Math.hypot(p.x - g.position.x, p.z - g.position.z) / (dt || 1);
    g.position.set(p.x, r.h, p.z);
    bakisAyarla(g, r.y, r.p, hiz > 0.4, dt);
    canlandir(g, dt, hiz);
    g.visible = takip !== id; g.scale.setScalar(ekran && !takip ? 2.6 : 1);
  }
  const izlenen = ekran ? (takip && digerleri.get(takip)) : null;
  const hx = izlenen ? izlenen.r.x : durum.x, hz = izlenen ? izlenen.r.z : durum.z;
  for (const m of maidler) {
    const yakin = Math.hypot(hx - m.x, hz - m.z) < 5;
    bakisAyarla(m.g, yakin ? Math.atan2(hx - m.x, hz - m.z) - Math.PI : m.g.userData.govde ?? 0, 0, konusan === m, dt);
    m.g.userData.konusuyor = konusan === m;
    canlandir(m.g, dt, 0);
  }
  if (ekran) {
    panel(); izleSoru(t);
    if (izlenen) {
      const r = izlenen.r;
      kamera.fov = 72; kamera.position.set(r.x, 1.65 + r.h, r.z); kamera.rotation.set(r.p, r.y, 0); tavan.visible = true; sis.density = SIS; ortam.intensity = ORTAM;
    } else {
      const orta = (4 + SON - 10) / 2, uzun = 14 - SON, yariY = Math.tan(20 * Math.PI / 180), pay = Math.min(0.45, 250 / innerWidth);
      const u = Math.max(uzun / (2 * yariY * kamera.aspect * (1 - pay)), 30 / (2 * yariY));
      kamera.fov = 40; kamera.position.set(u * 0.45 + 2, u * 0.95, orta + uzun * pay / 2); kamera.lookAt(2, 0, orta + uzun * pay / 2);
      tavan.visible = false; sis.density = 0; ortam.intensity = 4.5;
    }
    kamera.updateProjectionMatrix(); ok.visible = false;
  } else {
    if (oyunda) yuru(dt, t);
    goz.set(durum.x, 1.65 + durum.h, durum.z); gozQ.setFromEuler(kamera.rotation.set(durum.pitch, durum.yaw, 0));
    // maid ile konuşurken yakın plan
    sinema = kis(sinema + (konusan ? dt : -dt) * 2.2, 0, 1);
    if (konusan) {
      const m = konusan, a = m.g.rotation.y;
      sinemaYer.set(m.x + Math.sin(a) * 1.25 + Math.cos(a) * 0.25, 1.6, m.z + Math.cos(a) * 1.25 - Math.sin(a) * 0.25);
      sinemaQ.setFromRotationMatrix(bakM.lookAt(sinemaYer, { x: m.x, y: kamera.aspect < 1 ? 1.28 : 1.42, z: m.z }, UST));
    }
    const k = sinema * sinema * (3 - 2 * sinema);
    kamera.position.lerpVectors(goz, sinemaYer, k); kamera.quaternion.slerpQuaternions(gozQ, sinemaQ, k);
    const fov = 72 - 30 * k; if (kamera.fov !== fov) { kamera.fov = fov; kamera.updateProjectionMatrix(); }
    const i = npcNo(); ok.visible = !durum.bitti && !durum.acik && !durum.mahkum && oyunda;
    ok.position.set(i < 0 ? 0 : nokta[i].x, 2.8 + Math.sin(t / 250) * 0.15, i < 0 ? bitisZ : nokta[i].z); ok.rotation.y = t / 400;
    yayinla(t);
  }
  sonKontrol(t);
  kapilar.forEach((k, i) => { if (kapiAcik(i)) k.position.y = Math.min(3.7, k.position.y + dt * 2.2); });
  hapisSure = Math.max(0, hapisSure - dt);
  hapisKapi.position.y = kis(hapisKapi.position.y + (hapisSure > 0 ? 3 : -3) * dt, 0, 3.7);
  for (const a of aramalar) if (a.kapak) a.kapak.rotation.x = kis(a.kapak.rotation.x + (durum.aranan.includes(a.id) ? -4 : 4) * dt, -1.7, 0);
  const simdi = Date.now();
  for (const k of tuzaklar) k.g.position.y += (-0.4 + tuzakYuksek(k, simdi) * 0.72 - k.g.position.y) * Math.min(1, dt * 18);
  fener.position.copy(kamera.position); fener.intensity = ekran && !izlenen ? 0 : 10;
  for (const a of alevler) { const f = 1 + 0.09 * Math.sin(t / 90 + a.faz) + 0.06 * Math.sin(t / 37 + a.faz * 3); a.s.scale.set(a.b * f, a.b * 1.3 * f, 1); }
  // en yakın 3 meşaleye gerçek ışık ver
  const yakinlar = alevler.map(a => [(a.x - kamera.position.x) ** 2 + (a.z - kamera.position.z + 3 * Math.cos(kamera.rotation.y)) ** 2, a]).sort((a, b) => a[0] - b[0]);
  havuz.forEach((l, i) => { const a = yakinlar[i][1]; l.position.set(a.x * 0.94, a.y + 0.2, a.z); l.intensity = 20 * (1 + 0.08 * Math.sin(t / 80 + a.faz * 2)); });
  renderer.render(sahne, kamera);
}

async function basla() {
  [...O.dogruResimler, O.yanlisResim].forEach(u => new Image().src = u);
  const animler = ['Idle_Loop', 'Walk_Loop', 'Idle_Talking_Loop', 'High_Wave', 'Victory_Cheer', 'Festival_Step', 'Yes'];
  const adlar = ['erkek_bas', 'erkek_koylu', 'erkek_sac1', 'erkek_sac2', 'kadin_bas', 'kadin_koylu', 'kadin_sac1', 'kadin_sac2', ...animler.map(a => 'anim_' + a), 'fici', 'mangal', 'kafatasi', 'kafes', 'mesale'];
  await Promise.all(adlar.map(async a => gltf[a] = await yukle.loadAsync(`modeller/${a}.glb`)));
  // yalnız kemik dönüşleri ve leğen kemiği konumu: kadın ve erkek iskeletine aynı animasyon uyar
  klipler = animler.map(n => { const k = gltf['anim_' + n].animations[0].clone();
    k.tracks = k.tracks.filter(tr => !/^(Head|root)\./.test(tr.name) && (tr.name.endsWith('.quaternion') || tr.name === 'pelvis.position')); return k; });
  kur(); noktaKur(); birlestir(sahne); birlestir(tavan); kapilar.forEach(birlestir); etkilesimKur(); maidKur();
  renderer.setAnimationLoop(dongu);
  $('ust').textContent = '';
  $('bEkran').onclick = ekranBaslat;
  $('bKod').onclick = () => { const k = $('oda').value.trim().toUpperCase(); if (k.length === 4) { oda = k; oyuncuBaslat(); } };
  $('bTek').onclick = () => { tek = true; oyuncuBaslat(); };
  if (P.has('ekran')) ekranBaslat();
  else if (P.get('oda')) { oda = P.get('oda').toUpperCase().slice(0, 4); sunucu = kis(+P.get('s') || 0, 0, SUNUCULAR.length - 1); oyuncuBaslat(); }
  else if (P.has('test')) { tek = true; oyuncuBaslat(); }
  else $('menu').style.display = 'flex';
  window.oyun = { durum, renderer, digerleri, kamera, kapiAcik, get hapisSure() { return hapisSure; }, get anahtarYeri() { return anahtarYeri; }, eylem, maidler };
}
basla().catch(e => $('ust').textContent = 'Error: ' + e.message);
