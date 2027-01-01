// Eşyalar ve ekonomi: sandıklar, iksir, tüccarın dükkânı
import * as THREE from 'three';
import { sahne } from './sahne.js';
import { durum, kareler, etkilesimler } from './temel.js';
import { blok, birlestir, engel, ahsapM, demirM } from './yapi.js';
import { duyur, hud, dugme } from './arayuz.js';
import { kaydet } from './ag.js';

// içerik sabit; her oyuncu her sandığı bir kez açar
const SANDIKLAR = [
  [7.9, -2, 'iksir'], [-7.9, -19, 'anahtar'], [-7.9, -27, 'iksir'], [7.9, -45, 'anahtar'],
  [-7.9, -50, 'altin'], [7.9, -83.3, 'altin'], [7.9, -101, 'anahtar'], [7.75, -32, 'hazine']
];
function sandik(x, z, don) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = don; sahne.add(g);
  blok(0, 0.28, 0, 1, 0.55, 0.65, ahsapM, g, 1);
  for (const dx of [-0.38, 0.38]) blok(dx, 0.29, 0, 0.09, 0.58, 0.68, demirM, g, 1);
  const kapak = new THREE.Group(); kapak.position.set(0, 0.56, -0.32); g.add(kapak);
  blok(0, 0.08, 0.32, 1.02, 0.17, 0.67, ahsapM, kapak, 1); blok(0, 0.04, 0.66, 0.14, 0.2, 0.04, demirM, kapak, 1);
  birlestir(g); birlestir(kapak);
  return kapak;
}
export function iksirIc() {
  if (!durum.iksir) return duyur('You have no potion.');
  if (durum.can >= 100) return duyur('Your health is already full.');
  durum.iksir--; durum.can = Math.min(100, durum.can + 50); duyur('🧪 +50 health'); hud(); kaydet();
}

export const MALLAR = [
  { id: 'kilic', ad: '🗡️ Sword', not: 'hits the golem much harder', fiyat: 80, tek: true },
  { id: 'iksir', ad: '🧪 Healing potion', not: '+50 health', fiyat: 25 },
  { id: 'totem', ad: '🗿 Revival totem', not: 'saves you from the Reaper once', fiyat: 60, tek: true }
];
// diyalog kutusuna satın alma düğmeleri ekler; yenile: kutuyu baştan çizer
export function dukkan(yenile) {
  for (const m of MALLAR) {
    const var_ = m.tek && durum[m.id] > 0;
    const b = dugme(var_ ? `${m.ad} (owned)` : `${m.ad} · ${m.fiyat} 🪙 · ${m.not}`, () => {
      durum.para -= m.fiyat; durum[m.id]++; duyur(`Bought: ${m.ad}`); hud(); kaydet(); yenile();
    }, 'mal');
    b.disabled = var_ || durum.para < m.fiyat;
  }
}

export function esyaKur() {
  const yerler = SANDIKLAR.map(([x, z, ne], n) => {
    const kapak = sandik(x, z, x > 0 ? -Math.PI / 2 : Math.PI / 2);
    if (ne !== 'hazine') engel(x, z, 0.75, 1.1);
    return { id: 's' + n, x, z, ne, kapak };
  });
  etkilesimler.push(() => {
    if (durum.kat) return null;
    const a = yerler.find(a => Math.hypot(durum.x - a.x, durum.z - a.z) < 1.8 && !durum.aranan.includes(a.id));
    if (!a) return null;
    return { ad: 'Open the chest', yap: () => {
      durum.aranan.push(a.id);
      if (a.ne === 'anahtar') { durum.anahtar++; duyur('🗝️ You found a key!'); }
      else if (a.ne === 'iksir') { durum.iksir++; duyur('🧪 You found a healing potion!'); }
      else { const p = a.ne === 'hazine' ? 40 : 15; durum.para += p; duyur(`🪙 You found ${p} coins!`); }
      hud(); kaydet();
    } };
  });
  kareler.push(dt => { for (const a of yerler) a.kapak.rotation.x = Math.max(-1.7, Math.min(0, a.kapak.rotation.x + (durum.aranan.includes(a.id) ? -4 : 4) * dt)); });
}
