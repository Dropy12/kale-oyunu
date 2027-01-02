// Giriş noktası: menü, karakter seçimi, ana döngü, kamera ve oyunun sonu
import * as THREE from 'three';
import { renderer, sahne, kamera, sis, SIS, ortam, ORTAM, fener, havuz, hizAyarla, gorusGuncelle } from './sahne.js';
import { $, P, G, durum, digerleri, sorular, kis, KAT, BITIS_Z, BIT, bayrakVar, bayrakKoy, siradakiDurak, kareler, bolumNo } from './temel.js';
import { modelYukle, alevler, tavan, alevleriKur, alevZamani, sabitle, uzaklariGizle } from './yapi.js';
import { kur, kapilar, DURAK } from './harita.js';
import { TIPLER, karakterHazirla, bakisAyarla, canlandir } from './karakter.js';
import { ses, yukleSes } from './ses.js';
import { arayuz, hud, kapat } from './arayuz.js';
import { ag, SUNUCULAR, baglan, uzakOyunculariGuncelle, yayinla, kaydet, yukleKayit } from './ag.js';
import { azrailHazirla } from './olum.js';
import { hapisKur } from './hapis.js';
import { esyaKur } from './esya.js';
import { tuzakKur, tuzakYani } from './tuzak.js';
import { bulmacaKur } from './bulmaca.js';
import { fonetikKur } from './fonetik.js';
import { anahtarKur } from './anahtar.js';
import { bossHazirla, bossKur, golemBilgi, golemCan } from './boss.js';
import { npcKur, yakinPlan, npcler } from './npc.js';
import { sorguKur } from './sorgu.js';
import { kontrolKur, tamEkran, joyBitir, eylem, dokunmatik } from './kontrol.js';
import { ekranBaslat, ekranKare, takipKamerasi } from './ekran.js';

// ---------- giriş ----------
function oyuncuBaslat() {
  $('menu').style.display = 'none'; $('giris').style.display = 'flex';
  let secili = Math.floor(Math.random() * TIPLER.length);
  const ciz = () => $('secim').replaceChildren(...TIPLER.map((t, i) => { const b = document.createElement('button'); b.textContent = t.ad; b.className = i === secili ? 'secili' : ''; b.onclick = () => { secili = i; ciz(); }; return b; }));
  ciz();
  $('bGir').onclick = async () => {
    ses.resume(); window.speechSynthesis?.speak(new SpeechSynthesisUtterance(''));
    if (dokunmatik) tamEkran();
    G.ben = { ad: $('ad').value.trim() || 'Player', k: secili };
    $('bGir').disabled = true; $('bGir').textContent = 'Connecting...';
    let kayitli = false;
    if (!G.tek) {
      try { await baglan(); } catch { $('bGir').disabled = false; $('bGir').textContent = 'Connection failed, tap to retry'; return; }
      await new Promise(r => setTimeout(r, 1300));
      if (digerleri.size >= 4) { ag.istemci.end(); ag.istemci = null; $('bGir').textContent = 'This room is full (4 players)'; return; }
      kayitli = yukleKayit();
    }
    if (!kayitli) { durum.x = (Math.random() - 0.5) * 3; durum.basla = Date.now(); }
    else if (!durum.olu && durum.can <= 0) durum.can = 60;   // Azrail sorusu sırasında sayfa yenilendiyse
    G.oyunda = true; $('giris').style.display = 'none'; arayuz(true); $('bTam').style.display = 'block'; hud();
    [...window.OYUN.yanlisSesler, ...sorular.map(s => s.ses).filter(Boolean)].forEach(yukleSes);
  };
}

// ölen oyuncu sırayla arkadaşlarını izleyebilir
function sonrakiniIzle() {
  const l = [...digerleri].filter(([, d]) => !d.olu).map(([id]) => id);
  G.takip = l[l.indexOf(G.takip) + 1] ?? null;
}

// ---------- kamera ----------
const goz = new THREE.Vector3(), gozQ = new THREE.Quaternion(), sinemaQ = new THREE.Quaternion(), bakM = new THREE.Matrix4(), UST = new THREE.Vector3(0, 1, 0), aci = new THREE.Euler(0, 0, 0, 'YXZ');
const bakilan = new THREE.Vector3(), yana = new THREE.Vector3();
let sinema = 0, plan = null, kayik = 0;
function oyuncuKamerasi(dt) {
  const izlenen = durum.olu && G.takip ? digerleri.get(G.takip) : null;
  if (izlenen?.r) { sinema = 0; return takipKamerasi(izlenen); }
  tavan.visible = true; sis.density = SIS; ortam.intensity = ORTAM;
  goz.set(durum.x, durum.kat * KAT + (durum.olu ? 0.55 : 1.65) + durum.h, durum.z);
  gozQ.setFromEuler(aci.set(durum.pitch, durum.yaw, 0));
  // biriyle konuşurken ya da Azrail belirince yakın plan
  const n = G.konusan;
  if (n) { plan = n.azrail ? n : yakinPlan(n); kayik = durum.acik && kamera.aspect > 1 ? 1 : 0; }
  if (plan && plan.yer.distanceTo(goz) > 7) { plan = null; sinema = 0; }   // ışınlanınca kamera haritayı boydan boya uçmasın
  sinema = plan ? kis(sinema + (n ? dt : -dt) * 2.2, 0, 1) : 0;
  const k = sinema * sinema * (3 - 2 * sinema);
  kamera.position.copy(goz); kamera.quaternion.copy(gozQ);
  if (k > 0) {
    // yatay ekranda diyalog kutusu sağda durur: konuşulan kişi solda kalsın
    yana.subVectors(plan.bakis, plan.yer); const uzaklik = yana.length(); yana.cross(UST).normalize();
    bakilan.copy(plan.bakis).addScaledVector(yana, kayik * 0.6 * uzaklik * Math.tan(plan.fov * Math.PI / 360) * kamera.aspect);
    sinemaQ.setFromRotationMatrix(bakM.lookAt(plan.yer, bakilan, UST));
    kamera.position.lerp(plan.yer, k); kamera.quaternion.slerp(sinemaQ, k);
  } else if (!n) plan = null;
  const fov = 72 + ((plan?.fov ?? 72) - 72) * k;
  if (kamera.fov !== fov) { kamera.fov = fov; kamera.updateProjectionMatrix(); }
}

// ---------- hedef oku ----------
const ok = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 4), new THREE.MeshBasicMaterial({ color: 0xffe14a, fog: false }));
ok.rotation.x = Math.PI; sahne.add(ok);
function okGuncelle(t) {
  ok.visible = G.oyunda && !G.ekran && !durum.bitti && !durum.acik && !durum.mahkum && !durum.olu && !durum.azrail;
  if (!ok.visible) return;
  const i = siradakiDurak();
  let x = 0, z = BITIS_Z, y = 0;
  if (durum.kat) { z = -73.2; y = -KAT; }                        // çukurdan çıkış merdiveni
  else if (i >= 0) { x = DURAK[i].x; z = DURAK[i].z; y = DURAK[i].kat * KAT; }
  else if (!bayrakVar(BIT.BOSS)) { x = golemBilgi.x; z = golemBilgi.z; y = 1.2; }
  if (i < 0 && Math.hypot(x - durum.x, z - durum.z) < 7) ok.visible = false;   // golemin dibinde ok görüşü kapatmasın
  ok.position.set(x, y + 2.8 + Math.sin(t / 250) * 0.15, z); ok.rotation.y = t / 400;
}

// ---------- oyun sonu: çıkışa ilk ulaşan bütün takımı kurtarır ----------
let kacisAn = 0, bitisGosterildi = false;
function sonKontrol(t) {
  if (!G.ekran && G.oyunda && !durum.bitti && !durum.olu && durum.cozulen === sorular.length && bayrakVar(BIT.BOSS) && !durum.kat && durum.z < BITIS_Z) {
    durum.bitti = Math.max(1, Math.round((Date.now() - durum.basla) / 1000)); hud(); kaydet();
  }
  const hepsi = [...digerleri.values()].map(d => ({ ad: d.ad, bitti: d.bitti, yanlis: d.yanlis, olu: d.olu }));
  if (G.ben && G.oyunda) hepsi.push({ ad: G.ben.ad, bitti: durum.bitti, yanlis: durum.yanlis, olu: durum.olu });
  if (!hepsi.some(o => o.bitti)) { kacisAn = 0; return; }
  kacisAn ||= t;
  if (bitisGosterildi || t - kacisAn < 2500) return;   // aynı anda çıkanların süresi de yazılsın
  bitisGosterildi = true; joyBitir(); if (durum.acik) kapat(); arayuz(false);
  $('diyalog').style.display = 'none'; $('ust').style.display = 'none';
  $('sonuc').replaceChildren(...hepsi.sort((a, b) => (a.bitti || 1e9) - (b.bitti || 1e9)).map((o, n) => {
    const li = document.createElement('div');
    li.textContent = o.olu ? `💀 ${o.ad} · mistakes: ${o.yanlis}` : o.bitti ? `${['🥇', '🥈', '🥉', '🏅'][n] || '🏅'} ${o.ad} · ${o.bitti}s · mistakes: ${o.yanlis}`
      : `🤝 ${o.ad} · saved by the team · mistakes: ${o.yanlis}`;
    return li;
  }));
  $('zafer').style.display = 'flex';
}

// ---------- döngü ----------
let once = performance.now();
const isiklar = alevler;   // en yakın 3 meşaleye gerçek ışık verilir
let sonBayrak = 0;
function dongu(t) {
  const dt = Math.min(0.1, (t - once) / 1000); once = t;
  hizAyarla(t);
  gorusGuncelle();
  uzakOyunculariGuncelle(dt, t, bakisAyarla, canlandir, kamera);
  for (const f of kareler) f(dt, t);
  if (G.bayrak !== sonBayrak) { sonBayrak = G.bayrak; hud(); }   // arkadaşın aldığı anahtar, kol vb. hemen görünsün
  if (G.ekran) ekranKare(dt, t); else { oyuncuKamerasi(dt); yayinla(t); }
  okGuncelle(t);
  sonKontrol(t);
  kapilar.forEach((k, i) => { if (bayrakVar(i)) k.position.y = Math.min(3.7, k.position.y + dt * 2.2); });
  document.body.classList.toggle('olu', !G.ekran && durum.olu);
  $('bIzle').style.display = !G.ekran && durum.olu && !durum.acik && !bitisGosterildi ? 'block' : 'none';

  fener.position.copy(kamera.position); fener.intensity = G.ekran && !G.takip ? 0 : durum.merdiven >= 0 ? 3 : G.konusan && !G.konusan.azrail ? 4 : 10;   // dar nişte ve yakın planda fener gözü almasın
  alevZamani.value = t / 1000;
  uzaklariGizle(kamera.position.z, G.ekran && !G.takip ? 1e4 : 36);
  const ileriZ = 3 * Math.cos(kamera.rotation.y);
  const yakin = isiklar.map(a => [(a.x - kamera.position.x) ** 2 + (a.y - kamera.position.y) ** 2 + (a.z - kamera.position.z + ileriZ) ** 2, a]).sort((a, b) => a[0] - b[0]);
  havuz.forEach((l, i) => { const a = yakin[i][1]; l.position.set(a.x * 0.94, a.y + 0.2, a.z); l.intensity = 20 * (1 + 0.08 * Math.sin(t / 80 + a.faz * 2)); });
  renderer.render(sahne, kamera);
}

async function basla() {
  await Promise.all([karakterHazirla(), modelYukle(['fici', 'mangal', 'kafatasi', 'kafes', 'mesale']), azrailHazirla(), bossHazirla()]);
  kur(); hapisKur(); esyaKur(); bulmacaKur(); fonetikKur(); anahtarKur(); tuzakKur(); npcKur(); bossKur(); sorguKur(); kontrolKur();
  sabitle(bolumNo); alevleriKur();
  renderer.compile(sahne, kamera);   // gölgelendiriciler baştan derlensin, oyun içinde takılmasın
  renderer.setAnimationLoop(dongu);
  $('ust').textContent = '';
  $('bKapat').onclick = () => { $('zafer').style.display = 'none'; $('ust').style.display = ''; if (!G.ekran) arayuz(true); };
  $('bIzle').onclick = sonrakiniIzle;
  $('bEkran').onclick = ekranBaslat;
  $('bKod').onclick = () => { const k = $('oda').value.trim().toUpperCase(); if (k.length === 4) { ag.oda = k; oyuncuBaslat(); } };
  $('bTek').onclick = () => { G.tek = true; oyuncuBaslat(); };
  if (P.has('ekran')) ekranBaslat();
  else if (P.get('oda')) { ag.oda = P.get('oda').toUpperCase().slice(0, 4); ag.sunucu = kis(+P.get('s') || 0, 0, SUNUCULAR.length - 1); oyuncuBaslat(); }
  else if (P.has('test')) { G.tek = true; oyuncuBaslat(); }
  else $('menu').style.display = 'flex';
  // tarayıcı testleri için
  window.oyun = { durum, G, renderer, sahne, digerleri, kamera, bayrakVar, bayrakKoy, npcler, golem: golemBilgi, golemCan, eylem, tuzakYani };
}
basla().catch(e => { console.error(e); $('ust').textContent = 'Error: ' + e.message; });
