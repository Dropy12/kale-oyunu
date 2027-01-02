// Ağ: ücretsiz MQTT sunucuları üzerinden oyuncuların durumu, diğer oyuncuların modelleri ve oturum kaydı
import mqtt from 'mqtt';
import { sahne, goruste } from './sahne.js';
import { P, G, durum, digerleri, kayitAlanlari, bayrakEkle, sorular, kis, aciFark, KAT, SON, GEN, olaylar } from './temel.js';
import { TIPLER, karakter, etiket, hareketOynat, olumAyarla, HAREKET } from './karakter.js';
import { itekle } from './yapi.js';

export const SUNUCULAR = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
if (location.hostname === 'localhost' && P.get('broker')) SUNUCULAR.splice(0, 2, P.get('broker'));
export const ag = { istemci: null, oda: '', sunucu: 0 };
export const kimlik = Math.random().toString(36).slice(2, 10);
const kanal = () => `kaleoyunu/v5/${ag.oda}/o/`;

export function baglan(degisti) {
  return new Promise((tamam, hata) => {
    const c = mqtt.connect(SUNUCULAR[ag.sunucu], { clientId: 'kale_' + kimlik, connectTimeout: 7000, reconnectPeriod: 2500, will: { topic: kanal() + kimlik, payload: '', qos: 0, retain: false } });
    const sure = setTimeout(() => { c.end(true); hata(new Error('timeout')); }, 8000);
    c.on('connect', () => { clearTimeout(sure); c.subscribe(kanal() + '+', () => { ag.istemci = c; degisti?.(true); tamam(); }); });
    c.on('offline', () => degisti?.(false));
    c.on('message', (konu, veri) => mesaj(konu.slice(kanal().length), veri.toString()));
  });
}

export const sayi = (v, a, b) => Number.isFinite(v) ? kis(v, a, b) : 0;
function mesaj(id, yazi) {
  if (id === kimlik) return;
  let v = null; try { v = JSON.parse(yazi); } catch {}
  let d = digerleri.get(id);
  if (!v) { if (d) sil(id); return; }
  if (v.olay) { if (Object.hasOwn(olaylar, 'ag_' + v.olay)) olaylar['ag_' + v.olay](v, id); return; }
  if (!d) {
    if (digerleri.size >= 8) return;
    const k = sayi(v.k | 0, 0, 3), ad = String(v.ad || 'Player').slice(0, 14);
    const g = karakter(TIPLER[k]); etiket(ad, g);
    d = { id, ad, k, g, iz: [], emoteNo: v.en | 0, saldiriNo: v.sn | 0, yanlis: v.yan | 0, yanlisAn: -1e9 }; digerleri.set(id, d);
    olaylar.oyuncuGeldi?.(d);
  }
  const simdi = performance.now(), yanlis = sayi(v.yan | 0, 0, 999);
  if (yanlis > d.yanlis) d.yanlisAn = simdi;
  if ((v.en | 0) !== d.emoteNo) { d.emoteNo = v.en | 0; hareketOynat(d.g, sayi(v.e | 0, 3, 6), (v.e | 0) === HAREKET.dans ? 4 : undefined); }
  if ((v.sn | 0) !== d.saldiriNo) { d.saldiriNo = v.sn | 0; hareketOynat(d.g, HAREKET.vurus); }
  Object.assign(d, {
    cozulen: sayi(v.c | 0, 0, sorular.length), yanlis, bitti: sayi(v.b | 0, 0, 99999), can: sayi(v.hp | 0, 0, 100),
    soru: sayi(v.q | 0, -1, 299), npc: sayi(v.np ?? -1, -1, 9), evre: sayi(v.ge | 0, 0, 3), golemCevap: sayi(v.gc | 0, 0, 2), elenen: v.w | 0, mahkum: !!v.m, kafesli: !!v.kf, olu: !!v.ol, azrail: !!v.az,
    hasar: sayi(v.dm | 0, 0, 1e5), deneme: sayi(v.dn | 0, 0, 999), kilic: !!v.kl, para: sayi(v.pa | 0, 0, 99999), kat: v.u ? -1 : 0, son: simdi
  });
  d.iz.push({ t: simdi, x: sayi(v.x, -GEN, 17), z: sayi(v.z, SON - 10, 4), h: sayi(v.h, -KAT, 4), y: sayi(v.y, -1e4, 1e4), p: sayi(v.p, -1, 1) });
  if (d.iz.length > 12) d.iz.shift();
  bayrakEkle(v.f | 0);
  olaylar.parcaGeldi?.(v.pz);
  olaylar.ilerleme?.(d.cozulen);   // bir kişinin bildiği soru herkese sayılır
}
function sil(id) { const d = digerleri.get(id); if (!d) return; sahne.remove(d.g); digerleri.delete(id); if (G.takip === id) G.takip = null; }

// paketler arasını yumuşatmak için 120 ms geriden ara değer alınır
function araDeger(d, t) {
  const z = t - 120, iz = d.iz; let i = iz.length - 1;
  while (i > 0 && iz[i - 1].t > z) i--;
  const b = iz[i], a = iz[i - 1] || b, k = b.t === a.t ? 1 : kis((z - a.t) / (b.t - a.t), 0, 1), l = (x, y) => x + (y - x) * k;
  return { x: l(a.x, b.x), z: l(a.z, b.z), h: l(a.h, b.h), y: a.y + aciFark(b.y, a.y) * k, p: l(a.p, b.p) };
}
// her karede: diğer oyuncuların konumu ve pozu
export function uzakOyunculariGuncelle(dt, t, bakisAyarla, canlandir, kamera) {
  for (const [id, d] of digerleri) {
    if (t - d.son > 15000) { sil(id); continue; }
    const g = d.g, r = d.r = araDeger(d, t), p = { x: r.x, z: r.z }; itekle(p, d.kat);
    const y = d.kat * KAT + r.h, hiz = Math.hypot(p.x - g.position.x, p.z - g.position.z) / (dt || 1);
    g.position.set(p.x, y, p.z);
    bakisAyarla(g, r.y, r.p, hiz > 0.4 && hiz < 40, dt);
    olumAyarla(g, d.olu || d.azrail);
    const kusbakisi = G.ekran && !G.takip;
    g.visible = G.takip !== id && (kusbakisi || (Math.abs(p.z - kamera.position.z) < 36 && goruste(p.x, y + 1.1, p.z, 1.7)));
    g.scale.setScalar(kusbakisi ? 2.6 : 1);
    // görünmeyenlerin animasyonu atlanır
    if (g.visible) canlandir(g, dt, hiz);
  }
}

export const yayinEt = veri => ag.istemci?.publish(kanal() + kimlik, veri);
export function gonderOlay(o) { yayinEt(JSON.stringify(o)); }
let sonGonder = 0, sonVeri = '';
export function yayinla(t) {
  if (!ag.istemci || !G.ben || !G.oyunda) return;
  const veri = JSON.stringify({ ad: G.ben.ad, k: G.ben.k, x: +durum.x.toFixed(2), z: +durum.z.toFixed(2), h: +durum.h.toFixed(2), u: durum.kat ? 1 : 0,
    y: +durum.yaw.toFixed(2), p: +durum.pitch.toFixed(2), c: durum.cozulen, yan: durum.yanlis, b: durum.bitti, f: G.bayrak, hp: durum.can, q: durum.soru, w: durum.elenen,
    m: +durum.mahkum, kf: +durum.kafesli, ol: +durum.olu, az: +durum.azrail, dm: durum.hasarVerilen, dn: durum.deneme, kl: durum.kilic, pa: durum.para,
    e: durum.emote, en: durum.emoteNo, sn: durum.saldiriNo, np: durum.npc, ge: durum.evre, gc: durum.golemCevap, pz: durum.parca });
  if (t - sonGonder < 80 || (veri === sonVeri && t - sonGonder < 1000)) return;
  sonGonder = t; sonVeri = veri; yayinEt(veri);
}

export function kaydet() {
  if (G.tek || !ag.oda) return;
  try { sessionStorage.setItem('kale5_' + ag.oda, JSON.stringify({ ...Object.fromEntries(kayitAlanlari.map(k => [k, durum[k]])), bayrak: G.bayrak })); } catch {}
}
export function yukleKayit() {
  try { const k = JSON.parse(sessionStorage.getItem('kale5_' + ag.oda)); if (!k) return false;
    kayitAlanlari.forEach(a => { if (k[a] !== undefined) durum[a] = k[a]; }); bayrakEkle(k.bayrak | 0); return true; } catch { return false; }
}
