// Hapishane: kilitli parmaklık kapı, hücrede anahtar arama, tünelden geri dönüş
import * as THREE from 'three';
import { sahne } from './sahne.js';
import { G, durum, digerleri, BOLUM, R, bolumNo, olaylar, kareler, etkilesimler } from './temel.js';
import { blok, birlestir, engel, koy, demirM } from './yapi.js';
import { HAPIS_X } from './harita.js';
import { duyur, hud, karart } from './arayuz.js';
import { gonderOlay, kaydet } from './ag.js';

let kapi = null, sure = 0;
export const hapisAcik = () => sure > 0;

export function hapseAt() {
  durum.donus = durum.kat ? 2 : bolumNo(durum.z);
  Object.assign(durum, { mahkum: true, kat: 0, x: 13.5, z: -6, zip: 0, vy: 0, yaw: Math.PI / 2, pitch: 0, kafesli: false });
  durum.anahtarYeri = Math.floor(Math.random() * 4); durum.aranan = durum.aranan.filter(id => id[0] !== 'h'); hud(); kaydet();
}
export function kilidiAc() {
  if (!durum.anahtar) return duyur('The door is locked. You need a key.');
  durum.anahtar--; sure = 7; gonderOlay({ olay: 'hapis' }); duyur('🔓 The cell is open!'); hud(); kaydet();
}

export function hapisKur() {
  kapi = new THREE.Group(); kapi.position.set(HAPIS_X, 0, -6); sahne.add(kapi);
  for (let z = -1.8; z <= 1.85; z += 0.4) blok(0, 2, z, 0.1, 4, 0.1, demirM, kapi, 1);
  for (const y of [0.7, 2, 3.3]) blok(0, y, 0, 0.14, 0.14, 4, demirM, kapi, 1);
  birlestir(kapi);
  engel(HAPIS_X, -6, 0.1, 4, { aktif: () => sure <= 0 && (durum.mahkum || durum.x < HAPIS_X) });
  olaylar.ag_hapis = () => sure = 7;

  // hücredeki aranacak yerler: anahtar her seferinde rastgele birinde
  const yerler = [[16.2, -2, 'fici', 'Search the barrel'], [16.2, -10, 'kafatasi', 'Search the bones'], [11, -10.2, 'fici', 'Search the barrel'], [13.5, -1.8, 'kafatasi', 'Search the bones']];
  yerler.forEach(([x, z, model]) => { koy(model, x, 0, z, model === 'fici' ? 1.2 : 0.35, x); if (model === 'fici') engel(x, z, 0.9, 0.9); });

  etkilesimler.push(() => {
    const iceride = durum.mahkum, yakin = Math.abs(durum.x - HAPIS_X) < 2 && durum.z < -3.5 && durum.z > -8.5;
    // dışarıdan yalnız içeride biri varsa açılır (anahtar boşa gitmesin)
    if (yakin && sure <= 0 && (iceride || (durum.x < HAPIS_X && [...digerleri.values()].some(d => d.mahkum)))) return { ad: 'Unlock the cell', yap: kilidiAc };
    if (durum.kat || durum.x < 10) return null;
    const n = yerler.findIndex(([x, z], i) => Math.hypot(durum.x - x, durum.z - z) < 1.8 && !durum.aranan.includes('h' + i));
    if (n < 0) return null;
    return { ad: yerler[n][3], yap: () => {
      durum.aranan.push('h' + n);
      if (n === durum.anahtarYeri) { durum.anahtar++; duyur('🗝️ You found a key!'); } else duyur('Nothing here... keep looking.');
      hud(); kaydet();
    } };
  });

  kareler.push(dt => {
    sure = Math.max(0, sure - dt);
    kapi.position.y = Math.max(0, Math.min(3.7, kapi.position.y + (sure > 0 ? 3 : -3) * dt));
    if (G.ekran || !durum.mahkum || durum.x >= HAPIS_X - R) return;
    durum.mahkum = false; const b = durum.donus; durum.donus = 0;
    if (!b) { duyur('You are free!'); hud(); return kaydet(); }
    duyur('You are free! A secret tunnel takes you back...', 3200);
    karart(() => { Object.assign(durum, { x: 0, z: BOLUM[b].z0 - 2, yaw: 0 }); kaydet(); }, 900);
  });
}
