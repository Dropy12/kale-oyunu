// Tuzaklar: dikenler, inen kafes (takım arkadaşı kurtarır), tuzak kapağı ve yeraltı çukuru
import * as THREE from 'three';
import { sahne } from './sahne.js';
import { G, durum, digerleri, sinir, siradakiDurak, KAT, olaylar, kareler, etkilesimler } from './temel.js';
import { blok, birlestir, engel, demirM, tavanM, ahsapM } from './yapi.js';
import { KAPAK, kapakKanatlari, cukurKapisi, MERDIVEN_CIKIS } from './harita.js';
import { duyur, hud, karart } from './arayuz.js';
import { hasar } from './olum.js';
import { gonderOlay, kaydet } from './ag.js';

// ---------- dikenler ----------
const dikenler = [];
const dikenYuksek = (t, simdi) => { const f = (simdi / 1000 + t.faz) % 3.5; return f < 1.2 ? 1 : f > 3 ? 0.25 : 0; };
function dikenKur() {
  const koni = new THREE.ConeGeometry(0.09, 0.7, 6), kenar = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.6, metalness: 0.6 }), celik = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, metalness: 0.8, roughness: 0.35 });
  for (const [x, z, faz] of [[0, -11, 0], [-5.8, -9.5, 1.5], [0, -35, 0.7]]) {
    const g = new THREE.InstancedMesh(koni, celik, 24), m = new THREE.Matrix4();
    for (let n = 0; n < 24; n++) g.setMatrixAt(n, m.makeTranslation((n % 6) * 0.45 - 1.125, 0, Math.floor(n / 6) * 0.4 - 0.6));
    g.position.set(x, -0.4, z); sahne.add(g);
    const plaka = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.8).rotateX(-Math.PI / 2), kenar); plaka.position.set(x, 0.015, z); sahne.add(plaka);
    dikenler.push({ x, z, faz, g });
  }
}

// ---------- kafes ----------
const KAFES = { x: 6.7, z: -32, y: 1.5 }, KOL = { x: 2.4, z: -27.5 };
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
  const plaka = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a2f22, roughness: 0.8, metalness: 0.4 }));
  plaka.position.set(KAFES.x, 0.012, KAFES.z); sahne.add(plaka);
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
let dusus = -1, kapakSure = 0;
const dus = () => { kapakSure = 2.2; };
function cukurKur() {
  olaylar.ag_kapak = dus;
  kareler.push(dt => {
    kapakSure = Math.max(0, kapakSure - dt);
    for (const { g, s } of kapakKanatlari) { const hedef = kapakSure > 0 ? s * 1.45 : 0; g.rotation.z += (hedef - g.rotation.z) * Math.min(1, dt * 9); }
    // taş kapı: kimin gözünden bakılıyorsa onun ilerlemesine göre
    const cozulen = G.takip ? digerleri.get(G.takip)?.cozulen ?? 0 : durum.cozulen;
    cukurKapisi.position.y += ((cozulen >= sinir[2] ? -KAT + 2.95 : -KAT) - cukurKapisi.position.y) * Math.min(1, dt * 2);
    if (G.ekran || !G.oyunda) return;
    if (dusus >= 0) {
      dusus += dt; durum.h = -Math.min(KAT, 9 * dusus * dusus);
      if (durum.h <= -KAT) { dusus = -1; Object.assign(durum, { kat: -1, h: 0, zip: 0, vy: 0 }); G.kilit = false; duyur('You fell into the pit! Answer Demoman to get out.', 3500); hasar(10); hud(); kaydet(); }
      return;
    }
    if (!durum.kat && !durum.mahkum && !durum.olu && !G.kilit && Math.abs(durum.x) < KAPAK.x && durum.z < KAPAK.z1 && durum.z > KAPAK.z2 && siradakiDurak() === 2) {
      dusus = 0; G.kilit = true; durum.zip = durum.vy = 0; dus(); gonderOlay({ olay: 'kapak' }); navigator.vibrate?.(200);
    }
    if (durum.kat < 0 && durum.z < -75.4 && !G.kilit) karart(() => { Object.assign(durum, { kat: 0, x: MERDIVEN_CIKIS.x, z: MERDIVEN_CIKIS.z, h: 0, yaw: 0 }); duyur('You climbed out of the pit!'); kaydet(); });
  });
}
export const dusuyor = () => dusus >= 0;

export function tuzakKur() {
  dikenKur(); kafesKur(); cukurKur();
  let sonDarbe = 0;
  kareler.push((dt, an) => {
    const simdi = Date.now();
    for (const k of dikenler) k.g.position.y += (-0.4 + dikenYuksek(k, simdi) * 0.72 - k.g.position.y) * Math.min(1, dt * 18);
    if (!G.ekran && G.oyunda && !durum.kat && !durum.acik && an - sonDarbe > 1500 && durum.h < 0.3 && dikenler.some(k => dikenYuksek(k, simdi) === 1 && Math.abs(durum.x - k.x) < 1.35 && Math.abs(durum.z - k.z) < 0.85)) { sonDarbe = an; hasar(25); }
  });
}
