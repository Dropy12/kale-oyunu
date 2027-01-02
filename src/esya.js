// Eşyalar ve ekonomi: sandıklar, iksir, tüccarın dükkânı
import * as THREE from 'three';
import { sahne } from './sahne.js';
import { durum, KAT, kareler, etkilesimler } from './temel.js';
import { blok, birlestir, engel, ahsapM, demirM } from './yapi.js';
import { duyur, hud, dugme } from './arayuz.js';
import { kaydet } from './ag.js';

// içerik sabit; her oyuncu her sandığı bir kez açar
// dördüncü değer: kat (-1 = tuzak kapağının altı)
const SANDIKLAR = [
  [7.9, -2, 'iksir'], [-7.9, -19, 'altin'], [-7.9, -27, 'iksir'], [7.9, -45, 'altin'],
  [-7.9, -50, 'altin'], [7.9, -83.3, 'altin'], [7.9, -119, 'iksir'], [7.6, -35, 'hazine'], [-8.2, -64, 'altin', -1]
];
function sandik(x, y, z, don) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = don; sahne.add(g);
  blok(0, 0.28, 0, 1, 0.55, 0.65, ahsapM, g, 1);
  for (const dx of [-0.38, 0.38]) blok(dx, 0.29, 0, 0.09, 0.58, 0.68, demirM, g, 1);
  const kapak = new THREE.Group(); kapak.position.set(0, 0.56, -0.32); g.add(kapak);
  blok(0, 0.08, 0.32, 1.02, 0.17, 0.67, ahsapM, kapak, 1); blok(0, 0.04, 0.66, 0.14, 0.2, 0.04, demirM, kapak, 1);
  birlestir(g); birlestir(kapak);
  g.children.forEach(o => { if (o.isMesh) o.userData.sabit = true; });   // gövde kıpırdamaz, kapak açılır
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
  const yerler = SANDIKLAR.map(([x, z, ne, kat = 0], n) => {
    const kapak = sandik(x, kat * KAT, z, x > 0 ? -Math.PI / 2 : Math.PI / 2);
    if (ne !== 'hazine') engel(x, z, 0.75, 1.1, { kat });
    return { id: 's' + n, x, z, ne, kat, kapak };
  });
  etkilesimler.push(() => {
    const a = yerler.find(a => a.kat === durum.kat && Math.hypot(durum.x - a.x, durum.z - a.z) < 1.8 && !durum.aranan.includes(a.id));
    if (!a) return null;
    return { ad: 'Open the chest', yap: () => {
      durum.aranan.push(a.id);
      if (a.ne === 'iksir') { durum.iksir++; duyur('🧪 You found a healing potion!'); }
      else { const p = a.ne === 'hazine' ? 40 : 15; durum.para += p; duyur(`🪙 You found ${p} coins!`); }
      hud(); kaydet();
    } };
  });
  kareler.push(dt => { for (const a of yerler) a.kapak.rotation.x = Math.max(-1.7, Math.min(0, a.kapak.rotation.x + (durum.aranan.includes(a.id) ? -4 : 4) * dt)); });
}
