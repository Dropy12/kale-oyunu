// Golem dövüşü: tek bir oyuncunun cihazı golemi yönetir, herkes hasarı kendi konumuna göre alır.
// Canı yarıya inince golem herkese bir soru sorar: biri bilirse sersemler, kimse bilemezse güçlenir.
import * as THREE from 'three';
import { clone as iskeletKopyala } from 'three/addons/utils/SkeletonUtils.js';
import { sahne, kamera } from './sahne.js';
import { $, O, G, durum, digerleri, BOLUM, SON, ARENA, BIT, bayrakVar, bayrakKoy, kis, aciFark, kareler, olaylar } from './temel.js';
import { gltf, modelYukle, carpar } from './yapi.js';
import { duyur, hud, golemCubugu, kapat, diyalogAc, portre, metin, dugme, secenekleriSil } from './arayuz.js';
import { cal, oku } from './ses.js';
import { hasar, korumaVer } from './olum.js';
import { kimlik, gonderOlay, kaydet, sayi } from './ag.js';

const Z0 = BOLUM[ARENA].z0, BASLANGIC = { x: 0, z: Z0 - 18 };
const CAN = 500, SORU_SURESI = 40000;   // oyuncu başına can, golemin sorusuna ayrılan süre
// normal ve güçlenmiş hali: yürüme hızı, saldırı aralığı, yumruk ve sarsıntı hasarı
const GUC = [{ hiz: 2.4, aralik: 2600, yumruk: 35, sarsinti: 30 }, { hiz: 3.1, aralik: 2100, yumruk: 49, sarsinti: 42 }];
export const arenada = (kat, z) => kat === 0 && z < Z0 - 0.8 && z > SON;
export async function bossHazirla() { await modelYukle(['golem', 'golem_Flying_Idle', 'golem_Punch', 'golem_Headbutt', 'golem_HitReact', 'golem_Death', 'kilic']); }

const golem = { x: BASLANGIC.x, z: BASLANGIC.z, yaw: 0, hx: BASLANGIC.x, hz: BASLANGIC.z, hyaw: 0, no: 0, tur: 'vur', an: -1e9, vurdu: true, sonraki: 0, sersem: 0, savasta: false };
const hasarlar = new Map();   // oyuncu -> bu denemede verdiği hasar
let model, govde, mx, eylem = {}, disk, halka, silah, sallama = -1e9, sonVurus = -1e9, sonYayin = 0, odulVerildi = false;
let taslar = [], golemResmi = null, soruAn = 0, sonEvre = 0;

const savascilar = () => {
  const l = [];
  if (!G.ekran && G.oyunda && !durum.olu && !durum.azrail && arenada(durum.kat, durum.z)) l.push({ id: kimlik, x: durum.x, z: durum.z });
  for (const [id, d] of digerleri) if (d.r && !d.olu && !d.azrail && arenada(d.kat, d.r.z)) l.push({ id, x: d.r.x, z: d.r.z });
  return l;
};
export const golemCan = () => {
  const maks = CAN * Math.max(1, digerleri.size + (G.ekran ? 0 : 1));
  let toplam = durum.hasarVerilen; for (const v of hasarlar.values()) toplam += v;
  const sifa = durum.evre === 2 ? maks * 0.3 : 0;   // soruyu kimse bilemediyse canının bir kısmı geri gelir
  return { maks, kalan: bayrakVar(BIT.BOSS) ? 0 : Math.max(0, Math.min(maks, maks + sifa - toplam)) };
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

const denemeyeGec = n => { durum.deneme = n; durum.hasarVerilen = 0; durum.evre = 0; durum.golemCevap = 0; hasarlar.clear(); };
function yeniden(n) {
  if (n <= durum.deneme) return;
  denemeyeGec(n);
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
  if (!vurabilir() || durum.acik || G.kilit || durum.evre === 1 || t - sonVurus < 550) return;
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

// golemin kendi modelinden diyalog portresi çizer
function golemPortresi() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true }); r.setSize(384, 384, false);
  const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xdfe8ff, 0x5a4634, 3));
  const l = new THREE.DirectionalLight(0xffb070, 3); l.position.set(2, 2, 3); s.add(l);
  const o = iskeletKopyala(gltf.golem.scene), m = new THREE.AnimationMixer(o);
  m.clipAction(gltf.golem_Flying_Idle.animations[0]).play(); m.update(0.4); s.add(o); o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o), orta = b.getCenter(new THREE.Vector3()), boy = b.getSize(new THREE.Vector3());
  const k = new THREE.PerspectiveCamera(30, 1, 0.01, 1000), uzak = Math.max(boy.x, boy.y) * 0.5 / Math.tan(15 * Math.PI / 180);
  k.position.set(orta.x, orta.y + boy.y * 0.08, b.max.z + uzak * 0.85); k.lookAt(orta);
  r.render(s, k); const adres = r.domElement.toDataURL(); r.dispose(); r.forceContextLoss();
  return adres;
}
function golemSor() {
  const no = durum.deneme % O.golemSorulari.length, s = O.golemSorulari[no];
  if (durum.acik) kapat();
  diyalogAc('Stone Golem', 'golem'); durum.soru = 200 + no; portre(golemResmi || null);
  metin(`${s.soru}\n⚠️ If nobody knows, I grow STRONGER!`);
  s.ses ? cal(s.ses) : oku(s.soru, true, 0.2);
  s.cevaplar.forEach((c, n) => dugme(`${'ABCD'[n]}) ${c}`, () => {
    secenekleriSil(); durum.soru = -1;
    if (n + 1 === s.dogru) { durum.golemCevap = 1; metin('"Grrr... ye ken yer Scots."'); }
    else { durum.golemCevap = 2; metin('"WRONG!" Maybe yer pals ken it...'); }
    kaydet();
  }, 'cevap'));
}
const kutuAcik = () => durum.acik && $('diyalog').classList.contains('golem');

export function bossKur() {
  model = new THREE.Group(); sahne.add(model);
  const o = iskeletKopyala(gltf.golem.scene); o.updateMatrixWorld(true);
  const k = new THREE.Box3().setFromObject(o), s = 2.5 / (k.max.y - k.min.y);
  o.scale.multiplyScalar(s); o.position.y = 0.45 - k.min.y * s; o.traverse(m => { if (m.isMesh) m.frustumCulled = false; }); model.add(o); govde = o;
  const tas = new Set(); o.traverse(m => { if (m.isMesh && m.material.map) tas.add(m.material); });
  new Set([...tas].map(m => m.map)).forEach(tasaCevir); for (const m of tas) m.color.multiplyScalar(0.72);
  taslar = [...tas];
  try { golemResmi = golemPortresi(); } catch (e) { console.warn('golem portrait', e); }   // dövüşün ortasında takılmasın diye baştan çizilir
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
  let gomuldu = odulVerildi;

  kareler.push((dt, t) => {
    // deneme numarası ve sorunun evresi (0 sorulmadı, 1 soruluyor, 2 güçlendi, 3 bilindi) herkesle aynı tutulur
    for (const d of digerleri.values()) if (d.deneme > durum.deneme) denemeyeGec(d.deneme);
    for (const [id, d] of digerleri) if (d.deneme === durum.deneme) { hasarlar.set(id, Math.max(hasarlar.get(id) || 0, d.hasar)); durum.evre = Math.max(durum.evre, d.evre); }
    const olu = !!bayrakVar(BIT.BOSS), liste = olu ? [] : savascilar(), can = golemCan();
    if (!olu && can.kalan === 0 && liste.length) { bayrakKoy(BIT.BOSS); if (kutuAcik()) kapat(); }
    if (bayrakVar(BIT.BOSS) && !odulVerildi) {
      odulVerildi = true; oynat('Death', 1.4); disk.visible = halka.visible = false;
      if (!G.ekran && !durum.olu) durum.para += 50;
      duyur('🏆 The Golem is defeated! The exit gate is opening.', 4000);
      if (!G.ekran && durum.olu) { if (durum.acik) kapat(); Object.assign(durum, { olu: false, azrail: false, can: 60 }); G.takip = null; korumaVer(); duyur('✨ The Golem is defeated and your soul is free!', 4000); }
      hud(); kaydet();
      setTimeout(() => gomuldu = true, 3000);
    }

    if (!olu && liste.length) {
      if (!golem.savasta) { golem.savasta = true; golem.sonraki = t + 3500; if (!G.ekran && arenada(durum.kat, durum.z)) duyur('⚔️ The Golem wakes! Dodge the red zones, jump the shockwave.', 4000); }
      const ben = liste.find(a => a.id === kimlik);
      if (ben && durum.evre === 0 && can.kalan <= can.maks / 2) durum.evre = 1;
      if (durum.evre === 1) {
        if (!soruAn) { soruAn = t; golem.vurdu = true; oynat('Headbutt', 1.6); }
        if (ben && !durum.golemCevap && !kutuAcik() && !G.kilit) golemSor();
        const cevabi = a => a.id === kimlik ? durum.golemCevap : digerleri.get(a.id)?.golemCevap;
        if (durum.golemCevap === 1 || [...digerleri.values()].some(d => d.deneme === durum.deneme && d.golemCevap === 1)) durum.evre = 3;
        else if (ben && (liste.every(a => cevabi(a) === 2) || t - soruAn > SORU_SURESI)) durum.evre = 2;
        if (kutuAcik()) $('isim').textContent = `Stone Golem · ${Math.max(0, Math.ceil((SORU_SURESI - (t - soruAn)) / 1000))}s`;
      }
      const guc = GUC[durum.evre === 2 ? 1 : 0], donuk = durum.evre === 1 || t < golem.sersem;
      const yonetici = liste.map(a => a.id).sort()[0] === kimlik;
      if (yonetici) {
        const h = liste.reduce((a, b) => Math.hypot(a.x - golem.x, a.z - golem.z) < Math.hypot(b.x - golem.x, b.z - golem.z) ? a : b);
        const dx = h.x - golem.x, dz = h.z - golem.z, d = Math.hypot(dx, dz), mesgul = donuk || t - golem.an < 1800;
        if (!mesgul) golem.yaw += aciFark(Math.atan2(dx, dz), golem.yaw) * Math.min(1, dt * 4);
        if (!mesgul && d > 2.7) { golem.x = kis(golem.x + dx / d * guc.hiz * dt, -7.5, 7.5); golem.z = kis(golem.z + dz / d * guc.hiz * dt, SON + 3, Z0 - 3); }
        const sars = (golem.no + 1) % 4 === 0;
        if (!mesgul && t > golem.sonraki && d < (sars ? 8 : 3.8)) { golem.no++; golem.sonraki = t + guc.aralik; saldiriBasla(sars ? 'sarsinti' : 'vur'); }
        if (t - sonYayin > 120) { sonYayin = t; gonderOlay({ olay: 'boss', x: +golem.x.toFixed(2), z: +golem.z.toFixed(2), y: +golem.yaw.toFixed(2), n: golem.no, s: golem.tur }); }
        golem.hx = golem.x; golem.hz = golem.z; golem.hyaw = golem.yaw;
      } else {
        const k = Math.min(1, dt * 8); golem.x += (golem.hx - golem.x) * k; golem.z += (golem.hz - golem.z) * k; golem.yaw += aciFark(golem.hyaw, golem.yaw) * k;
      }
      // darbe anı
      const gecen = t - golem.an, vur = golem.tur === 'vur';
      if (!golem.vurdu && gecen > (vur ? 950 : 1150)) {
        golem.vurdu = true;
        if (ben && gecen < 2000) {
          const d = Math.hypot(durum.x - golem.x, durum.z - golem.z);
          if (vur ? d < 3.9 && Math.abs(aciFark(Math.atan2(durum.x - golem.x, durum.z - golem.z), golem.yaw)) < 1.25 : d < 8.5 && durum.h < 0.4) hasar(vur ? guc.yumruk : guc.sarsinti);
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

    // sorunun sonucu
    if (durum.evre !== 1) soruAn = 0;
    if (durum.evre !== sonEvre) {
      sonEvre = durum.evre;
      if (durum.evre >= 2 && !olu) {
        if (kutuAcik()) kapat();
        golem.vurdu = true; golem.sonraki = t + 2500; golem.sersem = durum.evre === 3 ? t + 5000 : 0;
        if (G.oyunda) duyur(durum.evre === 2 ? '🔥 Nobody knew it! The Golem grows STRONGER!' : '✨ Correct! The Golem is stunned!', 4000);
      }
    }
    const guclu = durum.evre === 2 && !olu;
    model.scale.setScalar(guclu ? 1.14 : 1);
    for (const m of taslar) m.emissive.setRGB(guclu ? 0.22 + 0.1 * Math.sin(t / 130) : 0, guclu ? 0.03 : 0, 0);
    model.position.set(golem.x, 0, golem.z); model.rotation.y = golem.yaw;
    const azrailli = durum.azrail || !!digerleri.get(G.takip)?.azrail;   // Azrail sahnesinde (kendi ya da izlenen oyuncunun) golem görüşü kapatmasın
    govde.visible = !azrailli; if (azrailli) disk.visible = halka.visible = false;
    model.visible = !gomuldu && ((G.ekran && !G.takip) || Math.abs(kamera.position.z - golem.z) < 40);
    if (model.visible) mx.update(dt);
    const benArenada = !G.ekran && arenada(durum.kat, durum.z);
    golemCubugu(!bayrakVar(BIT.BOSS) && golem.savasta && (benArenada || G.ekran || durum.olu) ? golemCan().kalan / can.maks : null, guclu);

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
