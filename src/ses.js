// Ses çalma ve telefonun konuşma sesi; ağız hareketi için o anki ses şiddeti
const Ctx = window.AudioContext || window.webkitAudioContext;
export const ses = new Ctx();
const sesler = {}, cozumleyici = ses.createAnalyser(); cozumleyici.fftSize = 512; cozumleyici.connect(ses.destination);
const ornek = new Uint8Array(cozumleyici.fftSize);
let calan = null, sira = 0, okuyor = false;

export function yukleSes(u) { return sesler[u] ||= fetch(u).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => ses.decodeAudioData(b)).catch(() => null); }
export function sustur() { sira++; okuyor = false; if (calan) { calan.stop(); calan = null; } window.speechSynthesis?.cancel(); }
export async function cal(u) {
  sustur(); if (!u) return; const no = sira, b = await yukleSes(u);
  if (!b || no !== sira) return;
  calan = ses.createBufferSource(); calan.buffer = b; calan.connect(cozumleyici); calan.onended = () => { if (no === sira) calan = null; }; calan.start();
}
export function oku(yazi, erkek = false, ton) {
  sustur(); const s = window.speechSynthesis; if (!s) return;
  const v = s.getVoices(), u = new SpeechSynthesisUtterance(yazi), gb = v.filter(x => /en[-_]GB/i.test(x.lang));
  const kadinAd = /female|serena|kate|martha|libby|sonia|fiona/i, erkekAd = /(^|\W)male|daniel|ryan|george|arthur|oliver|thomas/i;
  u.voice = v.find(x => /scot/i.test(x.name + x.lang)) || gb.find(x => (erkek ? erkekAd : kadinAd).test(x.name)) || gb[0] || null;
  u.lang = 'en-GB'; u.rate = ton ? 0.8 : 0.95; u.pitch = ton ?? (erkek ? 0.8 : 1.1);
  const no = sira; u.onstart = () => okuyor = true; u.onend = u.onerror = () => { if (no === sira) okuyor = false; };
  okuyor = true; setTimeout(() => { if (no === sira) okuyor = false; }, 1200 + yazi.length * 75);
  s.speak(u);
}
export const konusuluyor = () => !!calan || okuyor;
// 0..1 arası ağız açıklığı
export function agizAcikligi() {
  if (calan) {
    cozumleyici.getByteTimeDomainData(ornek); let t = 0;
    for (const v of ornek) t += ((v - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(t / ornek.length) * 6);
  }
  if (!okuyor) return 0;
  const a = performance.now() / 1000;
  return Math.abs(Math.sin(a * 11)) * (0.55 + 0.45 * Math.sin(a * 4.3) ** 2);
}
for (const t of ['pointerdown', 'touchend', 'keydown']) addEventListener(t, () => { if (ses.state !== 'running') ses.resume(); }, true);
