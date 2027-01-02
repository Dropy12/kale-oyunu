// Sunum ekranı: oda kodu ve QR, oyuncu listesi, kuşbakışı ve takip kamerası, moderatörün soru görünümü
import QRCode from 'qrcode';
import * as THREE from 'three';
import { kamera, sis, SIS, ortam, ORTAM } from './sahne.js';
import { $, G, P, O, digerleri, sorular, rastgele, SON, KAT } from './temel.js';
import { tavan } from './yapi.js';
import { ag, SUNUCULAR, baglan } from './ag.js';
import { arayuz, portre, dugme, metin, secenekleriSil } from './arayuz.js';
import { arenada } from './boss.js';

export async function ekranBaslat() {
  G.ekran = true; $('menu').style.display = 'none'; $('panel').style.display = 'block'; arayuz(false);
  document.body.classList.add('ekran'); $('ust').textContent = 'Connecting...';
  const harf = 'ABCDEFGHJKLMNPRSTUVYZ';
  ag.oda = sessionStorage.getItem('kale_oda') || Array.from({ length: 4 }, () => rastgele(harf)).join('');
  sessionStorage.setItem('kale_oda', ag.oda);
  for (ag.sunucu = 0; ag.sunucu < SUNUCULAR.length; ag.sunucu++) {
    try { await baglan(ac => $('durumYazi').textContent = ac ? 'Scan the QR code to join' : 'Connection lost, retrying...'); break; } catch {}
  }
  if (!ag.istemci) { $('ust').textContent = 'Could not reach the game server. Check the internet and reload.'; return; }
  const adres = new URL(location.href); adres.search = ''; adres.searchParams.set('oda', ag.oda);
  if (ag.sunucu) adres.searchParams.set('s', ag.sunucu);
  if (P.get('broker')) adres.searchParams.set('broker', P.get('broker'));
  QRCode.toCanvas($('qr'), adres.href, { width: 200, margin: 1 }); $('kod').textContent = ag.oda; $('ust').textContent = '';
  $('qr').dataset.adres = adres.href; G.oyunda = true;
}

// bir oyuncunun gözünden bakış (ekranda ve ölen oyuncunun izlemesinde)
export function takipKamerasi(d) {
  const r = d.r;
  kamera.position.set(r.x, d.kat * KAT + 1.65 + r.h, r.z); kamera.rotation.set(r.p, r.y, 0);
  if (kamera.fov !== 72) { kamera.fov = 72; kamera.updateProjectionMatrix(); }
  tavan.visible = true; sis.density = SIS; ortam.intensity = ORTAM;
}

// kuşbakışı: oyuncuların bulunduğu bölümü çerçeveler
let uzun = 14 - SON, orta = (SON - 6) / 2;
function kusbakisi(dt) {
  const zler = [...digerleri.values()].filter(d => d.r).map(d => d.r.z);
  const z1 = zler.length ? Math.min(6, Math.max(...zler) + 16) : 6, z2 = zler.length ? Math.max(SON - 10, Math.min(...zler) - 16) : SON - 10;
  const k = Math.min(1, dt * 1.5);
  uzun += (Math.max(44, z1 - z2) - uzun) * k; orta += ((z1 + z2) / 2 - orta) * k;
  const yariY = Math.tan(20 * Math.PI / 180), pay = Math.min(0.45, 250 / innerWidth);
  const u = Math.max(uzun / (2 * yariY * kamera.aspect * (1 - pay)), 34 / (2 * yariY));
  if (kamera.fov !== 40) { kamera.fov = 40; kamera.updateProjectionMatrix(); }
  kamera.position.set(u * 0.45 + 2, u * 0.95, orta + uzun * pay / 2); kamera.lookAt(2, 0, orta + uzun * pay / 2);
  tavan.visible = false; sis.density = 0; ortam.intensity = 4.5;
}

// kuşbakışında küçücük kalan oyuncular için haritanın üstünde renkli ad etiketleri
const RENKLER = ['#e4572e', '#2e86de', '#27ae60', '#d99a00'], renkler = new Map(), etiketler = new Map(), nokta = new THREE.Vector3();
const renk = id => { if (!renkler.has(id)) renkler.set(id, RENKLER[renkler.size % RENKLER.length]); return renkler.get(id); };
function isaretle(goster) {
  for (const [id, e] of etiketler) if (!goster || !digerleri.get(id)?.r) { e.remove(); etiketler.delete(id); }
  if (!goster) return;
  kamera.updateMatrixWorld();
  for (const [id, d] of digerleri) {
    if (!d.r) continue;
    let e = etiketler.get(id);
    if (!e) { e = document.createElement('div'); e.className = 'isaret'; e.style.background = renk(id); $('isaretler').append(e); etiketler.set(id, e); }
    nokta.set(d.r.x, d.kat * KAT + 3, d.r.z).project(kamera);
    e.textContent = d.ad; e.style.transform = `translate(${(nokta.x + 1) / 2 * innerWidth}px, ${(1 - nokta.y) / 2 * innerHeight}px) translate(-50%, -100%)`;
  }
}

let panelImza = '', izleImza = '';
const durumu = d => d.olu ? ' · 💀 fallen' : d.bitti ? ` · 🏁 ${d.bitti}s` : d.soru >= 200 ? " · 🗿 the Golem's riddle" : d.soru >= 100 || d.azrail ? ' · ☠️ facing the Reaper'
  : d.soru >= 0 ? ` · answering Q${d.soru + 1}` : d.mahkum ? ' · 🔒 prison' : d.kafesli ? ' · ⛓️ trapped' : d.kat < 0 ? ' · 🕳️ in the pit'
  : d.r && arenada(d.kat, d.r.z) ? ' · ⚔️ fighting' : '';
function panel() {
  const sira = [...digerleri].sort((a, b) => (a[1].bitti || 1e9) - (b[1].bitti || 1e9) || b[1].cozulen - a[1].cozulen);
  const satirlar = sira.map(([id, d]) => [id, `${d.ad}: ${d.cozulen}/${sorular.length} · ✗${d.yanlis} · ❤${d.can}${durumu(d)}`]);
  const imza = G.takip + JSON.stringify(satirlar);
  if (imza === panelImza) return; panelImza = imza;
  const yap = (yazi, id) => { const b = document.createElement('button'); b.textContent = (G.takip === id ? '▶ ' : '') + yazi; if (id) b.style.borderLeft = `8px solid ${renk(id)}`; b.onpointerdown = () => G.takip = id; return b; };
  $('liste').replaceChildren(yap("Bird's-eye view", null), ...satirlar.map(([id, yazi]) => yap(yazi, id)));
}

// izlenen oyuncunun gördüğü soru moderatörde de görünür (salt okunur)
function izleSoru(t) {
  const d = G.takip && digerleri.get(G.takip), yanlis = d && t - d.yanlisAn < 4000;
  const imza = d && (d.soru >= 0 || yanlis) ? `${G.takip}|${d.soru}|${d.elenen}|${yanlis}` : '';
  if (imza === izleImza) return; izleImza = imza;
  const kutu = $('diyalog'); kutu.style.display = imza ? 'block' : 'none'; if (!imza) return;
  const golem = d.soru >= 200, azrail = !golem && d.soru >= 100;
  const s = golem ? O.golemSorulari[d.soru - 200] : azrail ? O.azrailSorulari[d.soru - 100] : sorular[d.soru];
  kutu.className = golem ? 'golem' : azrail ? 'azrail' : 'demoman'; secenekleriSil();
  $('isim').textContent = `${golem ? 'Stone Golem' : azrail ? 'The Grim Reaper' : 'Demoman'} → ${d.ad}`;
  portre(golem || azrail ? null : yanlis ? O.yanlisResim : O.soruResmi);
  if (yanlis || !s) return metin(`${d.ad} gave a wrong answer and goes to prison!`);
  metin(s.soru);
  s.cevaplar.forEach((c, n) => dugme(`${d.elenen & (1 << n) ? '✗ ' : ''}${'ABCD'[n]}) ${c}`, () => {}).disabled = !!(d.elenen & (1 << n)));
}

export function ekranKare(dt, t) {
  panel(); izleSoru(t);
  const d = G.takip && digerleri.get(G.takip);
  if (d?.r) takipKamerasi(d); else kusbakisi(dt);
  isaretle(!d?.r);
}
