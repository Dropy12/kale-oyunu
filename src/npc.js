// Zindan halkı: hizmetçiler, muhafız, tüccar. Konuşma, el kol hareketleri, ağız oynaması, devriye
import * as THREE from 'three';
import { sahne, kamera, goruste } from './sahne.js';
import { O, G, durum, digerleri, kareler, etkilesimler, olaylar } from './temel.js';
import { gltf, engel, haleSprite } from './yapi.js';
import { karakter, etiket, bakisAyarla, canlandir, agizAc, hareketOynat, HAREKET } from './karakter.js';
import { diyalogAc, kapat, portre, metin, dugme, secenekleriSil } from './arayuz.js';
import { cal, oku, agizAcikligi } from './ses.js';
import { dukkan } from './esya.js';

export const npcler = [];
const kadin = (sac, sacRengi, ton) => ({ bas: 'kadin_bas', govde: 'kadin_koylu', sac, sacRengi, ton });

// uzun etek, önlük ve başlık
function hizmetciKiyafeti(g, etekRengi, oturan) {
  const beyaz = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.9, side: THREE.DoubleSide });
  if (!oturan) {
    const kumas = new THREE.MeshStandardMaterial({ color: etekRengi, roughness: 0.95, side: THREE.DoubleSide });
    const etekG = new THREE.CylinderGeometry(0.155, 0.36, 0.98, 24, 4, true), ep = etekG.attributes.position;
    for (let n = 0; n < ep.count; n++) { const a = Math.atan2(ep.getX(n), ep.getZ(n)), k = 1 + 0.07 * Math.sin(a * 11) * (0.5 - ep.getY(n)); ep.setX(n, ep.getX(n) * k); ep.setZ(n, ep.getZ(n) * k * 0.85); }
    etekG.computeVertexNormals();
    const etek = new THREE.Mesh(etekG, kumas); etek.position.y = 0.55; g.add(etek);
    const onluk = new THREE.Mesh(new THREE.CylinderGeometry(0.163, 0.345, 0.76, 14, 1, true, -0.6, 1.2), beyaz); onluk.position.y = 0.66; onluk.scale.z = 0.9; g.add(onluk);
    const kusak = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.162, 0.06, 20, 1, true), beyaz); kusak.position.y = 1.05; kusak.scale.z = 0.86; g.add(kusak);
  }
  const basligi = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 8, 0, Math.PI * 2, 0, 1.25), beyaz);
  g.updateMatrixWorld(true);
  const k = new THREE.Box3().setFromObject(g.children[0]); basligi.position.set(0, k.max.y - 0.082, -0.02); g.add(basligi); g.updateMatrixWorld(true); g.children[0].getObjectByName('Head').attach(basligi);
}

function npcYap(t) {
  const g = karakter(t.tip, { agiz: true }), [x, z] = t.yer;
  if (t.hizmetci) hizmetciKiyafeti(g, t.etek, t.poz === 'oturan');
  g.position.set(x, 0, z); g.userData.poz = t.poz || 'ayakta'; g.userData.govde = t.don || 0; g.rotation.y = (t.don || 0) + Math.PI;
  etiket(t.h.isim, g, t.poz === 'oturan' ? 1.75 : 2.15);
  if (t.mesale) {
    const el = g.children[1].getObjectByName('hand_l');
    if (el) { g.updateMatrixWorld(true); const m = gltf.mesale.scene.clone(true), tut = new THREE.Group(); tut.add(m); const b = new THREE.Box3().setFromObject(m), s = 0.62 / (b.max.y - b.min.y); m.scale.multiplyScalar(s); m.position.y = -b.min.y * s - 0.25;
      const alevS = haleSprite(0.42); alevS.position.y = 0.45; tut.add(alevS); sahne.add(tut); t.tut = { grup: tut, el }; }
  }
  if (!t.tur) engel(x, z, 0.5, 0.5);
  return { ...t, g, x, z, sira: 0, hedef: 1, hareketAn: 0 };
}

function soyle(n, i) {
  const s = n.h.satirlar[i % n.h.satirlar.length];
  metin(s.yazi); s.ses ? cal(s.ses) : oku(s.yazi, !!n.erkek);
}
function konus(n) {
  diyalogAc(n.h.isim, n.tuccar ? 'tuccar' : ''); G.konusan = n; durum.npc = npcler.indexOf(n); portre(null);
  if (n.poz !== 'oturan') hareketOynat(n.g, HAREKET.selam, 1.6);   // el hareketleri ayakta animasyonları; oturanı ayağa kaldırır
  n.hareketAn = performance.now() + 3200;
  const ciz = () => {
    secenekleriSil(); soyle(n, n.sira);
    if (n.tuccar) dukkan(ciz);
    dugme('Tell me more', () => { n.sira++; ciz(); });
    dugme('Bye', kapat, 'tekrar');
  };
  ciz();
}

const goz = new THREE.Vector3(), el = new THREE.Vector3();
export function npcKur() {
  const h = O.hizmetciler;
  npcler.push(...[
    { h: h[0], tip: kadin('kadin_sac2', 0x8f3f17, 0x8d8fb8), etek: 0x3b3247, yer: [-2.8, -8], tur: [[-2.8, -8], [-2.8, -15.5]], hizmetci: true },
    { h: O.muhafiz, tip: { bas: 'erkek_bas', govde: 'erkek_koylu', sac: 'erkek_sac2', sacRengi: 0x1c1410, ton: 0x6b6e78 }, yer: [7.7, -11], don: Math.PI / 2, poz: 'mesale', mesale: true, erkek: true },
    { h: h[1], tip: kadin('kadin_sac1', 0x3a2416, 0xb89a8a), etek: 0x4a2f2a, yer: [-3.2, -26.2], don: Math.PI, poz: 'kollar', hizmetci: true },
    { h: h[2], tip: kadin('kadin_sac1', 0xd9a45a, 0x90b090), etek: 0x2f4a38, yer: [-7.45, -130.6], don: -Math.PI / 2, poz: 'oturan', hizmetci: true },
    { h: O.tuccar, tip: { bas: 'erkek_bas', govde: 'tuccar_govde', ton: 0xc8a070 }, yer: [-7.1, -124], don: -Math.PI / 2, poz: 'kollar', erkek: true, tuccar: true }
  ].map(npcYap));

  etkilesimler.push(() => {
    if (durum.kat) return null;
    const n = npcler.find(n => Math.hypot(durum.x - n.g.position.x, durum.z - n.g.position.z) < (n.tuccar ? 2.7 : 2.3));
    return n ? { ad: n.tuccar ? `Trade with ${n.h.isim}` : `Talk to ${n.h.isim}`, yap: () => konus(n) } : null;
  });

  olaylar.npcKareleri = (dt, t) => {
    const izlenen = G.takip && digerleri.get(G.takip);
    npcler.forEach((n, sira) => {
      const g = n.g, px = g.position.x, pz = g.position.z;
      g.visible = (G.ekran && !izlenen) || (Math.abs(kamera.position.z - pz) < 30 && goruste(px, 1.1, pz, 1.6));
      if (n.tut) n.tut.grup.visible = g.visible && G.konusan !== n;   // konuşurken meşalenin alevi yüzünü kapatmasın
      if (!g.visible) return;
      // kime bakıyor: onunla konuşan (ben ya da bir arkadaş), yoksa yakındaki oyuncu
      const ben = G.konusan === n, arkadas = !ben && [...digerleri.values()].find(d => d.npc === sira && d.r), konusuyor = ben || !!arkadas;
      let hedef = null;
      if (ben) hedef = kamera.position;
      else if (arkadas) hedef = goz.set(arkadas.g.position.x, arkadas.g.position.y + 1.62, arkadas.g.position.z);
      else if (izlenen) hedef = goz.set(izlenen.g.position.x, izlenen.g.position.y + 1.62, izlenen.g.position.z);
      else if (!G.ekran && G.oyunda) hedef = goz.set(durum.x, durum.h + 1.62, durum.z);
      const uzak = hedef ? Math.hypot((ben ? durum.x : hedef.x) - px, (ben ? durum.z : hedef.z) - pz) : 99;
      if (!konusuyor && uzak > 5) hedef = null;
      // devriye gezen hizmetçi, biri yaklaşınca durup ona döner
      let hiz = 0, yaw = hedef ? Math.atan2((ben ? durum.x : hedef.x) - px, (ben ? durum.z : hedef.z) - pz) - Math.PI : n.don ?? g.userData.govde;
      if (n.tur && !konusuyor && uzak > 3) {
        const [tx, tz] = n.tur[n.hedef], dx = tx - px, dz = tz - pz, d = Math.hypot(dx, dz);
        if (d < 0.1) n.hedef = 1 - n.hedef; else { hiz = 0.9; g.position.x += dx / d * hiz * dt; g.position.z += dz / d * hiz * dt; yaw = Math.atan2(dx, dz) - Math.PI; }
      }
      g.userData.konusuyor = konusuyor;
      // oturan NPC'nin yalnız başı döner
      if (n.poz === 'oturan') bakisAyarla(g, n.don, 0, false, dt);
      else bakisAyarla(g, yaw, 0, hiz > 0 || konusuyor, dt);
      // yanından yürüyüp geçtiği kişiye bakmak için boynunu çevirmez
      g.userData.hedef = hiz > 0 ? null : hedef;
      if (konusuyor && n.poz !== 'oturan' && t > n.hareketAn) { n.hareketAn = t + 3500 + Math.random() * 2000; hareketOynat(g, Math.random() < 0.6 ? HAREKET.el : HAREKET.evet, 1.5); }
      canlandir(g, dt, hiz);
      agizAc(g, ben ? agizAcikligi() : arkadas ? Math.abs(Math.sin(t / 95)) * 0.7 : 0);
      if (n.tut) { n.tut.el.getWorldPosition(el); n.tut.grup.position.copy(el); n.tut.grup.rotation.y = g.rotation.y; }
    });
  };
  kareler.push(olaylar.npcKareleri);
}

// konuşulan NPC'ye yakın plan
export function yakinPlan(n) {
  const a = n.poz === 'oturan' ? n.don + Math.PI : n.g.rotation.y, p = n.g.position, oturan = n.poz === 'oturan';
  const u = 1.25, yan = 0.25;
  return { yer: new THREE.Vector3(p.x + Math.sin(a) * u + Math.cos(a) * yan, oturan ? 1.25 : 1.6, p.z + Math.cos(a) * u - Math.sin(a) * yan),
    bakis: new THREE.Vector3(p.x, (oturan ? 1.05 : 1.42) - (kamera.aspect < 1 ? 0.16 : 0), p.z), fov: 42 };
}
