// Ekrandaki yazılar, envanter sayıları, görsel roman diyalog kutusu ve efektler
import { $, durum, G, sorular, siradakiDurak, bayrakVar, salterSayisi, anahtarVar, sapVar, BIT, SON, olaylar } from './temel.js';
import { sustur, konusuluyor } from './ses.js';

let ileti = 0;
export function duyur(yazi, sure = 2600) { const t = $('duyuru'); t.textContent = yazi; t.style.display = 'block'; clearTimeout(ileti); ileti = setTimeout(() => t.style.display = 'none', sure); }

function hedefYazisi() {
  if (durum.olu) return 'You have fallen. Watch your friends finish the quest.';
  if (durum.mahkum) return anahtarVar() ? 'You are in the prison cell! Use the key on the door.' : `Locked up! The guard lets you out in ${Math.max(0, Math.ceil((25000 - (Date.now() - durum.mahkumAn)) / 1000))}s`;
  if (durum.bitti) return 'You are out!';
  if (durum.kat < 0) return 'Trapdoor! Climb the stairs and try the other door.';
  const i = siradakiDurak(), n = sorular.length, say = `${durum.cozulen}/${n}`;
  if (i < 0) return !bayrakVar(BIT.BOSS) ? 'Defeat the Golem!' : durum.z < SON - 1 ? 'Into the light!' : 'Escape through the golden light!';
  if (i === 3 && salterSayisi() < 3) {
    const ek = !bayrakVar(BIT.BULMACA) ? ' · one handle is locked away' : !bayrakVar(BIT.SAP) ? ' · take the handle from the glass case' : '';
    return `Pull the three hidden switches (${salterSayisi()}/3)${ek} · ${say}`;
  }
  return ['Find the "?" in the Great Hall', 'Jump across the spike pit to the "?"', 'Two doors, one safe way... find the "?"', 'The secret chamber is open! Find the "?"', 'Find the "?" in the Scriptorium', 'Visit the merchant, then find the "?"'][i] + ` · ${say}`;
}
export function hud() {
  if (G.ekran) return;
  $('ust').textContent = hedefYazisi();
  $('canIc').style.width = durum.can + '%';
  $('canYazi').textContent = '❤ ' + durum.can;
  $('paraYazi').textContent = '🪙 ' + durum.para;
  $('cantaSayi').textContent = +anahtarVar() + durum.iksir + +sapVar() + durum.kilic + durum.totem;
  $('yAnahtar').textContent = +anahtarVar(); $('yIksir').textContent = durum.iksir;
  $('eSap').style.display = sapVar() ? '' : 'none';
  $('eKilic').style.display = durum.kilic ? '' : 'none';
  $('eTotem').style.display = durum.totem ? '' : 'none';
}
export function arayuz(goster) {
  for (const id of ['joy', 'tuslar', 'ustSol', 'canta']) $(id).style.display = !goster ? 'none' : id === 'joy' ? 'block' : '';
  if (!goster) { $('envanter').style.display = 'none'; $('tVur').style.display = 'none'; }
}

export function portre(u) { const img = $('portre'); img.style.display = u ? 'block' : 'none'; if (u && img.getAttribute('src') !== u) img.src = u; }
export function dugme(yazi, islev, sinif = '') { const b = document.createElement('button'); b.textContent = yazi; b.className = sinif; b.onclick = () => islev(b); $('secenekler').append(b); return b; }
export function metin(yazi) { $('metin').textContent = yazi; }
export function secenekleriSil() { $('secenekler').replaceChildren(); }
export function diyalogAc(isim, tema = '') {
  durum.acik = true; olaylar.diyalogAcildi?.();
  $('isim').textContent = isim; const d = $('diyalog'); d.className = tema; d.style.display = 'block';
  $('ust').style.display = 'none'; arayuz(false); $('emoteMenu').style.display = 'none'; secenekleriSil();
}
export function kapat() {
  sustur(); durum.acik = false; durum.soru = -1; durum.npc = -1; G.konusan = null; $('diyalog').style.display = 'none'; $('ust').style.display = '';
  arayuz(true); olaylar.diyalogKapandi?.(); hud();
}
// Demoman konuşurken resmi hafifçe oynar
export function portreCanlandir() { $('portre').classList.toggle('konusuyor', konusuluyor()); }

export function kanFlas() { $('kan').style.opacity = 1; setTimeout(() => $('kan').style.opacity = 0, 250); navigator.vibrate?.(120); }
// ekranı karartıp ortadayken işi yapar (ışınlanma, düşme)
export function karart(is, sure = 450) {
  G.kilit = true; const k = $('karart'); k.style.opacity = 1;
  setTimeout(() => { is(); k.style.opacity = 0; G.kilit = false; hud(); }, sure);
}
export function golemCubugu(oran, guclu) {
  const c = $('golem'); c.style.display = oran === null ? 'none' : 'block'; c.classList.toggle('guclu', !!guclu);
  if (oran !== null) $('golemIc').style.width = Math.max(0, oran * 100) + '%';
}
