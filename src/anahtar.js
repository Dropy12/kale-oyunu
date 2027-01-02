// Zindanın tek anahtarı: Şalterler Salonu'ndaki özel sütunda durur, alınınca bütün takımın olur, hiç tükenmez
import * as THREE from 'three';
import { sahne } from './sahne.js';
import { G, durum, BIT, anahtarVar, bayrakKoy, kareler, etkilesimler } from './temel.js';
import { blok, engel, haleSprite, duvarM, tavanM } from './yapi.js';
import { duyur, hud } from './arayuz.js';
import { kaydet } from './ag.js';

export const SUTUN = { x: 0, z: -84 };

function tabela(satirlar) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 288; const g = c.getContext('2d');
  g.fillStyle = '#1a120cf0'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#ffce5a'; g.lineWidth = 12; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  satirlar.forEach(([yazi, boy, renk], i) => { g.fillStyle = renk; g.font = `bold ${boy}px Georgia, serif`; g.fillText(yazi, c.width / 2, 62 + i * 82, c.width - 50); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function anahtarKur() {
  const { x, z } = SUTUN, altin = new THREE.MeshStandardMaterial({ color: 0xffc83d, metalness: 0.85, roughness: 0.28, emissive: 0x6a4300 });
  blok(x, 0.12, z, 1.4, 0.24, 1.4, tavanM); blok(x, 0.74, z, 0.64, 1.0, 0.64, duvarM); blok(x, 1.31, z, 1.0, 0.14, 1.0, tavanM); engel(x, z, 1.1, 1.1);
  for (const y of [0.34, 1.17]) { const bant = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.72), altin); bant.position.set(x, y, z); bant.userData.sabit = true; sahne.add(bant); }

  const anahtar = new THREE.Group(); sahne.add(anahtar);
  const parca = (geo, px, py) => { const m = new THREE.Mesh(geo, altin); m.position.set(px, py, 0); anahtar.add(m); };
  parca(new THREE.TorusGeometry(0.14, 0.04, 10, 24), 0, 0.28);
  parca(new THREE.CylinderGeometry(0.035, 0.035, 0.52, 10), 0, -0.1);
  parca(new THREE.BoxGeometry(0.16, 0.06, 0.05), 0.09, -0.32); parca(new THREE.BoxGeometry(0.11, 0.06, 0.05), 0.065, -0.2);
  const parilti = haleSprite(1.1); parilti.position.set(x, 1.85, z - 0.05); sahne.add(parilti);

  const dolu = tabela([['THE DUNGEON KEY', 72, '#ffd76a'], ['Opens the prison cell.', 50, '#fff'], ['One key for the whole party. It never breaks.', 38, '#ffd9b0']]);
  const bos = tabela([['THE DUNGEON KEY', 72, '#ffd76a'], ['is with your party now.', 50, '#fff'], ['Use it on the prison cell door.', 38, '#ffd9b0']]);
  const yazi = new THREE.Sprite(new THREE.SpriteMaterial({ map: dolu })); yazi.position.set(x, 2.85, z); yazi.scale.set(2.3, 0.86, 1); sahne.add(yazi);

  etkilesimler.push(() => {
    if (durum.kat || anahtarVar() || Math.hypot(durum.x - x, durum.z - z) > 2) return null;
    return { ad: 'Take the key', yap: () => { bayrakKoy(BIT.ANAHTAR); alindi = true; duyur('🗝️ You took THE key! The whole party can use it, and it never breaks.', 4000); hud(); kaydet(); } };
  });

  let alindi = anahtarVar();
  kareler.push((dt, t) => {
    const var_ = anahtarVar();
    if (var_ && !alindi && G.oyunda && !G.ekran) duyur('🗝️ A teammate took the key! Your whole party can use it.', 3500);
    alindi = var_; anahtar.visible = parilti.visible = !var_;
    yazi.material.map = var_ ? bos : dolu;
    anahtar.position.set(x, 1.9 + Math.sin(t / 420) * 0.07, z); anahtar.rotation.y = t / 700;
  });
}
