// Zindanın haritası: salonlar, duvarlar, dar geçit, yeraltı odası, şalter salonu, tüccar ve golem inleri
import * as THREE from 'three';
import { sahne } from './sahne.js';
import { GEN, YUK, KAT, BOLUM, SON, bayrakVar, salterSayisi, durum, sinir } from './temel.js';
import { blok, alev, koy, engel, alan, birlestir, tavan, duvarM, zeminM, tavanM, ahsapM, demirM } from './yapi.js';
import { R } from './temel.js';

export const DURAK = [
  { x: 6.3, z: -15, kat: 0 },
  { x: -6.3, z: -39, kat: 0 },
  { x: 0, z: -68, kat: -1 },     // yeraltı çukuru
  { x: 6.6, z: -90.5, kat: 0 },  // gizli oda
  { x: 5.5, z: -111, kat: 0 }    // golem kapısının önü
];
export const NIS = [ { yan: -1, z: -81 }, { yan: 1, z: -79 }, { yan: -1, z: -90 } ];  // şalter oyukları
export const KAPAK = { z1: -59.8, z2: -62.2, x: 1.6 };
export const MERDIVEN_CIKIS = { x: 0, z: -65.5 };
export const HAPIS_X = 9.5;

export const kapilar = [];     // 0..5 demir kapılar
export const kapakKanatlari = [];
export let gizliDuvar = null, cukurKapisi = null;

// z1'den z2'ye (z1 > z2) uzanan blok
const dilim = (x, y, z1, z2, w, h, mat, ebeveyn, olcek) => blok(x, y, (z1 + z2) / 2, w, h, z1 - z2, mat, ebeveyn, olcek);
const mesale = (s, z, x = GEN, y = 2.3) => { koy('mesale', s * (x - 0.2), y, z, 0.8, s > 0 ? -Math.PI / 2 : Math.PI / 2); alev(s * (x - 0.45), y + 0.95, z, 1.1); };
const kolon = (x, z) => { blok(x, YUK / 2, z, 1.1, YUK, 1.1, tavanM); blok(x, 0.25, z, 1.5, 0.5, 1.5, duvarM); engel(x, z, 1.3, 1.3); };
const fici = (x, z, d = 0) => { koy('fici', x, 0, z, 1.2, d); engel(x, z, 1, 1); };
const kafa = (x, z, d) => koy('kafatasi', x, 0, z, 0.28, d);
const mangal = (x, z) => { koy('mangal', x, 0, z, 1.1); alev(x, 1.45, z, 1.4); engel(x, z, 1, 1); };

function kapiYap(i, z) {
  for (const s of [-1, 1]) { blok(s * 5.5, YUK / 2, z, 7, YUK, 1.2, duvarM); engel(s * 5.5, z, 7, 1.2); blok(s * 2.15, 2, z, 0.5, 4, 1.5, tavanM); engel(s * 2.15, z, 0.5, 1.5); }
  blok(0, 5, z, 4, 2, 1.2, duvarM);
  const kapi = new THREE.Group(); kapi.position.z = z; sahne.add(kapi);
  for (let x = -1.75; x <= 1.8; x += 0.5) blok(x, 2, 0, 0.11, 4, 0.11, demirM, kapi, 1);
  for (const y of [0.7, 2, 3.3]) blok(0, y, 0, 4, 0.14, 0.15, demirM, kapi, 1);
  birlestir(kapi); kapilar.push(kapi); engel(0, z, 4, 0.5, { aktif: () => !bayrakVar(i) });
}

// yan duvar: oyuklar verilmişse o noktalarda boşluk bırakılır
function yanDuvar(s, z1, z2, oyuklar = []) {
  let z = z1;
  for (const n of oyuklar) {
    dilim(s * 9.5, YUK / 2, z, n.z + 0.6, 1, YUK, duvarM);
    dilim(s * 9.5, 1.35, n.z + 0.6, n.z - 0.6, 1, 2.7, duvarM);
    dilim(s * 9.5, 4.95, n.z + 0.6, n.z - 0.6, 1, 2.1, duvarM);
    dilim(s * 9.85, 3.3, n.z + 0.6, n.z - 0.6, 0.3, 1.2, tavanM);
    for (const y of [2.64, 3.96]) blok(s * 8.96, y, n.z, 0.16, 0.14, 1.5, tavanM);
    z = n.z - 0.6;
  }
  dilim(s * 9.5, YUK / 2, z, z2, 1, YUK, duvarM);
}

function salonlar() {
  const ON = 4, ARKA = SON - 10;
  alan(-GEN + R, GEN - R, ARKA + R + 0.5, ON - R);
  blok(0, YUK / 2, ON + 0.5, GEN * 2, YUK, 1, duvarM); blok(0, YUK / 2, ARKA - 0.5, GEN * 2, YUK, 1, duvarM);
  // zemin: dar geçitte kapak boşluğu bırakılır
  dilim(0, -0.25, ON, KAPAK.z1, GEN * 2 + 1, 0.5, zeminM);
  dilim(0, -0.25, KAPAK.z2, ARKA, GEN * 2 + 1, 0.5, zeminM);
  for (const s of [-1, 1]) dilim(s * (GEN + 0.5 + KAPAK.x) / 2, -0.25, KAPAK.z1, KAPAK.z2, GEN + 0.5 - KAPAK.x, 0.5, zeminM);
  dilim(0, YUK + 0.25, ON, ARKA, GEN * 2 + 1, 0.5, tavanM, tavan, 4);
  // yan duvarlar (sağda hücre açıklığı z -4..-8, şalter salonunda oyuklar)
  dilim(-9.5, YUK / 2, ON, -74, 1, YUK, duvarM);
  yanDuvar(-1, -74, -98, [NIS[0], NIS[2]]);
  dilim(-9.5, YUK / 2, -98, ARKA, 1, YUK, duvarM);
  dilim(9.5, YUK / 2, ON, -4, 1, YUK, duvarM); blok(9.5, 5, -6, 1, 2, 4, duvarM);
  dilim(9.5, YUK / 2, -8, -74, 1, YUK, duvarM);
  yanDuvar(1, -74, -98, [NIS[1]]);
  dilim(9.5, YUK / 2, -98, ARKA, 1, YUK, duvarM);
  // tavan kirişleri ve duvar ayakları
  for (let z = -2; z > ARKA + 2; z -= 6) {
    blok(0, YUK - 0.25, z, GEN * 2, 0.5, 0.5, ahsapM, tavan, 2);
    for (const x of [-GEN + 0.15, GEN - 0.15]) {
      if (x > 0 && z < -2 && z > -10) continue;          // hücre kapısı
      if (z < -72 && z > -100) continue;                 // şalter salonu
      blok(x, YUK / 2, z, 0.35, YUK, 0.7, tavanM); engel(x, z, 0.35, 0.7);
    }
  }
  BOLUM.forEach((b, i) => kapiYap(i, b.z0 - b.boy));
}

function hucre() {
  alan(10 + R, 17 - R, -11 + R, -1 - R); alan(GEN - R - 0.1, 10 + R + 0.1, -8 + R, -4 - R);
  blok(13.5, -0.25, -6, 8, 0.5, 11, zeminM); blok(13.5, YUK + 0.25, -6, 8, 0.5, 11, tavanM, tavan, 4);
  blok(17.5, YUK / 2, -6, 1, YUK, 11, duvarM);
  for (const z of [-0.5, -11.5]) blok(13.5, YUK / 2, z, 8, YUK, 1, duvarM);
  alev(16.6, 3.25, -6, 1.1); blok(16.9, 3, -6, 0.2, 0.3, 0.2, demirM);
}

function buyukSalon() {
  for (const x of [-4.6, 4.6]) for (const z of [-6, -18]) kolon(x, z);
  for (const z of [-3, -12, -21]) for (const s of [-1, 1]) mesale(s, z);
  mangal(3, -20.5);
  fici(8.1, -13, 9); fici(8.1, -14.2, 10); fici(7, -13.4, 9.3);
  koy('kafes', -7.3, 2.4, -15, 2.4, 0.6); blok(-7.3, 5.4, -15, 0.08, 1.2, 0.08, demirM);
  kafa(-8.3, -7, 1); kafa(-7.7, -7.6, 4); kafa(6.5, -22.3, 2);
}

function muhafizOdasi() {
  const z0 = -24;
  for (const x of [-4.6, 4.6]) for (const dz of [6, 18]) kolon(x, z0 - dz);
  for (const dz of [3, 12, 21]) for (const s of [-1, 1]) mesale(s, z0 - dz);
  mangal(-3, z0 - 20.5);
  fici(-8.1, z0 - 9, 9); fici(-8.1, z0 - 10.1, 10); fici(-7, z0 - 9.3, 9);
  // silah askıları
  for (const dz of [2, 16]) { blok(-8.8, 1.6, z0 - dz, 0.15, 0.15, 2.2, ahsapM); for (let k = -0.8; k <= 0.8; k += 0.4) blok(-8.75, 1.1, z0 - dz + k, 0.07, 1.5, 0.07, demirM); }
  kafa(8.3, z0 - 16, 1); kafa(-6.5, z0 - 22.3, 2);
}

function darGecit() {
  // geçidi daraltan iki taş kütle
  for (const s of [-1, 1]) { blok(s * 5.3, YUK / 2, -61, 7.4, YUK, 18, duvarM); engel(s * 5.3, -61, 7.4, 18); }
  for (const z of [-55.5, -67]) for (const s of [-1, 1]) mesale(s, z, 1.6, 2.2);
  for (const s of [-1, 1]) { mesale(s, -50); mangal(s * 6.5, -72); }
  fici(-7.8, -49.5, 2); kafa(0.9, -57, 2); kafa(-1.0, -58.4, 5);
  // tuzak kapağı: iki tahta kanat, menteşeden aşağı açılır
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * KAPAK.x, -0.06, (KAPAK.z1 + KAPAK.z2) / 2); sahne.add(g);
    blok(-s * 0.8, 0, 0, 1.58, 0.12, 2.38, ahsapM, g, 1.5);
    for (const dz of [-0.8, 0.8]) blok(-s * 0.55, 0.07, dz, 1.0, 0.03, 0.12, demirM, g, 1);
    birlestir(g); kapakKanatlari.push({ g, s });
  }
}

function cukur() {
  const Y = -KAT, orta = Y + 3;
  alan(-5 + R, 5 - R, -72 + R, -54 - R, -1); alan(-1.5 + R, 1.5 - R, -76.4, -72 + R + 0.2, -1);
  dilim(0, Y - 0.25, -53.5, -72.5, 11, 0.5, zeminM); dilim(0, Y - 0.25, -72.5, -77, 4, 0.5, zeminM);
  for (const s of [-1, 1]) dilim(s * 5.25, orta, -53.5, -72.5, 0.5, 6, duvarM);
  blok(0, orta, -53.75, 10.5, 6, 0.5, duvarM);
  for (const s of [-1, 1]) blok(s * 3.25, orta, -72.25, 3.5, 6, 0.5, duvarM);
  blok(0, Y + 4.5, -72.25, 3, 3, 0.5, duvarM);
  // yukarı çıkan merdiven
  for (let k = 0; k < 11; k++) { const h = 0.29 * (k + 1); blok(0, Y + h / 2, -72.6 - 0.4 * k, 3, h, 0.4, tavanM); }
  for (const s of [-1, 1]) dilim(s * 1.75, orta, -72.5, -77, 0.5, 6, duvarM);
  blok(0, orta, -77.25, 4, 6, 0.5, duvarM);
  alev(0, Y + 4.6, -76, 0.9);
  // doğru cevapla yukarı kayan taş kapı
  cukurKapisi = new THREE.Group(); cukurKapisi.position.set(0, Y, -72.15); sahne.add(cukurKapisi);
  blok(0, 1.5, 0, 3, 3, 0.25, tavanM, cukurKapisi, 2);
  for (const y of [0.5, 1.5, 2.5]) blok(0, y, 0.15, 3, 0.12, 0.08, demirM, cukurKapisi, 1);
  birlestir(cukurKapisi);
  engel(0, -72.1, 3.2, 0.3, { kat: -1, aktif: () => durum.cozulen < sinir[2] });
  for (const z of [-58, -68]) for (const s of [-1, 1]) mesale(s, z, 5, Y + 2);
  for (const [x, z, d] of [[-3, -56, 1], [-2.4, -56.6, 4], [3.6, -63, 2], [-4, -66, 3]]) koy('kafatasi', x, Y, z, 0.3, d);
  koy('fici', 4, Y, -55.5, 1.2); engel(4, -55.5, 1, 1, { kat: -1 });
}

function salterSalonu() {
  for (const x of [-4.6, 4.6]) kolon(x, -79); kolon(-4.6, -92);
  for (const z of [-76, -86, -95]) mesale(-1, z); mesale(1, -76);
  // gizli oda: x 3.5..9, z -85..-95
  for (const z of [-85, -95]) { blok(6.25, YUK / 2, z, 5.5, YUK, 0.5, duvarM); engel(6.25, z, 5.5, 0.5); }
  for (const [z1, z2] of [[-85, -88.5], [-91.5, -95]]) { dilim(3.75, YUK / 2, z1, z2, 0.5, YUK, duvarM); engel(3.75, (z1 + z2) / 2, 0.5, z1 - z2); }
  blok(3.75, 5, -90, 0.5, 2, 3, duvarM);
  gizliDuvar = new THREE.Group(); gizliDuvar.position.set(3.75, 0, -90); sahne.add(gizliDuvar);
  blok(0, 2, 0, 0.45, 4, 3, duvarM, gizliDuvar);
  engel(3.75, -90, 0.5, 3, { aktif: () => salterSayisi() < 3 });
  alev(8.6, 3.25, -87, 1.1); alev(8.6, 3.25, -93, 1.1);
  kafa(8.2, -94, 3);
}

function tuccarIni() {
  const z0 = -98;
  for (const dz of [3, 9, 15]) for (const s of [-1, 1]) mesale(s, z0 - dz);
  mangal(-3.5, z0 - 2.5); mangal(3.5, z0 - 2.5);
  // tezgâh
  blok(-6, 0.95, -106, 1.0, 0.12, 2.8, ahsapM, sahne, 1.5);
  for (const dz of [-1.25, 1.25]) blok(-6, 0.45, -106 + dz, 0.8, 0.9, 0.15, ahsapM, sahne, 1.5);
  engel(-6, -106, 1.1, 2.9);
  blok(-6, 1.05, -105.4, 0.1, 0.04, 1.0, demirM, sahne, 1);                 // kılıç
  blok(-6, 1.06, -104.85, 0.34, 0.05, 0.07, demirM, sahne, 1);
  for (const [dz, renk] of [[0.3, 0xd23b4a], [0.65, 0xd23b4a], [1.0, 0x4aa8d2]]) {
    // yuvarlak gövdeli, ince boyunlu, mantar tıpalı küçük şişe
    const sise = new THREE.Group(), cam = new THREE.MeshStandardMaterial({ color: renk, emissive: renk, emissiveIntensity: 0.25, roughness: 0.15 });
    const govde = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), cam), boyun = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.08, 8), cam);
    const tipa = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.035, 8), new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.9 }));
    boyun.position.y = 0.105; tipa.position.y = 0.16; sise.add(govde, boyun, tipa); sise.position.set(-6, 1.085, -106 - dz + 1.0); sahne.add(sise);
  }
  // halı, sandık yığınları ve oturak
  const hali = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a1f24, roughness: 1 })); hali.position.set(-5.4, 0.012, -106); sahne.add(hali);
  fici(-8.1, -102.5, 1); fici(-8.1, -109.5, 2); fici(7.8, -105, 3); fici(7.8, -106.2, 4);
  blok(-7.6, 0.25, -112.6, 0.8, 0.5, 2.2, ahsapM, sahne, 1.5); engel(-7.6, -112.6, 0.9, 2.3);
}

function golemIni() {
  const z0 = -116;
  for (const x of [-5.5, 5.5]) for (const dz of [7, 21]) kolon(x, z0 - dz);
  for (const dz of [4, 14, 24]) for (const s of [-1, 1]) mesale(s, z0 - dz);
  for (const s of [-1, 1]) { mangal(s * 7.6, z0 - 2); mangal(s * 7.6, z0 - 26); }
  for (const [x, dz, r] of [[-3, 9, 1], [-2.3, 9.6, 4], [4, 17, 2], [1.5, 23, 3], [-6.8, 15, 5], [6.6, 25, 6]]) kafa(x, z0 - dz, r);
  // çıkış koridoru
  const isik = new THREE.Mesh(new THREE.PlaneGeometry(4, 4.6), new THREE.MeshBasicMaterial({ color: 0xfff1bd, fog: false })); isik.position.set(0, 2.3, SON - 9.95); sahne.add(isik);
  alev(0, 2.4, SON - 9.5, 5);
}

export const soruIsaretleri = [];
function duraklar() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#d9568c'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 90px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 70);
  const m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false });
  DURAK.forEach(d => {
    const y = d.kat * KAT;
    blok(d.x, y + 0.45, d.z, 1, 0.9, 1, duvarM); engel(d.x, d.z, 1, 1, { kat: d.kat });
    const s = new THREE.Sprite(m); s.position.set(d.x, y + 1.75, d.z); s.scale.set(0.8, 0.8, 1); sahne.add(s); soruIsaretleri.push(s);
  });
}

export function kur() {
  salonlar(); hucre(); buyukSalon(); muhafizOdasi(); darGecit(); cukur(); salterSalonu(); tuccarIni(); golemIni(); duraklar();
  birlestir(sahne); birlestir(tavan); birlestir(gizliDuvar);
}

// yeraltındaki merdivende zemin yükselir
export const zeminY = (x, z, kat) => kat === -1 && z < -72.4 ? Math.min(3.2, (-72.4 - z) * 0.73) : 0;
