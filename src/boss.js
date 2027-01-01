// Golem dövüşü: tek bir oyuncunun cihazı golemi yönetir, herkes hasarı kendi konumuna göre alır
import * as THREE from 'three';
import { clone as iskeletKopyala } from 'three/addons/utils/SkeletonUtils.js';
import { sahne, kamera } from './sahne.js';
import { $, G, durum, digerleri, BOLUM, SON, ARENA, BIT, bayrakVar, bayrakKoy, kis, aciFark, kareler, olaylar } from './temel.js';
import { gltf, modelYukle, carpar } from './yapi.js';
import { duyur, hud, golemCubugu, kapat } from './arayuz.js';
import { hasar, korumaVer } from './olum.js';
import { kimlik, gonderOlay, kaydet, sayi } from './ag.js';

const Z0 = BOLUM[ARENA].z0, BASLANGIC = { x: 0, z: Z0 - 18 };
export const arenada = (kat, z) => kat === 0 && z < Z0 - 0.8 && z > SON;
export async function bossHazirla() { await modelYukle(['golem', 'golem_Flying_Idle', 'golem_Punch', 'golem_Headbutt', 'golem_HitReact', 'golem_Death', 'kilic']); }

const golem = { x: BASLANGIC.x, z: BASLANGIC.z, yaw: 0, hx: BASLANGIC.x, hz: BASLANGIC.z, hyaw: 0, no: 0, tur: 'vur', an: -1e9, vurdu: true, sonraki: 0, savasta: false };
const hasarlar = new Map();   // oyuncu -> bu denemede verdiği hasar
let model, govde, mx, eylem = {}, disk, halka, silah, sallama = -1e9, sonVurus = -1e9, sonYayin = 0, odulVerildi = false;

const savascilar = () => {
  const l = [];
  if (!G.ekran && G.oyunda && !durum.olu && !durum.azrail && arenada(durum.kat, durum.z)) l.push({ id: kimlik, x: durum.x, z: durum.z });
  for (const [id, d] of digerleri) if (d.r && !d.olu && !d.azrail && arenada(d.kat, d.r.z)) l.push({ id, x: d.r.x, z: d.r.z });
  return l;
};
export const golemCan = () => {
  const maks = 220 * Math.max(1, digerleri.size + (G.ekran ? 0 : 1));
  let toplam = durum.hasarVerilen; for (const v of hasarlar.values()) toplam += v;
  return { maks, kalan: bayrakVar(BIT.BOSS) ? 0 : Math.max(0, maks - toplam) };
};
export const golemBilgi = golem;

function oynat(ad, sure) {
  const e = eylem[ad]; if (!e) return;
  for (const [n, a] of Object.entries(eylem)) if (n !== ad && n !== 'Flying_Idle') a.stop();
  e.reset(); e.setLoop(THREE.LoopOnce, 1); e.clampWhenFinished = true; e.setEffectiveTimeScale(sure ? e.getClip().duration / sure : 1); e.setEffectiveWeight(1); e.fadeIn(0.12).play();
  eylem.Flying_Idle.fadeOut(0.12);
}
const bekle = () => eylem.Flying_Idle.reset().setEffectiveWeight(1).fadeIn(0.25).play();
function saldiriBasla(tur) { golem.tur = tur; golem.an = performance.now(); golem.vurdu = false; oynat(tur === 'vur' ? 'Punch' : 'Headbutt', 1.8); }

function yeniden(n) {
  if (n <= durum.deneme) return;
  durum.deneme = n; durum.hasarVerilen = 0; hasarlar.clear();
  Object.assign(golem, { x: BASLANGIC.x, z: BASLANGIC.z, hx: BASLANGIC.x, hz: BASLANGIC.z, yaw: 0, hyaw: 0, savasta: false });
  if (!G.ekran && (durum.olu || arenada(durum.kat, durum.z))) {
    if (durum.acik) kapat();
    Object.assign(durum, { olu: false, azrail: false, can: 100, x: Math.random() * 6 - 3, z: Z0 - 2.5, kat: 0, yaw: 0, zip: 0 }); G.takip = null; korumaVer(4000);
  }
  $('yenilgi').style.display = 'none'; hud(); kaydet();
}

// saldırı düğmesi
export const vurabilir = () => !G.ekran && !durum.olu && !durum.azrail && !bayrakVar(BIT.BOSS) && arenada(durum.kat, durum.z);
export function saldir() {
  const t = performance.now();
  if (!vurabilir() || durum.acik || G.kilit || t - sonVurus < 550) return;
  sonVurus = sallama = t; durum.saldiriNo++;
  const dx = golem.x - durum.x, dz = golem.z - durum.z;
  if (Math.hypot(dx, dz) > 3.8 || Math.abs(aciFark(Math.atan2(dx, dz), Math.atan2(-Math.sin(durum.yaw), -Math.cos(durum.yaw)))) > 0.95) return;
  const h = durum.kilic ? 28 : 10; durum.hasarVerilen += h; duyur(`💥 ${h}`, 450); navigator.vibrate?.(30);
  if (t - golem.an > 1800) { oynat('HitReact'); setTimeout(() => { if (!bayrakVar(BIT.BOSS) && performance.now() - golem.an > 1800) bekle(); }, 450); }
  kaydet();
}

// hazır modelin mavi paslı kanatlarını da taşa çevirir: mavi ağırlıklı pikseller koyu taş rengine boyanır
function tasaCevir(tex) {
  const img = tex.image, c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 2] <= p[i]) continue;
    const y = (p[i] * 0.3 + p[i + 1] * 0.6 + p[i + 2] * 0.1) * 0.85;
    p[i] = y * 1.04; p[i + 1] = y; p[i + 2] = y * 0.92;
  }
  x.putImageData(d, 0, 0); tex.image = c; tex.needsUpdate = true;
}

export function bossKur() {
  model = new THREE.Group(); sahne.add(model);
  const o = iskeletKopyala(gltf.golem.scene); o.updateMatrixWorld(true);
  const k = new THREE.Box3().setFromObject(o), s = 2.5 / (k.max.y - k.min.y);
  o.scale.multiplyScalar(s); o.position.y = 0.45 - k.min.y * s; o.traverse(m => { if (m.isMesh) m.frustumCulled = false; }); model.add(o); govde = o;
  const tas = new Set(); o.traverse(m => { if (m.isMesh && m.material.map) tas.add(m.material); });
  new Set([...tas].map(m => m.map)).forEach(tasaCevir); for (const m of tas) m.color.multiplyScalar(0.72);
  mx = new THREE.AnimationMixer(o);
  for (const ad of ['Flying_Idle', 'Punch', 'Headbutt', 'HitReact', 'Death']) eylem[ad] = mx.clipAction(gltf['golem_' + ad].animations[0]);
  eylem.Flying_Idle.play();
  mx.addEventListener('finished', e => { if (e.action !== eylem.Death) { e.action.fadeOut(0.2); bekle(); } });

  // saldırı uyarıları: kaçmak ya da zıplamak için yerde kırmızı alan
  const uyari = () => new THREE.MeshBasicMaterial({ color: 0xff3b20, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  disk = new THREE.Mesh(new THREE.CircleGeometry(3.9, 28, -Math.PI / 2 - 1.25, 2.5).rotateX(-Math.PI / 2), uyari());
  halka = new THREE.Mesh(new THREE.RingGeometry(0.6, 8.5, 56).rotateX(-Math.PI / 2), uyari());
  for (const m of [disk, halka]) { m.position.y = 0.04; m.visible = false; sahne.add(m); }

  // elde tutulan silah: başlangıçta sopa, tüccardan kılıç alınınca kılıç
  silah = new THREE.Group(); silah.position.set(0.34, -0.42, -0.62); kamera.add(silah);
  const sopa = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.028, 0.7, 10), new THREE.MeshStandardMaterial({ color: 0x5a3c22, roughness: 0.85 })); sopa.position.y = 0.28;
  const kilic = gltf.kilic.scene.clone(true); kilic.scale.setScalar(0.78); silah.add(sopa, kilic);
  silah.visible = false;

  olaylar.ag_boss = v => {
    golem.hx = sayi(v.x, -8, 8); golem.hz = sayi(v.z, SON + 1, Z0 - 1); golem.hyaw = sayi(v.y, -7, 7);
    if ((v.n | 0) !== golem.no) { const ilk = !golem.savasta; golem.no = v.n | 0; if (!ilk) saldiriBasla(v.s === 'sarsinti' ? 'sarsinti' : 'vur'); }
    golem.savasta = true;
  };
  olaylar.ag_yeniden = v => yeniden(v.d | 0);
  $('bTekrar').onclick = () => { const n = durum.deneme + 1; gonderOlay({ olay: 'yeniden', d: n }); yeniden(n); };
  odulVerildi = !!bayrakVar(BIT.BOSS);
  if (odulVerildi) model.visible = false;

  kareler.push((dt, t) => {
    // deneme numarası herkesle aynı tutulur
    for (const d of digerleri.values()) if (d.deneme > durum.deneme) { durum.deneme = d.deneme; durum.hasarVerilen = 0; hasarlar.clear(); }
    for (const [id, d] of digerleri) if (d.deneme === durum.deneme) hasarlar.set(id, Math.max(hasarlar.get(id) || 0, d.hasar));
    const olu = !!bayrakVar(BIT.BOSS), liste = olu ? [] : savascilar(), can = golemCan();
    if (!olu && can.kalan === 0 && liste.length) bayrakKoy(BIT.BOSS);
    if (bayrakVar(BIT.BOSS) && !odulVerildi) {
      odulVerildi = true; oynat('Death', 1.4); disk.visible = halka.visible = false;
      if (!G.ekran && !durum.olu) durum.para += 50;
      duyur('🏆 The Golem is defeated! The exit gate is opening.', 4000);
      if (!G.ekran && durum.olu) { if (durum.acik) kapat(); Object.assign(durum, { olu: false, azrail: false, can: 60 }); G.takip = null; korumaVer(); duyur('✨ The Golem is defeated and your soul is free!', 4000); }
      hud(); kaydet();
      setTimeout(() => model.visible = false, 3000);
    }

    if (!olu && liste.length) {
      if (!golem.savasta) { golem.savasta = true; golem.sonraki = t + 3500; if (!G.ekran && arenada(durum.kat, durum.z)) duyur('⚔️ The Golem wakes! Dodge the red zones, jump the shockwave.', 4000); }
      const yonetici = liste.map(a => a.id).sort()[0] === kimlik;
      if (yonetici) {
        const h = liste.reduce((a, b) => Math.hypot(a.x - golem.x, a.z - golem.z) < Math.hypot(b.x - golem.x, b.z - golem.z) ? a : b);
        const dx = h.x - golem.x, dz = h.z - golem.z, d = Math.hypot(dx, dz), mesgul = t - golem.an < 1800;
        if (!mesgul) golem.yaw += aciFark(Math.atan2(dx, dz), golem.yaw) * Math.min(1, dt * 4);
        if (!mesgul && d > 2.7) { golem.x = kis(golem.x + dx / d * 2.1 * dt, -7.5, 7.5); golem.z = kis(golem.z + dz / d * 2.1 * dt, SON + 3, Z0 - 3); }
        const sars = (golem.no + 1) % 4 === 0;
        if (!mesgul && t > golem.sonraki && d < (sars ? 8 : 3.8)) { golem.no++; golem.sonraki = t + 3200; saldiriBasla(sars ? 'sarsinti' : 'vur'); }
        if (t - sonYayin > 120) { sonYayin = t; gonderOlay({ olay: 'boss', x: +golem.x.toFixed(2), z: +golem.z.toFixed(2), y: +golem.yaw.toFixed(2), n: golem.no, s: golem.tur }); }
        golem.hx = golem.x; golem.hz = golem.z; golem.hyaw = golem.yaw;
      } else {
        const k = Math.min(1, dt * 8); golem.x += (golem.hx - golem.x) * k; golem.z += (golem.hz - golem.z) * k; golem.yaw += aciFark(golem.hyaw, golem.yaw) * k;
      }
      // darbe anı
      const gecen = t - golem.an, vur = golem.tur === 'vur';
      if (!golem.vurdu && gecen > (vur ? 950 : 1150)) {
        golem.vurdu = true;
        const ben = liste.find(a => a.id === kimlik);
        if (ben && gecen < 2000) {
          const d = Math.hypot(durum.x - golem.x, durum.z - golem.z);
          if (vur ? d < 3.9 && Math.abs(aciFark(Math.atan2(durum.x - golem.x, durum.z - golem.z), golem.yaw)) < 1.25 : d < 8.5 && durum.h < 0.4) hasar(vur ? 25 : 20);
        }
      }
      // golemin içinden geçilmesin
      if (liste.some(a => a.id === kimlik)) {
        const dx = durum.x - golem.x, dz = durum.z - golem.z, d = Math.hypot(dx, dz);
        if (d < 2 && d > 0.01) { const nx = golem.x + dx / d * 2, nz = golem.z + dz / d * 2; if (!carpar(nx, nz, durum.x, durum.z, 0)) { durum.x = nx; durum.z = nz; } }
      }
      const uyarida = !golem.vurdu && t - golem.an < 1200;
      disk.visible = uyarida && vur; halka.visible = uyarida && !vur;
      disk.position.set(golem.x, 0.04, golem.z); disk.rotation.y = golem.yaw; halka.position.set(golem.x, 0.04, golem.z);
      disk.material.opacity = halka.material.opacity = 0.18 + 0.2 * Math.abs(Math.sin(t / 90));
    } else if (!olu) { golem.savasta = false; disk.visible = halka.visible = false; }

    model.position.set(golem.x, 0, golem.z); model.rotation.y = golem.yaw;
    const azrailli = durum.azrail || !!digerleri.get(G.takip)?.azrail;   // Azrail sahnesinde (kendi ya da izlenen oyuncunun) golem görüşü kapatmasın
    govde.visible = !azrailli; if (azrailli) disk.visible = halka.visible = false;
    if (model.visible && (G.ekran || Math.abs(kamera.position.z - golem.z) < 45)) mx.update(dt);
    const benArenada = !G.ekran && arenada(durum.kat, durum.z);
    golemCubugu(!bayrakVar(BIT.BOSS) && golem.savasta && (benArenada || G.ekran || durum.olu) ? can.kalan / can.maks : null);

    // eldeki silah ve vuruş hareketi
    silah.visible = G.oyunda && vurabilir() && !durum.acik;
    $('tVur').style.display = silah.visible ? 'block' : 'none';
    silah.children[0].visible = !durum.kilic; silah.children[1].visible = !!durum.kilic;
    const v = Math.min(1, (t - sallama) / 380), s = v < 1 ? Math.sin(v * Math.PI) : 0;
    silah.rotation.set(-0.35 - s * 1.35, 0.1, 0.28 - s * 0.55); silah.position.set(0.34 - s * 0.2, -0.42 + s * 0.08, -0.62 - s * 0.12);
    // diğer oyuncuların elindeki kılıç
    for (const d of digerleri.values()) {
      if (d.kilic && !d.silah) { const el = d.g.children[1]?.getObjectByName('hand_r'); if (el) { d.silah = gltf.kilic.scene.clone(true); d.silah.rotation.set(0, 0, -Math.PI / 2); el.add(d.silah); } }
    }
    // herkes öldüyse yeniden deneme
    const herkes = [...digerleri.values()], benVar = !G.ekran && G.oyunda;
    const yenildi = !olu && !durum.azrail && (benVar || herkes.length > 0) && (!benVar || durum.olu) && herkes.every(d => d.olu && d.deneme === durum.deneme);
    $('yenilgi').style.display = yenildi ? 'flex' : 'none';
  });
}
