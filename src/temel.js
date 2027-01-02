// Herkesin kullandığı sabitler, oyuncu durumu ve ortak dünya bayrakları
export const $ = id => document.getElementById(id);
export const kis = (v, a, b) => Math.max(a, Math.min(b, v));
export const rastgele = a => a[Math.floor(Math.random() * a.length)];
export const aciFark = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const O = window.OYUN;
export const sorular = O.sorular;
export const P = new URLSearchParams(location.search);

export const GEN = 9, YUK = 6, KAT = 6.5, R = 0.45;
export const BOLUM = [
  { ad: 'Great Hall', z0: 0, boy: 24 },
  { ad: 'Guard Room', z0: -24, boy: 24 },
  { ad: 'Narrow Passage', z0: -48, boy: 26 },
  { ad: 'Hall of Levers', z0: -74, boy: 24 },
  { ad: 'Scriptorium', z0: -98, boy: 18 },
  { ad: "Merchant's Den", z0: -116, boy: 18 },
  { ad: "Golem's Lair", z0: -134, boy: 28 }
];
export const SON = -162, BITIS_Z = SON - 5, ARENA = 6;
export const bolumNo = z => { const i = BOLUM.findIndex(b => z > b.z0 - b.boy); return i < 0 ? BOLUM.length - 1 : i; };

export const durum = {
  x: 0, z: 1.5, h: 0, zip: 0, vy: 0, kat: 0, yaw: 0, pitch: 0,
  cozulen: 0, yanlis: 0, bitti: 0, basla: Date.now(), acik: false, soru: -1, elenen: 0,
  can: 100, mahkum: false, mahkumAn: 0, iksir: 0, kilic: 0, totem: 0, para: 0, aranan: [],
  emote: -1, emoteNo: 0, saldiriNo: 0, kafesli: false, olu: false, azrail: false, hasarVerilen: 0, deneme: 0, merdiven: -1, npc: -1, evre: 0, golemCevap: 0, kontrolNoktasi: 0,
  parca: [['ev', 0], ['ev', 0], ['ev', 0]]   // fonetik bulmacasının parçaları: [nerede, sürüm]
};
export const kayitAlanlari = ['x', 'z', 'kat', 'cozulen', 'yanlis', 'bitti', 'basla', 'can', 'mahkum', 'mahkumAn', 'iksir', 'kilic', 'totem', 'para', 'aranan', 'olu', 'hasarVerilen', 'deneme', 'golemCevap', 'kontrolNoktasi', 'parca'];

export const G = { ben: null, ekran: false, tek: false, takip: null, oyunda: false, bayrak: 0, konusan: null, kilit: false };
export const digerleri = new Map();

// Ortak dünya bayrakları: yalnız açılır, hiç kapanmaz; böylece ağda çakışma olmaz
// 0..5: soru kapıları, 6: golem öldü, 7..9: şalterler, 10: sandık itildi, 11: anahtar alındı, 12: bulmaca çözüldü, 13: kol alındı
export const BIT = { BOSS: 6, SALTER: 7, SANDIK: 10, ANAHTAR: 11, BULMACA: 12, SAP: 13 };
export const bayrakVar = b => (G.bayrak >> b) & 1;
export const bayrakKoy = b => { G.bayrak |= 1 << b; };
export const bayrakEkle = f => { G.bayrak |= f & 0x3fff; };
export const salterSayisi = () => [0, 1, 2].filter(i => bayrakVar(BIT.SALTER + i)).length;
export const anahtarVar = () => !!bayrakVar(BIT.ANAHTAR);               // tek anahtar, bütün takımın
export const sapVar = () => !!bayrakVar(BIT.SAP) && !bayrakVar(BIT.SALTER + 2);

export const sinir = O.duraklar.map(v => Math.min(v, sorular.length));
export const siradakiDurak = () => sinir.findIndex(s => durum.cozulen < s);

export const olaylar = {};     // tek seferlik olaylar (ağdan ya da oyundan)
export const kareler = [];     // her karede çalışanlar: (dt, t)
export const etkilesimler = []; // () => ({ ad, yap }) | null, sırayla denenir
