// Tuzaklar: dikenler, diken çukurunda zıplama taşları, inen kafes (takım arkadaşı kurtarır), labirentteki tuzak kapağı
import * as THREE from 'three';
import { sahne } from './sahne.js';
import { G, durum, digerleri, KAT, GEN, olaylar, kareler, etkilesimler } from './temel.js';
import { blok, birlestir, engel, demirM, tavanM, ahsapM } from './yapi.js';
import { KAPAK, kapakKanatlari, MERDIVEN_CIKIS, ATLAMA, TASLAR } from './harita.js';
import { duyur, hud, karart } from './arayuz.js';
import { hasar } from './olum.js';
import { ag, gonderOlay, kaydet } from './ag.js';

const celik = new THREE.MeshStandardMaterial({ color: 0xaab0ba, metalness: 0.7, roughness: 0.35 });

// ---------- açılıp kapanan dikenler ----------
const dikenler = [];
const dikenYuksek = (t, simdi) => { const f = (simdi / 1000 + t.faz) % 3.5; return f < 1.2 ? 1 : f > 3 ? 0.25 : 0; };
function dikenKur() {
  const koni = new THREE.ConeGeometry(0.09, 0.7, 6), kenar = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.6, metalness: 0.6 });
  const liste = [[0, -11, 0, 2.8, 1.8, 25], [-5.8, -9.5, 1.5, 2.8, 1.8, 25], ...TASLAR.filter(t => t.tur === 'diken').map((t, i) => [t.x, t.z, i * 1.75, t.w, t.d, 20])];
  for (const [x, z, faz, w, d, zarar] of liste) {
    const nx = Math.round((w - 0.55) / 0.45) + 1, nz = Math.round((d - 0.6) / 0.4) + 1;
    const g = new THREE.InstancedMesh(koni, celik, nx * nz), m = new THREE.Matrix4();
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) g.setMatrixAt(i * nz + k, m.makeTranslation((i / (nx - 1) - 0.5) * (w - 0.55), 0, (k / (nz - 1) - 0.5) * (d - 0.6)));
    g.position.set(x, -0.4, z); sahne.add(g);
    const plaka = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), kenar); plaka.position.set(x, 0.015, z); sahne.add(plaka);
    dikenler.push({ x, z, faz, g, yx: w / 2, yz: d / 2, zarar });
  }
}

// ---------- diken çukuru: taşların dışında yere basan düşer ----------
const tasta = (t, x, z, pay = 0.22) => Math.abs(x - t.x) < t.w / 2 + pay && Math.abs(z - t.z) < t.d / 2 + pay;
const cukurUstunde = () => !durum.kat && durum.z < ATLAMA.z1 - 0.2 && durum.z > ATLAMA.z2 + 0.2;
const NOKTA = TASLAR.find(t => t.tur === 'nokta'), SONRAKI = TASLAR[TASLAR.indexOf(NOKTA) + 1];
let atlamaDusus = -1, dibeVurdu = false;
function atlamaKur() {
  // çukurun tabanını kaplayan sabit dikenler
  const yerler = [];
  for (let x = -GEN + 0.3; x < GEN - 0.2; x += 0.55) for (let z = ATLAMA.z1 - 0.65; z > ATLAMA.z2 + 0.5; z -= 0.55)
    if (!TASLAR.some(t => tasta(t, x, z, 0.08))) yerler.push([x + (Math.random() - 0.5) * 0.12, z + (Math.random() - 0.5) * 0.12]);
  const g = new THREE.InstancedMesh(new THREE.ConeGeometry(0.1, 0.7, 5), celik, yerler.length), m = new THREE.Matrix4();
  yerler.forEach(([x, z], i) => g.setMatrixAt(i, m.makeTranslation(x, ATLAMA.taban + 0.35, z)));
  sahne.add(g);
  // kontrol noktası işareti
  const halka = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4fd6a0, transparent: true, opacity: 0.7 }));
  halka.position.set(NOKTA.x, 0.02, NOKTA.z); sahne.add(halka);

  kareler.push(dt => {
    if (G.ekran || !G.oyunda) return;
    if (atlamaDusus >= 0) {
      if (!cukurUstunde()) { atlamaDusus = -1; G.kilit = false; return; }   // başka bir şey oyuncuyu buradan aldı
      atlamaDusus += dt; durum.h = -Math.min(1.25, 9 * atlamaDusus * atlamaDusus);
      if (durum.h > -1.25 || dibeVurdu) return;
      dibeVurdu = true; G.kilit = false; duyur('🗡️ Spikes! Jump from stone to stone.', 2000); hasar(15);
      if (!durum.azrail) karart(() => {
        // joystick bırakılır (yürüyüp yine düşmesin) ve yüz sıradaki taşa döner
        olaylar.joyBirak?.();
        const n = durum.kontrolNoktasi ? NOKTA : { x: 0, z: ATLAMA.z1 + 1.7 }, h = durum.kontrolNoktasi ? SONRAKI : TASLAR[0];
        Object.assign(durum, { x: n.x, z: n.z, h: 0, zip: 0, vy: 0, yaw: Math.atan2(n.x - h.x, n.z - h.z), pitch: -0.25 }); atlamaDusus = -1; kaydet();
      });
      return;
    }
    if (durum.kat || durum.olu || durum.azrail || durum.mahkum || G.kilit) return;
    if (!durum.kontrolNoktasi && tasta(NOKTA, durum.x, durum.z, 0) && durum.zip < 0.1) { durum.kontrolNoktasi = 1; duyur('✅ Checkpoint!', 1500); kaydet(); }
    // yeni zıplayan (vy > 0) taşın kenarından az geçmiş olsa da kurtulur
    if (durum.zip <= 0.12 && durum.vy <= 0 && cukurUstunde() && !TASLAR.some(t => tasta(t, durum.x, durum.z))) {
      atlamaDusus = 0; dibeVurdu = false; G.kilit = true; durum.zip = durum.vy = 0; navigator.vibrate?.(150);
    }
  });
}

// ---------- kafes ----------
const KAFES = { x: 6.6, z: -35, y: 1.5 }, KOL = { x: 2.4, z: -27.3 };
let kafes = null, kol = null, kafesAn = 0, disaridaydi = true;
const kafesli = () => durum.kafesli ? [] : [...digerleri.values()].filter(d => d.kafesli);
const kafesInik = () => durum.kafesli || [...digerleri.values()].some(d => d.kafesli);
function kafesKur() {
  kafes = new THREE.Group(); kafes.position.set(KAFES.x, 4.4, KAFES.z); sahne.add(kafes);
  for (let a = -1.5; a <= 1.5; a += 0.375) for (const s of [-1.5, 1.5]) { blok(a, 1.6, s, 0.07, 3.2, 0.07, demirM, kafes, 1); blok(s, 1.6, a, 0.07, 3.2, 0.07, demirM, kafes, 1); }
  for (const y of [0.1, 1.6, 3.2]) for (const s of [-1.5, 1.5]) { blok(0, y, s, 3.1, 0.1, 0.1, demirM, kafes, 1); blok(s, y, 0, 0.1, 0.1, 3.1, demirM, kafes, 1); }
  birlestir(kafes);
  for (const s of [-1.5, 1.5]) {
    engel(KAFES.x, KAFES.z + s, 3.1, 0.1, { aktif: kafesInik });
    engel(KAFES.x + s, KAFES.z, 0.1, 3.1, { aktif: kafesInik });
  }
  // kurtarma kolu
  blok(KOL.x, 0.6, KOL.z, 0.35, 1.2, 0.35, tavanM); engel(KOL.x, KOL.z, 0.35, 0.35);
  kol = new THREE.Group(); kol.position.set(KOL.x, 1.2, KOL.z); sahne.add(kol);
  blok(0, 0.3, 0, 0.08, 0.6, 0.08, demirM, kol, 1); blok(0, 0.62, 0, 0.16, 0.16, 0.16, ahsapM, kol, 1); birlestir(kol);
  const birak = () => { if (!durum.kafesli) return; durum.kafesli = false; disaridaydi = false; duyur('The cage rises. You are free!'); kaydet(); };
  olaylar.ag_kafes = birak;
  etkilesimler.push(() => {
    if (durum.kat || durum.kafesli || Math.hypot(durum.x - KOL.x, durum.z - KOL.z) > 1.9) return null;
    const t = kafesli();
    return { ad: t.length ? `Pull the lever (free ${t[0].ad})` : 'Pull the lever', yap: () => {
      if (!t.length) return duyur('Something clanks above... nobody to free.');
      gonderOlay({ olay: 'kafes' }); duyur(`You freed ${t[0].ad}!`); kol.userData.an = performance.now();
    } };
  });
  kareler.push((dt, an) => {
    const icinde = !durum.kat && Math.abs(durum.x - KAFES.x) < 0.75 && Math.abs(durum.z - KAFES.z) < 0.75;
    if (!G.ekran && !durum.kafesli && !durum.olu && icinde && disaridaydi) {
      durum.kafesli = true; kafesAn = an; duyur('⛓️ TRAPPED! A friend must pull the lever (or wait 25 s)', 4500); kaydet();
    }
    if (!icinde) disaridaydi = true; else if (durum.kafesli) disaridaydi = false;
    if (durum.kafesli && an - kafesAn > 25000) birak();
    const hedef = kafesInik() ? 0 : 4.4;
    kafes.position.y += Math.max(-14 * dt, Math.min(3 * dt, hedef - kafes.position.y));
    kol.rotation.z = an - (kol.userData.an || -1e9) < 1500 ? -0.9 : 0.5;
  });
}

// ---------- tuzak kapağı ve çukur ----------
let dusus = -1, kapakSure = 0, kapakYani = 1, yan = 0;
// iki kapıdan hangisinin tuzak olduğu: herkeste aynı olsun diye oda kodundan çıkar
export const tuzakYani = () => yan ||= G.tek || !ag.oda ? (Math.random() < 0.5 ? -1 : 1) : [...ag.oda].reduce((t, h) => t + h.charCodeAt(0), 0) % 2 ? 1 : -1;
const dus = y => { kapakYani = y; kapakSure = 2.2; };
function cukurKur() {
  olaylar.ag_kapak = v => dus(v.y > 0 ? 1 : -1);
  kareler.push(dt => {
    kapakSure = Math.max(0, kapakSure - dt);
    for (const k of kapakKanatlari) { const hedef = kapakSure > 0 && k.yan === kapakYani ? k.s * 1.45 : 0; k.g.rotation.z += (hedef - k.g.rotation.z) * Math.min(1, dt * 9); }
    if (G.ekran || !G.oyunda) return;
    if (dusus >= 0) {
      dusus += dt; durum.h = -Math.min(KAT, 9 * dusus * dusus);
      if (durum.h <= -KAT) { dusus = -1; Object.assign(durum, { kat: -1, h: 0, zip: 0, vy: 0 }); G.kilit = false; duyur('🕳️ A trapdoor! Climb the stairs and try the other door.', 4000); hasar(10); hud(); kaydet(); }
      return;
    }
    if (!durum.kat && !durum.mahkum && !durum.olu && !G.kilit && durum.z < KAPAK.z1 && durum.z > KAPAK.z2 && Math.abs(durum.x - tuzakYani() * KAPAK.x) < KAPAK.yari) {
      dusus = 0; G.kilit = true; durum.zip = durum.vy = 0; dus(tuzakYani()); gonderOlay({ olay: 'kapak', y: tuzakYani() }); navigator.vibrate?.(200);
    }
    if (durum.kat < 0 && durum.z < -75.4 && !G.kilit) karart(() => { Object.assign(durum, { kat: 0, x: MERDIVEN_CIKIS.x, z: MERDIVEN_CIKIS.z, h: 0, yaw: 0 }); duyur('You climbed out of the pit!'); hud(); kaydet(); });
  });
}
export const dusuyor = () => dusus >= 0 || atlamaDusus >= 0;

export function tuzakKur() {
  dikenKur(); atlamaKur(); kafesKur(); cukurKur();
  let sonDarbe = 0;
  kareler.push((dt, an) => {
    const simdi = Date.now();
    for (const k of dikenler) k.g.position.y += (-0.4 + dikenYuksek(k, simdi) * 0.72 - k.g.position.y) * Math.min(1, dt * 18);
    if (G.ekran || !G.oyunda || durum.kat || durum.acik || G.kilit || an - sonDarbe < 1500 || durum.h >= 0.3) return;
    const k = dikenler.find(k => dikenYuksek(k, simdi) === 1 && Math.abs(durum.x - k.x) < k.yx - 0.05 && Math.abs(durum.z - k.z) < k.yz - 0.05);
    if (k) { sonDarbe = an; hasar(k.zarar); }
  });
}
