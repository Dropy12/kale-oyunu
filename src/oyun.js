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
    color = mix( vec3( l ), color, 0.95 );
    color *= mix( vec3( 0.86, 0.95, 1.14 ), vec3( 1.09, 1.0, 0.89 ), smoothstep( 0.02, 0.45, l ) );
    return clamp( ( color - 0.16 ) * 1.08 + 0.16, 0.0, 1.0 );
  }`);
const renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
let dpr = Math.min(devicePixelRatio, 1.25);
const boyutla = () => { renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight); };
boyutla();
renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.25;
renderer.domElement.id = 'sahne'; document.body.prepend(renderer.domElement);
const sahne = new THREE.Scene(); sahne.background = new THREE.Color(0x07080b);
const sis = sahne.fog = new THREE.FogExp2(0x07080b, 0.03);
const kamera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 400); kamera.rotation.order = 'YXZ';
addEventListener('resize', () => { kamera.aspect = innerWidth / innerHeight; kamera.updateProjectionMatrix(); boyutla(); });
const ortam = new THREE.HemisphereLight(0x93a8d8, 0x2c2620, 1.0); sahne.add(ortam);
const fener = new THREE.PointLight(0xffe2c4, 9, 12, 1.4); sahne.add(fener);
const havuz = Array.from({ length: 3 }, () => { const l = new THREE.PointLight(0xffa45c, 24, 16, 1.6); sahne.add(l); return l; });

// ---------- dokular (Poly Haven, fotoğraf taraması) ----------
const doku = new THREE.TextureLoader();
function malzeme(ad, ek = {}) {
  const yap = (tur, srgb) => { const t = doku.load(`dokular/${ad}_${tur}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const orm = yap('orm');
  return new THREE.MeshStandardMaterial({ map: yap('color', true), normalMap: yap('normal'), aoMap: orm, roughnessMap: orm, metalnessMap: orm, vertexColors: true, ...ek });
}
const duvarM = malzeme('castle_wall'), zeminM = malzeme('flagstone'), tavanM = malzeme('dark_stone'), ahsapM = malzeme('planks'), demirM = malzeme('iron', { metalness: 1 });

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
  for (const x of [-GEN - 0.5, GEN + 0.5]) blok(x, YUK / 2, orta, 1, YUK, uzun, duvarM);
  blok(0, YUK / 2, 4.5, GEN * 2, YUK, 1, duvarM); blok(0, YUK / 2, SON - 10.5, GEN * 2, YUK, 1, duvarM);
  for (let z = -2; z > SON - 10; z -= 6) {
    blok(0, YUK - 0.25, z, GEN * 2, 0.5, 0.5, ahsapM, tavan, 2);
    for (const x of [-GEN + 0.15, GEN - 0.15]) blok(x, YUK / 2, z, 0.35, YUK, 0.7, tavanM);
  }
  for (let i = 0; i < N; i++) {
    const z0 = -i * BOY, z = z0 - BOY;
    for (const s of [-1, 1]) { blok(s * 5.5, YUK / 2, z, 7, YUK, 1.2, duvarM); engel(s * 5.5, z, 7, 1.2);
      blok(s * 2.15, 2, z, 0.5, 4, 1.5, tavanM); }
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
    eylem.forEach((e, i) => { e.play(); e.setEffectiveWeight(i ? 0 : 1); e.time = Math.random() * 0.01; });
    mikser.push({ mx, eylem }); grup.add(o);
  }
  grup.userData = { mikser, yuru: 0 }; sahne.add(grup); return grup;
}
function canlandir(g, dt, hiz) {
  const u = g.userData; u.yuru += ((hiz > 0.4 ? 1 : 0) - u.yuru) * Math.min(1, dt * 8);
  u.konus = (u.konus || 0) + ((u.konusuyor ? 1 : 0) - (u.konus || 0)) * Math.min(1, dt * 6);
  for (const { mx, eylem } of u.mikser) { eylem[0].setEffectiveWeight((1 - u.yuru) * (1 - u.konus)); eylem[1].setEffectiveWeight(u.yuru); eylem[2].setEffectiveWeight((1 - u.yuru) * u.konus); mx.update(dt); }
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
    const k = new THREE.Box3().setFromObject(g.children[0]); basligi.position.set(0, k.max.y - 0.082, -0.02); g.add(basligi);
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

// ---------- oyuncu durumu ve diyalog ----------
const durum = { x: 0, z: 1.5, yaw: 0, pitch: 0, cozulen: 0, yanlis: 0, bitti: 0, acik: false, basla: Date.now() };
let ben = null, ekran = false, tek = false, takip = null, oyunda = false;
const npcNo = () => sinir.findIndex(s => durum.cozulen < s);
const kapiAcik = [];
function kapilariGuncelle(c) { sinir.forEach((s, i) => { if (c >= s) kapiAcik[i] = true; }); }
function hud() {
  const i = npcNo();
  $('ust').textContent = durum.bitti ? `You escaped! Time: ${durum.bitti}s · Mistakes: ${durum.yanlis}`
    : i < 0 ? 'All gates are open. Escape into the light!' : `Find the "?" · Questions ${durum.cozulen}/${sorular.length}`;
}
function portre(u) { const img = $('portre'); img.style.display = u ? 'block' : 'none'; if (u && img.getAttribute('src') !== u) img.src = u; }
function dugme(yazi, islev, sinif = '') { const b = document.createElement('button'); b.textContent = yazi; b.className = sinif; b.onclick = () => islev(b); $('secenekler').append(b); return b; }
function diyalogAc(isim) { durum.acik = true; joyBitir(); bakisId = null; $('isim').textContent = isim; $('diyalog').style.display = 'block'; $('ust').style.display = $('joy').style.display = $('konus').style.display = 'none'; $('secenekler').replaceChildren(); }
function kapat() { sustur(); durum.acik = false; $('diyalog').style.display = 'none'; $('ust').style.display = ''; $('joy').style.display = 'block'; nokta.forEach(n => n.s.visible = true); hud(); }
function sor(i) {
  const s = sorular[durum.cozulen];
  portre(O.soruResmi); $('metin').textContent = s.soru; $('secenekler').replaceChildren();
  s.cevaplar.forEach((c, n) => dugme(`${'ABCD'[n]}) ${c}`, b => {
    if (n + 1 !== s.dogru) {
      b.disabled = true; durum.yanlis++; portre(O.yanlisResim); cal(rastgele(O.yanlisSesler));
      $('metin').textContent = 'Not quite, try again!\n\n' + s.soru; return;
    }
    sustur(); durum.cozulen++; kaydet();
    portre(rastgele(O.dogruResimler.filter(r => r !== $('portre').getAttribute('src')))); $('secenekler').replaceChildren();
    if (durum.cozulen >= sinir[i]) { kapilariGuncelle(durum.cozulen); $('metin').textContent = 'Correct! The gate is open. Off you go!'; dugme('Continue', kapat); }
    else { $('metin').textContent = 'Correct!'; dugme('Next question', () => sor(i)); }
  }, 'cevap'));
  if (s.ses) { dugme('🔊 Listen again', () => cal(s.ses), 'tekrar'); cal(s.ses); } else sustur();
}
let yakinMaid = null;
function maidKonus(m) {
  diyalogAc(m.isim); portre(null);
  const goster = () => { const s = m.satirlar[m.sira++ % m.satirlar.length]; $('metin').textContent = s.yazi; s.ses ? cal(s.ses) : oku(s.yazi); };
  dugme('Tell me more', goster); dugme('Bye', kapat); goster();
}
$('konus').onclick = () => yakinMaid && !durum.acik && maidKonus(yakinMaid);

// ---------- kontroller ----------
let joyId = null, bakisId = null, jx = 0, jy = 0, bx = 0, by = 0, ox = 0, oy = 0;
const tus = {};
function joyBitir() { joyId = null; jx = jy = 0; Object.assign($('joy').style, { left: '', top: '', bottom: '' }); $('top').style.transform = ''; }
const tuval = renderer.domElement;
tuval.addEventListener('pointerdown', e => {
  if (ekran || durum.acik || !oyunda) return;
  tuval.setPointerCapture(e.pointerId);
  if (e.clientX < innerWidth / 2 && joyId === null) {
    joyId = e.pointerId; ox = e.clientX; oy = e.clientY;
    Object.assign($('joy').style, { left: ox - 67 + 'px', top: oy - 67 + 'px', bottom: 'auto' });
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
for (const t of ['pointerup', 'pointercancel']) tuval.addEventListener(t, e => { if (e.pointerId === joyId) joyBitir(); if (e.pointerId === bakisId) bakisId = null; });
addEventListener('keydown', e => tus[e.code] = 1); addEventListener('keyup', e => tus[e.code] = 0);

const carpar = (x, z) => engeller.some(e => !(e.kapi !== undefined && kapiAcik[e.kapi]) && x > e.x1 - 0.35 && x < e.x2 + 0.35 && z > e.z1 - 0.35 && z < e.z2 + 0.35) || Math.abs(x) > GEN - 0.4 || z > 3.6 || z < SON - 9.4;
let yakindaydi = false;
function yuru(dt) {
  if (durum.acik) return;
  const ix = jx + (tus.KeyD || 0) - (tus.KeyA || 0), iz = jy + (tus.KeyS || 0) - (tus.KeyW || 0);
  const hiz = 4.8 * dt / Math.max(1, Math.hypot(ix, iz)), s = Math.sin(durum.yaw), c = Math.cos(durum.yaw);
  const nx = durum.x + (ix * c + iz * s) * hiz, nz = durum.z + (iz * c - ix * s) * hiz;
  if (!carpar(nx, durum.z)) durum.x = nx;
  if (!carpar(durum.x, nz)) durum.z = nz;
  yakinMaid = maidler.find(m => Math.hypot(durum.x - m.x, durum.z - m.z) < 2.6) || null;
  $('konus').style.display = yakinMaid ? 'block' : 'none';
  const i = npcNo(), yakin = i >= 0 && Math.hypot(durum.x - nokta[i].x, durum.z - nokta[i].z) < 2.2;
  if (yakin && !yakindaydi) { diyalogAc('Demoman'); nokta[i].s.visible = false; sor(i); }
  yakindaydi = yakin;
  if (!durum.bitti && i < 0 && durum.z < bitisZ) { durum.bitti = Math.round((Date.now() - durum.basla) / 1000); kaydet(); hud(); }
}

// ---------- ağ: ücretsiz MQTT sunucuları, hesap ve günlük kişi sınırı yok ----------
const SUNUCULAR = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
if (location.hostname === 'localhost' && P.get('broker')) SUNUCULAR.splice(0, 2, P.get('broker'));
const digerleri = new Map();
let istemci = null, oda = '', sunucu = 0;
const kimlik = Math.random().toString(36).slice(2, 10);
function baglan(mesajGeldi, degisti) {
  return new Promise((tamam, hata) => {
    const kanal = `kaleoyunu/v2/${oda}/o/`;
    const c = mqtt.connect(SUNUCULAR[sunucu], { clientId: 'kale_' + kimlik, connectTimeout: 7000, reconnectPeriod: 2500, will: { topic: kanal + kimlik, payload: '', qos: 0, retain: false } });
    const sure = setTimeout(() => { c.end(true); hata(new Error('timeout')); }, 8000);
    c.on('connect', () => { clearTimeout(sure); c.subscribe(kanal + '+', () => { istemci = c; degisti?.(true); tamam(); }); });
    c.on('offline', () => degisti?.(false));
    c.on('message', (konu, veri) => mesajGeldi(konu.slice(kanal.length), veri.toString()));
  });
}
const sayi = (v, a, b) => Number.isFinite(v) ? kis(v, a, b) : 0;
function mesaj(id, metin) {
  if (id === kimlik) return;
  let v = null; try { v = JSON.parse(metin); } catch {}
  let d = digerleri.get(id);
  if (!v) { if (d) sil(id); return; }
  if (!d) {
    if (digerleri.size >= 8) return;
    const k = sayi(v.k | 0, 0, 3), ad = String(v.ad || 'Player').slice(0, 14);
    const g = karakter(TIPLER[k]); etiket(ad, g); g.position.set(sayi(v.x, -GEN, GEN), 0, sayi(v.z, SON - 10, 4));
    d = { ad, k, g }; digerleri.set(id, d);
  }
  Object.assign(d, { x: sayi(v.x, -GEN, GEN), z: sayi(v.z, SON - 10, 4), y: sayi(v.y, -1e4, 1e4), c: sayi(v.c | 0, 0, sorular.length), yan: sayi(v.yan | 0, 0, 999), b: sayi(v.b | 0, 0, 99999), son: performance.now() });
  if (ekran) kapilariGuncelle(d.c);
}
function sil(id) { const d = digerleri.get(id); if (!d) return; sahne.remove(d.g); digerleri.delete(id); if (takip === id) takip = null; }
let sonGonder = 0, sonVeri = '';
function yayinla(t, zorla) {
  if (!istemci || !ben || !oyunda) return;
  const veri = JSON.stringify({ ad: ben.ad, k: ben.k, x: +durum.x.toFixed(2), z: +durum.z.toFixed(2), y: +durum.yaw.toFixed(2), c: durum.cozulen, yan: durum.yanlis, b: durum.bitti });
  if (!zorla && (t - sonGonder < 100 || (veri === sonVeri && t - sonGonder < 1000))) return;
  sonGonder = t; sonVeri = veri; istemci.publish(`kaleoyunu/v2/${oda}/o/${kimlik}`, veri);
}
function kaydet() { try { sessionStorage.setItem('kale_' + oda, JSON.stringify({ c: durum.cozulen, yan: durum.yanlis, b: durum.bitti, x: durum.x, z: durum.z, basla: durum.basla })); } catch {} }

// ---------- sunum ekranı ----------
let panelImza = '';
function panel() {
  const sira = [...digerleri].sort((a, b) => (a[1].b || 1e9) - (b[1].b || 1e9) || b[1].c - a[1].c);
  const imza = takip + JSON.stringify(sira.map(([id, d]) => [id, d.c, d.yan, d.b]));
  if (imza === panelImza) return; panelImza = imza;
  const yap = (yazi, id) => { const b = document.createElement('button'); b.textContent = (takip === id ? '▶ ' : '') + yazi; b.onpointerdown = () => takip = id; return b; };
  $('liste').replaceChildren(yap("Bird's-eye view", null), ...sira.map(([id, d]) => yap(`${d.ad}: ${d.c}/${sorular.length} · ✗${d.yan}${d.b ? ' · 🏁 ' + d.b + 's' : ''}`, id)));
}
async function ekranBaslat() {
  ekran = true; $('menu').style.display = 'none'; $('panel').style.display = 'block'; $('ust').textContent = 'Connecting...';
  const harf = 'ABCDEFGHJKLMNPRSTUVYZ';
  oda = sessionStorage.getItem('kale_oda') || Array.from({ length: 4 }, () => rastgele(harf)).join('');
  sessionStorage.setItem('kale_oda', oda);
  for (sunucu = 0; sunucu < SUNUCULAR.length; sunucu++) {
    try { await baglan(mesaj, ac => $('durumYazi').textContent = ac ? 'Scan the QR code to join' : 'Connection lost, retrying...'); break; } catch {}
  }
  if (!istemci) { $('ust').textContent = 'Could not reach the game server. Check the internet and reload.'; return; }
  const adres = new URL(location.href); adres.search = ''; adres.searchParams.set('oda', oda); if (sunucu) adres.searchParams.set('s', sunucu);
  if (P.get('broker')) adres.searchParams.set('broker', P.get('broker'));
  QRCode.toCanvas($('qr'), adres.href, { width: 200, margin: 1 }); $('kod').textContent = oda; $('ust').textContent = '';
  tavan.visible = false; oyunda = true; $('qr').dataset.adres = adres.href;
}

// ---------- giriş ----------
function oyuncuBaslat() {
  $('menu').style.display = 'none'; $('giris').style.display = 'flex';
  let secili = Math.floor(Math.random() * 4);
  const ciz = () => $('secim').replaceChildren(...TIPLER.map((t, i) => { const b = document.createElement('button'); b.textContent = t.ad; b.className = i === secili ? 'secili' : ''; b.onclick = () => { secili = i; ciz(); }; return b; }));
  ciz();
  $('bGir').onclick = async () => {
    ses.resume(); window.speechSynthesis?.speak(new SpeechSynthesisUtterance(''));
    ben = { ad: $('ad').value.trim() || 'Player', k: secili };
    $('bGir').disabled = true; $('bGir').textContent = 'Connecting...';
    if (!tek) {
      try { await baglan(mesaj); } catch { $('bGir').disabled = false; $('bGir').textContent = 'Connection failed, tap to retry'; return; }
      await new Promise(r => setTimeout(r, 1300));
      if (digerleri.size >= 4) { istemci.end(); istemci = null; $('bGir').textContent = 'This room is full (4 players)'; return; }
      try { Object.entries(JSON.parse(sessionStorage.getItem('kale_' + oda)) || {}).forEach(([k, v]) => durum[{ c: 'cozulen', yan: 'yanlis', b: 'bitti' }[k] || k] = v); } catch {}
    }
    if (!durum.cozulen) { durum.x = (Math.random() - 0.5) * 3; durum.basla = Date.now(); }
    kapilariGuncelle(durum.cozulen); oyunda = true; $('giris').style.display = 'none'; $('joy').style.display = 'block'; hud();
    [...O.yanlisSesler, ...sorular.map(s => s.ses).filter(Boolean)].forEach(yukleSes);
  };
}

// ---------- döngü ----------
let once = performance.now(), kare = 0, olcum = once;
function dongu(t) {
  const dt = Math.min(0.1, (t - once) / 1000); once = t;
  // yavaş telefonlarda çözünürlüğü otomatik düşür
  if (++kare >= 90) { const fps = kare * 1000 / (t - olcum); kare = 0; olcum = t; if (fps < 30 && dpr > 0.6) { dpr = Math.max(0.6, dpr * 0.8); boyutla(); } }
  for (const [id, d] of digerleri) {
    if (t - d.son > 8000) { sil(id); continue; }
    const g = d.g, ex = g.position.x, ez = g.position.z, k = Math.min(1, dt * 10);
    g.position.x += (d.x - ex) * k; g.position.z += (d.z - ez) * k; g.rotation.y = d.y + Math.PI;
    canlandir(g, dt, Math.hypot(g.position.x - ex, g.position.z - ez) / (dt || 1));
    g.visible = takip !== id; g.scale.setScalar(ekran && !takip ? 2.6 : 1);
  }
  const benim = ekran ? (takip && digerleri.get(takip)) : null;
  for (const m of maidler) {
    const hx = benim ? benim.g.position.x : durum.x, hz = benim ? benim.g.position.z : durum.z;
    if (Math.hypot(hx - m.x, hz - m.z) < 5) m.g.rotation.y = Math.atan2(hx - m.x, hz - m.z);
    m.g.userData.konusuyor = durum.acik && yakinMaid === m;
    canlandir(m.g, dt, 0);
  }
  if (ekran) {
    panel();
    if (benim) { kamera.fov = 72; kamera.position.set(benim.g.position.x, 1.65, benim.g.position.z); kamera.rotation.set(-0.05, benim.y, 0); tavan.visible = true; sis.density = 0.03; ortam.intensity = 1.0; }
    else {
      const orta = (4 + SON - 10) / 2, uzun = 14 - SON, yariY = Math.tan(20 * Math.PI / 180), en = innerWidth, pay = Math.min(0.45, 250 / en);
      const h = Math.max(uzun / (2 * yariY * kamera.aspect * (1 - pay)), 24 / (2 * yariY));
      kamera.fov = 40; kamera.position.set(h * 0.45, h * 0.95, orta + uzun * pay / 2); kamera.lookAt(0, 0, orta + uzun * pay / 2);
      tavan.visible = false; sis.density = 0; ortam.intensity = 5;
    }
    kamera.updateProjectionMatrix(); ok.visible = false;
  } else {
    if (oyunda) yuru(dt);
    kamera.position.set(durum.x, 1.65, durum.z); kamera.rotation.set(durum.pitch, durum.yaw, 0);
    const i = npcNo(); ok.visible = !durum.bitti && !durum.acik && oyunda;
    ok.position.set(i < 0 ? 0 : nokta[i].x, 2.8 + Math.sin(t / 250) * 0.15, i < 0 ? bitisZ : nokta[i].z); ok.rotation.y = t / 400;
    yayinla(t);
  }
  kapilar.forEach((k, i) => { if (kapiAcik[i]) k.position.y = Math.min(3.7, k.position.y + dt * 2.2); });
  fener.position.copy(kamera.position); fener.intensity = ekran && !benim ? 0 : 9;
  for (const a of alevler) { const f = 1 + 0.09 * Math.sin(t / 90 + a.faz) + 0.06 * Math.sin(t / 37 + a.faz * 3); a.s.scale.set(a.b * f, a.b * 1.3 * f, 1); }
  // en yakın 3 meşaleye gerçek ışık ver
  const yakinlar = alevler.map(a => [(a.x - kamera.position.x) ** 2 + (a.z - kamera.position.z + 3 * Math.cos(kamera.rotation.y)) ** 2, a]).sort((a, b) => a[0] - b[0]);
  havuz.forEach((l, i) => { const a = yakinlar[i][1]; l.position.set(a.x * 0.94, a.y + 0.2, a.z); l.intensity = 24 * (1 + 0.08 * Math.sin(t / 80 + a.faz * 2)); });
  renderer.render(sahne, kamera);
}

async function basla() {
  [...O.dogruResimler, O.yanlisResim].forEach(u => new Image().src = u);
  const adlar = ['erkek_bas', 'erkek_koylu', 'erkek_sac1', 'erkek_sac2', 'kadin_bas', 'kadin_koylu', 'kadin_sac1', 'kadin_sac2', 'anim_Idle_Loop', 'anim_Walk_Loop', 'anim_Idle_Talking_Loop', 'fici', 'mangal', 'kafatasi', 'kafes', 'mesale'];
  await Promise.all(adlar.map(async a => gltf[a] = await yukle.loadAsync(`modeller/${a}.glb`)));
  // yalnız kemik dönüşleri ve leğen kemiği konumu: kadın ve erkek iskeletine aynı animasyon uyar
  klipler = ['Idle_Loop', 'Walk_Loop', 'Idle_Talking_Loop'].map(n => { const k = gltf['anim_' + n].animations[0].clone();
    k.tracks = k.tracks.filter(tr => !/^(Head|root)\./.test(tr.name) && (tr.name.endsWith('.quaternion') || tr.name === 'pelvis.position')); return k; });
  kur(); noktaKur(); birlestir(sahne); birlestir(tavan); kapilar.forEach(birlestir); maidKur();
  renderer.setAnimationLoop(dongu);
  $('ust').textContent = '';
  $('bEkran').onclick = ekranBaslat;
  $('bKod').onclick = () => { const k = $('oda').value.trim().toUpperCase(); if (k.length === 4) { oda = k; oyuncuBaslat(); } };
  $('bTek').onclick = () => { tek = true; oyuncuBaslat(); };
  if (P.has('ekran')) ekranBaslat();
  else if (P.get('oda')) { oda = P.get('oda').toUpperCase().slice(0, 4); sunucu = kis(+P.get('s') || 0, 0, SUNUCULAR.length - 1); oyuncuBaslat(); }
  else if (P.has('test')) { tek = true; oyuncuBaslat(); }
  else $('menu').style.display = 'flex';
  window.oyun = { durum, renderer, digerleri, kamera, karakter, canlandir, TIPLER, sahne, ortam, fener, maidler };
}
basla().catch(e => $('ust').textContent = 'Error: ' + e.message);
