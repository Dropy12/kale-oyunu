// Demoman'in soruları (görsel roman); yanlışta hapishaneye, doğruda kapı ve para
import { O, G, sorular, sinir, durum, siradakiDurak, bayrakKoy, rastgele, kareler, olaylar } from './temel.js';
import { KAT } from './temel.js';
import { DURAK, soruIsaretleri } from './harita.js';
import { diyalogAc, kapat, portre, dugme, metin, secenekleriSil, hud, duyur, portreCanlandir } from './arayuz.js';
import { cal, oku, yukleSes } from './ses.js';
import { hapseAt } from './hapis.js';
import { kaydet } from './ag.js';

const elenenler = new Set();   // daha önce yanlış seçilen şıklar
let acikDurak = 0, bekliyor = false;   // bekliyor: şıklar ekranda, henüz seçilmedi

// doğru cevaptan sonra (kendisi ya da bir takım arkadaşı bildi)
function devam(i, yazi) {
  const bitti = durum.cozulen >= sinir[i];
  metin(yazi + (bitti ? '\nThe gate is opening for everyone!' : ''));
  if (bitti) { bayrakKoy(i); dugme('Continue', kapat); } else dugme('Next question', () => sor(i));
  if (durum.cozulen === sorular.length) duyur('All questions answered! Now reach the exit.', 3500);
}

function sor(i) {
  acikDurak = i; secenekleriSil(); portre(O.soruResmi);
  if (durum.cozulen >= sinir[i]) return devam(i, 'Yer pals already answered these. Braw!');
  const q = durum.cozulen, s = sorular[q]; durum.soru = q; bekliyor = true;
  metin(`Question ${q + 1}/${sorular.length}\n\n${s.soru}`);
  s.ses ? cal(s.ses) : oku(s.soru, true);
  durum.elenen = 0;
  s.cevaplar.forEach((c, n) => {
    const b = dugme(`${'ABCD'[n]}) ${c}`, () => {
      secenekleriSil(); durum.elenen = 0; bekliyor = false;
      if (n + 1 !== s.dogru) {
        elenenler.add(q + ':' + n); durum.yanlis++;
        portre(O.yanlisResim); metin("Wrong! Off to the cell with ye!"); cal(rastgele(O.yanlisSesler));
        dugme('Continue', () => { kapat(); hapseAt(); }, 'tekrar');
      } else {
        const para = [...elenenler].some(k => k.startsWith(q + ':')) ? 10 : 25;
        durum.cozulen = Math.max(durum.cozulen, q + 1); durum.para += para; portre(rastgele(O.dogruResimler)); cal(null);
        devam(i, `Correct! +${para} 🪙`);
      }
      hud(); kaydet();
    }, 'cevap');
    if (elenenler.has(q + ':' + n)) { b.disabled = true; durum.elenen |= 1 << n; }
  });
}

// takım arkadaşı yeni bir soru bildi: herkese sayılır
function ilerleme(yeni) {
  if (G.ekran || yeni <= durum.cozulen) return;
  const kazanc = 20 * (yeni - durum.cozulen); durum.cozulen = yeni; durum.para += kazanc;
  duyur(`🤝 A teammate answered question ${yeni}! +${kazanc} 🪙`, 2600);
  if (durum.acik && bekliyor && durum.soru >= 0 && durum.soru < yeni) {
    bekliyor = false; durum.soru = -1; durum.elenen = 0; cal(null); secenekleriSil(); portre(rastgele(O.dogruResimler));
    devam(acikDurak, 'A teammate got it right first!');
  }
  hud(); kaydet();
}

export function sorguKur() {
  [O.soruResmi, O.yanlisResim, ...O.dogruResimler].forEach(u => new Image().src = u);
  [...O.yanlisSesler, ...sorular.map(s => s.ses).filter(Boolean)].forEach(yukleSes);
  let yakindaydi = false;
  olaylar.diyalogKapandi = () => { bekliyor = false; soruIsaretleri.forEach(s => s.visible = true); };
  olaylar.ilerleme = ilerleme;
  kareler.push((dt, t) => {
    const i = siradakiDurak();
    soruIsaretleri.forEach((s, n) => s.position.y = DURAK[n].kat * KAT + 1.75 + Math.sin(t / 400 + n) * 0.1);
    portreCanlandir();
    if (G.ekran || !G.oyunda || i < 0) return;
    const d = DURAK[i], yakin = !durum.mahkum && !durum.olu && !G.kilit && durum.kat === d.kat && Math.hypot(durum.x - d.x, durum.z - d.z) < 2.2;
    if (yakin && !yakindaydi && !durum.acik) { diyalogAc('Demoman', 'demoman'); soruIsaretleri[i].visible = false; sor(i); }
    yakindaydi = yakin;
  });
}
