// Joystick, tuşlar, düğmeler ve hareket
import { renderer } from './sahne.js';
import { $, G, durum, kis, kareler, etkilesimler, olaylar } from './temel.js';
import { carpar } from './yapi.js';
import { zeminY } from './harita.js';
import { duyur } from './arayuz.js';
import { hareketOynat } from './karakter.js';
import { iksirIc } from './esya.js';
import { merdivende, merdivendenIn } from './bulmaca.js';
import { dusuyor } from './tuzak.js';
import { saldir } from './boss.js';
import { kaydet } from './ag.js';

const joy = { x: 0, y: 0, id: null, sx: 0, sy: 0 }, bak = { id: null, x: 0, y: 0 }, tus = {};
export const dokunmatik = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
export function joyBitir() { joy.x = joy.y = 0; joy.id = null; const j = $('joy'); j.style.left = j.style.top = j.style.bottom = ''; $('top').style.transform = ''; }

const hedef = () => { for (const f of etkilesimler) { const h = f(); if (h) return h; } return null; };
const serbest = () => G.oyunda && !G.ekran && !durum.acik && !G.kilit && !durum.azrail && !durum.olu;
export const eylem = {
  etkilesim() { if (serbest()) hedef()?.yap(); },
  zipla() { if (!serbest()) return; if (merdivende()) return merdivendenIn(); if (durum.zip <= 0.001) { durum.vy = 4.6; durum.zip = 0.002; } },
  iksir() { if (serbest()) iksirIc(); },
  vur() { saldir(); },
  emoteMenu() { const m = $('emoteMenu'); m.style.display = m.style.display === 'flex' || !serbest() ? 'none' : 'flex'; }
};
const EMOTELER = [['👋 Wave', 3], ['🎉 Cheer', 4], ['💃 Dance', 5], ['👍 Yes', 6]];
function emote(i) { $('emoteMenu').style.display = 'none'; durum.emote = i; durum.emoteNo++; duyur(EMOTELER.find(e => e[1] === i)[0], 1200); if (G.ben?.g) hareketOynat(G.ben.g, i); }

export function tamEkran() {
  const e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen;
  if (f && !(document.fullscreenElement || document.webkitFullscreenElement)) f.call(e, { navigationUI: 'hide' })?.catch?.(() => {});
}

export function kontrolKur() {
  const tuval = renderer.domElement;
  olaylar.diyalogAcildi = olaylar.joyBirak = joyBitir;
  EMOTELER.forEach(([ad, i]) => { const b = document.createElement('button'); b.textContent = ad; b.onclick = () => emote(i); $('emoteMenu').append(b); });
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return; tus[e.code] = 1; if (e.repeat) return;
    if (e.code === 'KeyE') eylem.etkilesim(); else if (e.code === 'Space') { e.preventDefault(); eylem.zipla(); }
    else if (e.code === 'KeyQ') eylem.iksir(); else if (e.code === 'KeyF') eylem.emoteMenu(); else if (e.code === 'KeyR') eylem.vur();
    else if (/^Digit[1-4]$/.test(e.code) && serbest()) emote(EMOTELER[+e.code[5] - 1][1]);
  });
  addEventListener('keyup', e => tus[e.code] = 0);
  tuval.addEventListener('pointerdown', e => {
    if (!G.oyunda || G.ekran || durum.acik) return;
    $('envanter').style.display = 'none'; $('emoteMenu').style.display = 'none';
    tuval.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse') eylem.vur();
    if (joy.id === null && e.clientX < innerWidth / 2) {
      joy.id = e.pointerId; joy.sx = e.clientX; joy.sy = e.clientY;
      const j = $('joy'); j.style.left = e.clientX - j.offsetWidth / 2 + 'px'; j.style.top = e.clientY - j.offsetHeight / 2 + 'px'; j.style.bottom = 'auto';
    } else { bak.id = e.pointerId; bak.x = e.clientX; bak.y = e.clientY; }
  });
  tuval.addEventListener('pointermove', e => {
    if (e.pointerId === joy.id) {
      let dx = e.clientX - joy.sx, dy = e.clientY - joy.sy; const u = Math.hypot(dx, dy), k = u > 50 ? 50 / u : 1;
      dx *= k; dy *= k; joy.x = dx / 50; joy.y = dy / 50; $('top').style.transform = `translate(${dx}px,${dy}px)`;
    } else if (e.pointerId === bak.id && !durum.acik) {
      durum.yaw -= (e.clientX - bak.x) * 0.006; durum.pitch = kis(durum.pitch - (e.clientY - bak.y) * 0.005, -1.2, 1.2); bak.x = e.clientX; bak.y = e.clientY;
    }
  });
  const birak = e => { if (e.pointerId === joy.id) joyBitir(); if (e.pointerId === bak.id) bak.id = null; };
  tuval.addEventListener('pointerup', birak); tuval.addEventListener('pointercancel', birak);
  addEventListener('blur', () => { joyBitir(); for (const k in tus) tus[k] = 0; });
  for (const [id, f] of [['tZipla', eylem.zipla], ['tEtkile', eylem.etkilesim], ['tEsya', eylem.iksir], ['tEmote', eylem.emoteMenu], ['tVur', eylem.vur]])
    $(id).addEventListener('pointerdown', e => { e.preventDefault(); f(); });
  $('canta').onclick = () => $('envanter').style.display = $('envanter').style.display === 'block' ? 'none' : 'block';
  $('kullanIksir').onclick = () => eylem.iksir();
  $('kullanAnahtar').onclick = () => { const h = hedef(); h?.ad === 'Unlock the cell' ? h.yap() : duyur('Use the key at the prison cell door.'); };
  $('bTam').onclick = tamEkran;

  let sonIpucu = null, sonKayit = 0;
  kareler.push((dt, t) => {
    if (!G.oyunda || G.ekran) return;
    const h = serbest() ? hedef() : null, yazi = h ? h.ad : '';
    if (yazi !== sonIpucu) { sonIpucu = yazi; const i = $('ipucu'); i.textContent = yazi; i.style.display = yazi ? 'block' : 'none'; $('tEtkile').classList.toggle('hazir', !!yazi); }
    // zıplama ve zemin yüksekliği (merdivende yükseklik bulmacadan gelir)
    if (!merdivende() && !dusuyor()) {
      durum.vy -= 13 * dt; durum.zip = Math.max(0, durum.zip + durum.vy * dt); if (!durum.zip) durum.vy = 0;
      durum.h = zeminY(durum.x, durum.z, durum.kat) + durum.zip;
    }
    if (t - sonKayit > 1500) { sonKayit = t; kaydet(); }
    if (!serbest() || merdivende()) return;
    let ix = joy.x + (tus.KeyD || tus.ArrowRight ? 1 : 0) - (tus.KeyA || tus.ArrowLeft ? 1 : 0);
    let iz = joy.y + (tus.KeyS || tus.ArrowDown ? 1 : 0) - (tus.KeyW || tus.ArrowUp ? 1 : 0);
    const u = Math.hypot(ix, iz); if (u < 0.05) return; if (u > 1) { ix /= u; iz /= u; }
    const hiz = 4.8 * dt, s = Math.sin(durum.yaw), c = Math.cos(durum.yaw);
    const nx = durum.x + (ix * c + iz * s) * hiz, nz = durum.z + (iz * c - ix * s) * hiz;
    if (!carpar(nx, durum.z, durum.x, durum.z, durum.kat)) durum.x = nx;
    if (!carpar(durum.x, nz, durum.x, durum.z, durum.kat)) durum.z = nz;
  });
}
