// Duvar bulmacası: "blether" sözcüğünün okunuşu üç taş parçadan kurulur (eline al, yerine koy).
// Doğru sıra yanındaki cam vitrini açar; vitrinde şalter kolu durur.
import * as THREE from 'three';
import { sahne, kamera } from './sahne.js';
import { G, durum, digerleri, BIT, bayrakVar, bayrakKoy, kareler, etkilesimler, olaylar } from './temel.js';
import { blok, engel, duvarM } from './yapi.js';
import { levha } from './harita.js';
import { duyur, hud } from './arayuz.js';
import { kaydet, kimlik } from './ag.js';

const PARCALAR = ['ˈbl', 'eð', '.ər'];                    // doğru sıra: ˈbleð.ər
const EV = [[1.8, -94.5], [2.6, -76.2], [-7, -86.5]];    // parçaların durduğu kaideler
const YUVA = [-7.25, -5.95, -4.65], DUVAR = -97.4;        // duvardaki üç yuva
const VITRIN = -2.95;

function tasDoku(yazi, boy, zemin, renk) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 176; const g = c.getContext('2d');
  g.fillStyle = zemin; g.fillRect(0, 0, 256, 176); g.strokeStyle = renk; g.lineWidth = 8; g.strokeRect(8, 8, 240, 160);
  g.fillStyle = renk; g.font = `bold ${boy}px "Segoe UI", "Noto Sans", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(yazi, 128, 92);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const yer = i => durum.parca[i][0];
const tasi = (i, y) => { durum.parca[i] = [y, durum.parca[i][1] + 1]; };
const elimde = () => durum.parca.findIndex(p => p[0] === kimlik);
const yuvada = k => durum.parca.findIndex(p => p[0] === 's' + k);

export function fonetikKur() {
  // yazı panosu ve yuvalar
  levha([['blether', 86], ['build how it sounds:  / ? ? ? /', 34]], -5.95, 2.95, DUVAR + 0.03, 3.8, 1.35);
  YUVA.forEach((x, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.8), new THREE.MeshStandardMaterial({ map: tasDoku(String(k + 1), 74, '#17130f', '#7d6a48'), roughness: 0.9 }));
    m.position.set(x, 1.55, DUVAR + 0.02); sahne.add(m);
  });

  // cam vitrin ve içindeki şalter kolu
  const koyu = new THREE.MeshStandardMaterial({ color: 0x0b0908, roughness: 1 }), pirinc = new THREE.MeshStandardMaterial({ color: 0xc9a04a, metalness: 0.85, roughness: 0.35, emissive: 0x3a2800 });
  const kutu = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.userData.sabit = !mat.transparent; sahne.add(m); return m; };
  kutu(0.9, 1.1, 0.04, koyu, VITRIN, 1.55, DUVAR + 0.02);
  for (const dx of [-0.48, 0.48]) kutu(0.08, 1.22, 0.42, pirinc, VITRIN + dx, 1.55, DUVAR + 0.21);
  for (const dy of [-0.58, 0.58]) kutu(1.04, 0.08, 0.42, pirinc, VITRIN, 1.55 + dy, DUVAR + 0.21);
  const kol = new THREE.Group(); kol.position.set(VITRIN, 1.55, DUVAR + 0.22); kol.rotation.z = -0.6; sahne.add(kol);
  const cubuk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 10), new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: 0.9, roughness: 0.3, emissive: 0x222a33 }));
  const tutac = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.24, 12), new THREE.MeshStandardMaterial({ color: 0x9a5a2a, roughness: 0.7, emissive: 0x2a1406 })); tutac.position.y = 0.36;
  const bilezik = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.03, 8, 20), pirinc); bilezik.position.y = -0.34;
  kol.add(cubuk, tutac, bilezik);
  const cam = kutu(0.88, 1.08, 0.03, new THREE.MeshStandardMaterial({ color: 0xaad8ff, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.3, depthWrite: false }), VITRIN, 1.55, DUVAR + 0.4);
  levha([['LEVER HANDLE', 72]], VITRIN, 2.33, DUVAR + 0.03, 1.1, 0.24);
  engel(VITRIN, DUVAR + 0.2, 1.1, 0.4);

  // parçalar ve kaideleri
  const taslar = PARCALAR.map((yazi, i) => {
    const on = new THREE.MeshStandardMaterial({ map: tasDoku(yazi, 92, '#b9ad93', '#2a1d10'), roughness: 0.85, emissive: 0x2a2418 }), yan = new THREE.MeshStandardMaterial({ color: 0x7c725f, roughness: 0.95 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.62, 0.12), [yan, yan, yan, yan, on, on]); sahne.add(m);
    const [x, z] = EV[i]; blok(x, 0.45, z, 0.62, 0.9, 0.62, duvarM); engel(x, z, 0.62, 0.62);
    return m;
  });

  const cozuk = () => !!bayrakVar(BIT.BULMACA);
  const al = i => { tasi(i, kimlik); duyur(`You picked up “${PARCALAR[i]}”`, 1600); kaydet(); };
  const koy = (i, k) => { tasi(i, 's' + k); navigator.vibrate?.(30); kaydet(); };
  olaylar.parcaBirak = () => { const i = elimde(); if (i >= 0) tasi(i, 'ev'); };
  olaylar.parcaGeldi = pz => {
    if (!Array.isArray(pz)) return;
    pz.slice(0, 3).forEach((p, i) => {
      if (!Array.isArray(p)) return;
      const y = String(p[0]).slice(0, 12), v = p[1] | 0, b = durum.parca[i];
      if (v > b[1] || v === b[1] && y > b[0]) durum.parca[i] = [y, v];
    });
  };

  etkilesimler.push(() => {
    if (durum.kat) return null;
    const i = elimde();
    // duvardaki yuvaların önü
    if (!cozuk() && durum.z > DUVAR && durum.z < DUVAR + 1.8 && durum.x > YUVA[0] - 0.75 && durum.x < YUVA[2] + 0.65) {
      const k = YUVA.reduce((e, x, n) => Math.abs(durum.x - x) < Math.abs(durum.x - YUVA[e]) ? n : e, 0), d = yuvada(k);
      if (i >= 0) return { ad: d < 0 ? `Put “${PARCALAR[i]}” in box ${k + 1}` : `Swap with “${PARCALAR[d]}” in box ${k + 1}`, yap: () => { if (d >= 0) tasi(d, kimlik); koy(i, k); } };
      return d >= 0 ? { ad: `Take “${PARCALAR[d]}” back`, yap: () => al(d) } : { ad: 'An empty box. Find the sound pieces.', yap: () => duyur('Three stone pieces are hidden around this hall.') };
    }
    const n = EV.findIndex(([x, z], n) => yer(n) === 'ev' && Math.hypot(durum.x - x, durum.z - z) < 1.6);
    if (n >= 0) return i < 0 ? { ad: `Pick up “${PARCALAR[n]}”`, yap: () => al(n) } : { ad: 'Your hands are full', yap: () => duyur('Carry one piece at a time. Put it in a box on the wall.') };
    if (!bayrakVar(BIT.SAP) && Math.hypot(durum.x - VITRIN, durum.z - (DUVAR + 0.9)) < 1.3) {
      if (!cozuk()) return { ad: 'The glass case is locked', yap: () => duyur('Solve the “blether” puzzle to open it.') };
      return { ad: 'Take the lever handle', yap: () => { bayrakKoy(BIT.SAP); duyur('⚙️ You got the lever handle! Fit it on the broken switch.', 3500); hud(); kaydet(); } };
    }
    return null;
  });

  let bilindi = cozuk(), yanlisAn = 0;
  const kayip = [0, 0, 0];
  kareler.push((dt, t) => {
    if (!G.ekran && G.oyunda) {
      // taşıyan oyuncu yoksa (çıktı, öldü, hapse düştü) parça kaidesine döner
      if ((durum.mahkum || durum.olu) && elimde() >= 0) olaylar.parcaBirak();
      for (let i = 0; i < 3; i++) {
        const y = yer(i), sahipsiz = y !== 'ev' && y[0] !== 's' && y !== kimlik && !digerleri.has(y);
        if (!sahipsiz) kayip[i] = 0; else if (!kayip[i]) kayip[i] = t; else if (t - kayip[i] > 5000) { tasi(i, 'ev'); kayip[i] = 0; }
      }
      // iki oyuncu aynı anda aynı yuvaya koyduysa biri geri döner
      for (let i = 1; i < 3; i++) if (yer(i)[0] === 's' && durum.parca.slice(0, i).some(p => p[0] === yer(i))) tasi(i, 'ev');
      const dizi = [0, 1, 2].map(yuvada);
      if (cozuk() || dizi.some(i => i < 0)) yanlisAn = 0;
      else if (dizi.every((i, k) => i === k)) { bayrakKoy(BIT.BULMACA); kaydet(); }
      else if (!yanlisAn) yanlisAn = t;
      else if (t - yanlisAn > 1600) { dizi.forEach(i => tasi(i, 'ev')); duyur('✗ That is not how it sounds! The pieces jump back.', 3000); yanlisAn = 0; kaydet(); }
    }
    if (cozuk() && !bilindi && G.oyunda) { duyur('🔓 /ˈbleð.ər/ — well said! The glass case opens.', 4000); hud(); }
    bilindi = cozuk();
    cam.position.y += ((cozuk() ? 2.75 : 1.55) - cam.position.y) * Math.min(1, dt * 2);
    cam.visible = cam.position.y < 2.7; kol.visible = !bayrakVar(BIT.SAP);

    // parçaların yeri: kaide, yuva, benim elim ya da arkadaşın başının üstü
    taslar.forEach((m, i) => {
      const y = cozuk() ? 's' + i : yer(i), benim = !G.ekran && y === kimlik, ust = benim ? kamera : sahne;
      if (m.parent !== ust) ust.add(m);
      m.visible = true; m.scale.setScalar(1);
      if (benim) { m.position.set(0, -0.36, -0.9); m.rotation.set(-0.2, 0, 0); m.scale.setScalar(0.45); m.visible = !durum.acik; }
      else if (y === 'ev') { m.position.set(EV[i][0], 1.4 + Math.sin(t / 380 + i * 2) * 0.05, EV[i][1]); m.rotation.set(0, t / 900 + i * 2, 0); }
      else if (y[0] === 's') { m.position.set(YUVA[+y[1]], 1.55, DUVAR + 0.1); m.rotation.set(0, 0, 0); }
      else { const d = digerleri.get(y); m.visible = !!d; if (d) { m.position.copy(d.g.position).y += 2.55; m.rotation.set(0, Math.atan2(kamera.position.x - m.position.x, kamera.position.z - m.position.z), 0); m.scale.setScalar(0.55); m.visible = d.g.visible; } }
    });
  });
}
