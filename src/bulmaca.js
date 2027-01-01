// Şalter salonu: merdivenler, oyuklardaki şalterler, itilen sandık, eksik kol, gizli duvar
import * as THREE from 'three';
import { sahne } from './sahne.js';
import { G, durum, BIT, bayrakVar, bayrakKoy, salterSayisi, olaylar, kareler, etkilesimler } from './temel.js';
import { blok, birlestir, engel, koy, ahsapM, demirM } from './yapi.js';
import { NIS, gizliDuvar } from './harita.js';
import { duyur, hud } from './arayuz.js';
import { kaydet } from './ag.js';

const TEPE = 1.75, KUTU = { x: 7.5, z1: -79, z2: -81.5 }, FICI = { x: -7.9, z: -95 };
const taban = n => ({ x: n.yan * 8.25, z: n.z, yaw: -n.yan * Math.PI / 2 });
let tirmanis = null;   // { hedef: 1 yukarı, 0 aşağı; t }

export const merdivende = () => durum.merdiven >= 0;
export function merdivendenIn() { if (merdivende() && !tirmanis) { tirmanis = { hedef: 0 }; G.kilit = true; } }
function merdiveneCik(i) {
  const t = taban(NIS[i]);
  Object.assign(durum, { merdiven: i, x: t.x, z: t.z, yaw: t.yaw, pitch: 0.05, zip: 0, vy: 0 });
  tirmanis = { hedef: 1 }; G.kilit = true;
}

export function bulmacaKur() {
  const kollar = [], isiklar = [];
  NIS.forEach(n => {
    // eğik tahta merdiven
    const m = new THREE.Group(); m.position.set(n.yan * 8.55, 0, n.z); m.rotation.z = -n.yan * 0.17; sahne.add(m);
    for (const dz of [-0.36, 0.36]) blok(0, 1.45, dz, 0.09, 2.9, 0.09, ahsapM, m, 1);
    for (let y = 0.3; y < 2.8; y += 0.35) blok(0, y, 0, 0.07, 0.06, 0.72, ahsapM, m, 1);
    birlestir(m);
    // oyuktaki şalter
    blok(n.yan * 9.66, 3.25, n.z, 0.1, 0.55, 0.42, demirM);
    const kol = new THREE.Group(); kol.position.set(n.yan * 9.56, 3.2, n.z); sahne.add(kol);
    blok(-n.yan * 0.17, 0, 0, 0.34, 0.07, 0.07, demirM, kol, 1); birlestir(kol);
    const isik = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30 })); isik.position.set(-n.yan * 0.36, 0, 0); kol.add(isik);
    kollar.push({ kol, yan: n.yan }); isiklar.push(isik);
  });

  // merdivenin önünü kapatan sandık
  const kutu = new THREE.Group(); kutu.position.set(KUTU.x, 0, KUTU.z1); sahne.add(kutu);
  blok(0, 0.65, 0, 1.3, 1.3, 1.3, ahsapM, kutu, 1.3);
  for (const y of [0.12, 1.18]) blok(0, y, 0, 1.36, 0.12, 1.36, demirM, kutu, 1);
  birlestir(kutu);
  engel(KUTU.x, KUTU.z1, 1.3, 1.3, { aktif: () => !bayrakVar(BIT.SANDIK) });
  engel(KUTU.x, KUTU.z2, 1.3, 1.3, { aktif: () => !!bayrakVar(BIT.SANDIK) });

  // eksik şalter kolu bu fıçıda
  koy('fici', FICI.x, 0, FICI.z, 1.2, 2); engel(FICI.x, FICI.z, 1, 1);

  etkilesimler.push(() => {
    if (durum.kat) return null;
    const i = durum.merdiven;
    if (i >= 0) {
      if (bayrakVar(BIT.SALTER + i)) return { ad: 'Climb down', yap: merdivendenIn };
      if (i === 2 && !durum.sap) return { ad: 'The handle is missing! Climb down', yap: merdivendenIn };
      return { ad: 'Pull the switch', yap: () => {
        bayrakKoy(BIT.SALTER + i); if (i === 2) durum.sap = 0;
        duyur(`Switch pulled (${salterSayisi()}/3)`); navigator.vibrate?.(60); hud(); kaydet();
        setTimeout(merdivendenIn, 700);
      } };
    }
    if (!bayrakVar(BIT.SANDIK) && Math.hypot(durum.x - KUTU.x, durum.z - KUTU.z1) < 2)
      return { ad: 'Push the crate', yap: () => { bayrakKoy(BIT.SANDIK); duyur('You pushed the crate aside.'); kaydet(); } };
    if (!durum.sap && !bayrakVar(BIT.SALTER + 2) && Math.hypot(durum.x - FICI.x, durum.z - FICI.z) < 1.8)
      return { ad: 'Search the barrel', yap: () => { durum.sap = 1; duyur('⚙️ You found the missing lever handle!'); hud(); kaydet(); } };
    const n = NIS.findIndex((n, i) => !bayrakVar(BIT.SALTER + i) && (i !== 1 || bayrakVar(BIT.SANDIK)) && Math.hypot(durum.x - taban(n).x, durum.z - n.z) < 1.3);
    return n < 0 ? null : { ad: 'Climb the ladder', yap: () => merdiveneCik(n) };
  });

  olaylar.olmeden = () => { durum.merdiven = -1; tirmanis = null; };
  let onceki = -1;
  kareler.push(dt => {
    if (tirmanis) {
      durum.h = Math.max(0, Math.min(TEPE, durum.h + (tirmanis.hedef ? 1 : -1) * dt * 1.5));
      if (durum.h === (tirmanis.hedef ? TEPE : 0)) { if (!tirmanis.hedef) durum.merdiven = -1; tirmanis = null; G.kilit = false; }
    }
    kutu.position.z += ((bayrakVar(BIT.SANDIK) ? KUTU.z2 : KUTU.z1) - kutu.position.z) * Math.min(1, dt * 4);
    kollar.forEach(({ kol, yan }, i) => {
      const cekik = bayrakVar(BIT.SALTER + i);
      kol.rotation.z += ((cekik ? -0.6 : 0.6) * -yan - kol.rotation.z) * Math.min(1, dt * 6);
      isiklar[i].material.color.set(cekik ? 0x35e06a : 0xff3b30);
    });
    const say = salterSayisi();
    if (say === 3) gizliDuvar.position.y = Math.min(3.9, gizliDuvar.position.y + dt * 1.6);
    if (onceki >= 0 && say > onceki && say === 3 && G.oyunda) duyur('🧱 A secret wall is opening!', 3500);
    onceki = say;
  });
}
