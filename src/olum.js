// Can kaybı, ölüm ve Azrail
import * as THREE from 'three';
import { clone as iskeletKopyala } from 'three/addons/utils/SkeletonUtils.js';
import { sahne, fener } from './sahne.js';
import { O, G, durum, digerleri, BOLUM, ARENA, BIT, bolumNo, bayrakVar, kareler, olaylar, KAT } from './temel.js';
import { gltf, modelYukle } from './yapi.js';
import { duyur, hud, kanFlas, karart, diyalogAc, kapat, portre, dugme, metin, secenekleriSil } from './arayuz.js';
import { cal, oku } from './ses.js';
import { kaydet } from './ag.js';

let korumaSonu = 0;
export const korumaVer = (ms = 3000) => korumaSonu = performance.now() + ms;

export function hasar(miktar) {
  if (durum.olu || durum.azrail || G.kilit || durum.bitti || performance.now() < korumaSonu) return;
  durum.can = Math.max(0, durum.can - miktar); kanFlas();
  if (durum.can) { hud(); return kaydet(); }
  olaylar.olmeden?.();   // açık pencereleri ve merdiven gibi durumları bırak
  if (durum.kat === 0 && bolumNo(durum.z) === ARENA && !bayrakVar(BIT.BOSS)) arenadaOl(); else siradanOlum();
  hud(); kaydet();
}

// boss dışında ölen: Azrail bir görünür, oyuncu bölümün başında kendine gelir
function siradanOlum() {
  durum.azrail = true; azrailiOnume(); duyur('💀 The Reaper looms... "Not yet, peasant."', 2800);
  setTimeout(() => karart(() => {
    const b = BOLUM[durum.kat ? 2 : bolumNo(durum.z)];
    Object.assign(durum, { azrail: false, can: 100, kat: 0, x: 0, z: b.z0 - 2, zip: 0, vy: 0, mahkum: false, kafesli: false });
    G.konusan = null; korumaVer(); kaydet();
  }), 2200);
}

function yasamaDon(yazi) {
  durum.azrail = false; durum.can = 60; korumaVer(3500); duyur(yazi); hud(); kaydet();
}
function arenadaOl() {
  if (durum.totem) { durum.totem--; return yasamaDon('🗿 Your revival totem shatters and brings you back!'); }
  durum.azrail = true; durum.can = 0;
  const no = Math.floor(Math.random() * O.azrailSorulari.length), s = O.azrailSorulari[no];
  azrailiOnume(); durum.soru = 100 + no;
  diyalogAc('The Grim Reaper', 'azrail'); portre(null); metin(s.soru); secenekleriSil();
  s.ses ? cal(s.ses) : oku(s.soru, true);
  s.cevaplar.forEach((c, n) => dugme(`${'ABCD'[n]}) ${c}`, () => {
    secenekleriSil();
    if (n + 1 === s.dogru) {
      metin('"Hmph. Your time has not come... yet."'); dugme('Return to the fight', () => { kapat(); yasamaDon('You are back!'); });
    } else {
      durum.olu = true; metin('"Wrong. Your soul stays with me."');
      dugme('Watch your friends', () => { durum.azrail = false; kapat(); }); kaydet();
    }
    durum.soru = -1; hud();
  }, 'cevap'));
}

// ---------- Azrail modeli ----------
export async function azrailHazirla() { await modelYukle(['azrail', 'azrail_Flying_Idle']); }
const tirpanM = new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: 0.9, roughness: 0.3, emissive: 0x2a3550, side: THREE.DoubleSide });
function azrailYap() {
  const g = new THREE.Group(), o = iskeletKopyala(gltf.azrail.scene);
  o.updateMatrixWorld(true);
  const k = new THREE.Box3().setFromObject(o), s = 1.7 / (k.max.y - k.min.y);
  o.scale.multiplyScalar(s); o.position.y = 0.75 - k.min.y * s; o.traverse(m => { if (m.isMesh) m.frustumCulled = false; }); g.add(o);
  const mx = new THREE.AnimationMixer(o); mx.clipAction(gltf.azrail_Flying_Idle.animations[0]).play();
  // tırpan
  const tirpan = new THREE.Group(); tirpan.position.set(0.78, 1.45, 0.15); tirpan.rotation.z = -0.12; g.add(tirpan);
  const sap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.3, 8), new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.9 })); tirpan.add(sap);
  const sekil = new THREE.Shape(); sekil.moveTo(0, 0); sekil.quadraticCurveTo(-0.55, 0.22, -1.05, -0.28); sekil.quadraticCurveTo(-0.55, 0.02, 0, -0.17);
  const agiz = new THREE.Mesh(new THREE.ExtrudeGeometry(sekil, { depth: 0.015, bevelEnabled: false }), tirpanM); agiz.position.set(0.02, 1.15, -0.008); tirpan.add(agiz);
  g.userData.mx = mx; sahne.add(g); return g;
}
const gruplar = new Map();   // oyuncu kimliği -> Azrail
function azrailKoy(kim, x, z, kat, bakX, bakZ) {
  let g = gruplar.get(kim);
  if (!g) gruplar.set(kim, g = azrailYap());
  g.position.set(x, kat * KAT, z); g.rotation.y = Math.atan2(bakX - x, bakZ - z); g.visible = true; return g;
}
// Azrail oyuncunun baktığı yönde belirir, kamera ona döner; önü duvarsa salonun ortası tarafında belirir
function azrailiOnume() {
  const bolum = BOLUM[bolumNo(durum.z)], en = durum.kat ? 4.2 : 7.5;
  const z1 = durum.kat ? -71 : bolum.z0 - bolum.boy + 1.5, z2 = durum.kat ? -55 : bolum.z0 - 1.5;
  let yx = -Math.sin(durum.yaw), yz = -Math.cos(durum.yaw);
  const ux = durum.x + yx * 2.6, uz = durum.z + yz * 2.6;
  if (Math.abs(ux) > en || uz < z1 || uz > z2) { const mx = -durum.x, mz = (z1 + z2) / 2 - durum.z, m = Math.hypot(mx, mz) || 1; yx = mx / m; yz = mz / m; }
  const x = durum.x + yx * 2.6, z = durum.z + yz * 2.6, y = durum.kat * KAT;
  azrailKoy('ben', x, z, durum.kat, durum.x, durum.z);
  G.konusan = { azrail: true, yer: new THREE.Vector3(durum.x, y + 1.65, durum.z), bakis: new THREE.Vector3(x, y + 1.45, z), fov: 56 };
}
kareler.push(dt => {
  const acik = new Set();
  if (durum.azrail) acik.add('ben');
  for (const [id, d] of digerleri) if (d.azrail && d.r) { acik.add(id); azrailKoy(id, d.r.x - Math.sin(d.r.y) * 2.6, d.r.z - Math.cos(d.r.y) * 2.6, d.kat, d.r.x, d.r.z); }
  for (const [id, g] of gruplar) { g.visible = acik.has(id); if (g.visible) g.userData.mx.update(dt); }
  fener.color.set(durum.azrail ? 0xb070ff : 0xe6eeff);
});
