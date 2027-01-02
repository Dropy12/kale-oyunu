// Oyuncu ve NPC modelleri: giydirme, animasyon karışımı, kafa bakışı, göz teması, çene hareketi
import * as THREE from 'three';
import { clone as iskeletKopyala } from 'three/addons/utils/SkeletonUtils.js';
import { sahne } from './sahne.js';
import { kis, aciFark } from './temel.js';
import { gltf, modelYukle } from './yapi.js';

export const TIPLER = [
  { ad: 'Peasant man', bas: 'erkek_bas', govde: 'erkek_koylu', sac: 'erkek_sac1', sacRengi: 0x5a3a22, ton: 0xffffff },
  { ad: 'Peasant woman', bas: 'kadin_bas', govde: 'kadin_koylu', sac: 'kadin_sac1', sacRengi: 0xa8481c, ton: 0xffffff },
  { ad: 'Miller (man)', bas: 'erkek_bas', govde: 'erkek_koylu', sac: 'erkek_sac2', sacRengi: 0x2a1d14, ton: 0x8fb0e8 },
  { ad: 'Weaver (woman)', bas: 'kadin_bas', govde: 'kadin_koylu', sac: 'kadin_sac2', sacRengi: 0xd9a45a, ton: 0xe89090 }
];
// sıra önemli: aşağıdaki numaralar bu listeye göre
const ANIM = ['Idle_Loop', 'Walk_Loop', 'Idle_Talking_Loop', 'High_Wave', 'Victory_Cheer', 'Festival_Step', 'Yes', 'Sword_Attack', 'Death01',
  'Sitting_Idle_Loop', 'Sitting_Talking_Loop', 'Idle_FoldArms_Loop', 'Idle_Torch_Loop', 'Interact'];
export const HAREKET = { selam: 3, sevinc: 4, dans: 5, evet: 6, vurus: 7, olum: 8, el: 13 };
const POZ = { ayakta: [0, 2], oturan: [9, 10], kollar: [11, 2], mesale: [12, 2] };
const SUREKLI = [0, 1, 2, 9, 10, 11, 12];
let klipler = [];
const agizBilgi = {};

export async function karakterHazirla() {
  await modelYukle(['erkek_bas', 'erkek_koylu', 'erkek_sac1', 'erkek_sac2', 'kadin_bas', 'kadin_koylu', 'kadin_sac1', 'kadin_sac2', 'tuccar_govde', ...ANIM.map(a => 'anim_' + a)]);
  // yalnız kemik dönüşleri ve leğen kemiği konumu: kadın ve erkek iskeletine aynı animasyon uyar
  klipler = ANIM.map(n => { const k = gltf['anim_' + n].animations[0].clone();
    k.tracks = k.tracks.filter(tr => !/^(Head|root)\./.test(tr.name) && (tr.name.endsWith('.quaternion') || tr.name === 'pelvis.position')); return k; });
  for (const ad of ['erkek_bas', 'kadin_bas']) agizHazirla(ad);
}

// kafa modeline çene açma hedefi (morph) ekler ve dudak yerini bulur
function agizHazirla(ad) {
  const kok = gltf[ad].scene; kok.updateMatrixWorld(true);
  let ten = null, goz = null;
  kok.traverse(m => { if (!m.isSkinnedMesh) return; if (/eye/i.test(m.material.name) && !/brow/i.test(m.material.name)) goz = m; else if (/skin/i.test(m.material.name)) ten = m; });
  if (!ten || !goz) return;
  const nokta = (m, i) => { const v = new THREE.Vector3().fromBufferAttribute(m.geometry.attributes.position, i); m.applyBoneTransform(i, v); return v.applyMatrix4(m.matrixWorld); };
  const gozOrta = new THREE.Vector3(), gozSayi = goz.geometry.attributes.position.count;
  for (let i = 0; i < gozSayi; i++) gozOrta.add(nokta(goz, i));
  gozOrta.divideScalar(gozSayi);
  const agizY = gozOrta.y - 0.066, ceneY = gozOrta.y - 0.118, g = ten.geometry, n = g.attributes.position.count;
  const tum = Array.from({ length: n }, (_, i) => nokta(ten, i));
  let agizZ = -1e9; for (const p of tum) if (Math.abs(p.x) < 0.012 && Math.abs(p.y - agizY) < 0.009) agizZ = Math.max(agizZ, p.z);
  if (agizZ < -1e8) return;
  const yumusak = (a, b, v) => { const t = kis((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const fark = new Float32Array(n * 3), v = new THREE.Vector3(), t = new THREE.Vector3(), d = new THREE.Vector3(), J = new THREE.Matrix3(), dunya = new THREE.Matrix3().setFromMatrix4(ten.matrixWorld);
  for (let i = 0; i < n; i++) {
    const p = tum[i];
    if (p.y >= agizY || p.y < ceneY - 0.025 || p.z < agizZ - 0.075 || Math.abs(p.x) > 0.055) continue;
    const agirlik = (1 - yumusak(0.018, 0.055, Math.abs(p.x))) * yumusak(agizZ - 0.075, agizZ - 0.03, p.z) * yumusak(ceneY - 0.025, ceneY, p.y);
    v.fromBufferAttribute(g.attributes.position, i);
    const taban = ten.applyBoneTransform(i, v.clone()), m = [];
    for (let k = 0; k < 3; k++) { t.copy(v); t.setComponent(k, t.getComponent(k) + 1); ten.applyBoneTransform(i, t).sub(taban); m.push(t.x, t.y, t.z); }
    J.set(m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]).premultiply(dunya).invert();
    d.set(0, -0.013 * agirlik, -0.002 * agirlik).applyMatrix3(J);
    fark.set([d.x, d.y, d.z], i * 3);
  }
  const hedefler = g.morphAttributes.position || [];
  if (!hedefler.length) g.morphTargetsRelative = true;
  if (!g.morphTargetsRelative) return;
  g.morphAttributes.position = [...hedefler, new THREE.Float32BufferAttribute(fark, 3)];
  if (g.morphAttributes.normal) g.morphAttributes.normal = [...g.morphAttributes.normal, new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)];
  ten.morphTargetDictionary = undefined; ten.updateMorphTargets();
  agizBilgi[ad] = { sira: hedefler.length };
}

export function karakter(t, { agiz = false } = {}) {
  const grup = new THREE.Group(), mikser = [], agizlar = [];
  for (const [ad, boyali] of [[t.bas], [t.govde, true], [t.sac]]) {
    if (!ad) continue;
    const o = iskeletKopyala(gltf[ad].scene);
    o.traverse(m => { if (!m.isMesh) return; m.frustumCulled = false;
      if (/Hair|brow/i.test(m.material.name)) { m.material = m.material.clone(); m.material.color.set(t.sacRengi); }
      if (boyali && /Peasant|Ranger/.test(m.material.name)) { m.material = m.material.clone(); m.material.color.set(t.ton); } });
    if (agiz && agizBilgi[ad]) {   // konuşurken yalnız çene iner (ağzın içine ayrı bir boşluk çizilmez)
      let ten = null; o.traverse(m => { if (m.isSkinnedMesh && /skin/i.test(m.material.name) && !/eye/i.test(m.material.name)) ten = m; });
      agizlar.push({ ten, sira: agizBilgi[ad].sira });
    }
    const mx = new THREE.AnimationMixer(o), eylem = klipler.map(k => mx.clipAction(k));
    eylem.forEach((e, i) => { if (SUREKLI.includes(i)) { e.play(); e.setEffectiveWeight(i ? 0 : 1); } });
    // başın yüz yönü: dinlenme pozunda model +Z'ye bakar
    const kafa = o.getObjectByName('Head'); let ileri = null;
    if (kafa) { o.updateMatrixWorld(true); ileri = new THREE.Vector3(0, 0, 1).applyQuaternion(kafa.getWorldQuaternion(new THREE.Quaternion()).invert()); }
    mikser.push({ mx, eylem, boyun: o.getObjectByName('neck_01'), kafa, ileri, taban: new THREE.Quaternion(), ilk: true }); grup.add(o);
  }
  grup.userData = { mikser, agizlar, yuru: 0, konus: 0, kalan: 0, tek: -1, olu: false, poz: 'ayakta', hedef: null, bak: 0, sonHedef: new THREE.Vector3() };
  sahne.add(grup); return grup;
}

export function agizAc(g, miktar) {
  for (const a of g.userData.agizlar) if (a.ten?.morphTargetInfluences) a.ten.morphTargetInfluences[a.sira] = miktar;
}

// bir kereye mahsus hareket (emote, kılıç vuruşu, el hareketi)
export function hareketOynat(g, i, sure) {
  const u = g.userData; u.tek = i; u.kalan = sure ?? klipler[i].duration;
  for (const { eylem } of u.mikser) { const e = eylem[i]; e.reset(); if (i === HAREKET.vurus) { e.setLoop(THREE.LoopOnce, 1); e.clampWhenFinished = true; e.setEffectiveTimeScale(1.5); } e.play(); }
  if (i === HAREKET.vurus) u.kalan = klipler[i].duration / 1.5;
}
export function olumAyarla(g, olu) {
  const u = g.userData; if (u.olu === olu) return; u.olu = olu;
  for (const { eylem } of u.mikser) { const e = eylem[HAREKET.olum]; if (olu) { e.reset(); e.setLoop(THREE.LoopOnce, 1); e.clampWhenFinished = true; e.play(); } else e.stop(); }
}

const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qe = new THREE.Quaternion(), eksen = new THREE.Vector3();
const kafaYer = new THREE.Vector3(), yuz = new THREE.Vector3(), yon = new THREE.Vector3(), DUZ = new THREE.Quaternion(), EN_COK = 1.15;

// başı, animasyon ne yaparsa yapsın, verilen noktaya (konuştuğu oyuncunun gözüne) çevirir
function gozeBak(m, hedef, guc) {
  m.boyun.updateWorldMatrix(true, true);
  m.kafa.getWorldPosition(kafaYer); yuz.copy(m.ileri).applyQuaternion(m.kafa.getWorldQuaternion(q2)).normalize();
  yon.copy(hedef).sub(kafaYer); yon.y -= 0.07; yon.normalize();   // gözler kafa kemiğinin biraz üstünde
  q1.setFromUnitVectors(yuz, yon);
  const aci = yuz.angleTo(yon), pay = guc * Math.min(1, EN_COK / (aci || 1));
  q1.slerp(DUZ, 1 - pay);
  m.boyun.parent.getWorldQuaternion(q2);
  m.boyun.quaternion.premultiply(qe.copy(q2).invert().multiply(q1).multiply(q2));
}
// gövde yavaş döner, kafa bakılan yönü hemen izler
export function bakisAyarla(g, yaw, pitch, yuruyor, dt) {
  const u = g.userData; u.govde ??= yaw; const d = aciFark(yaw, u.govde);
  if (yuruyor) u.govde += d * Math.min(1, dt * 8); else if (Math.abs(d) > 0.9) u.govde += d - Math.sign(d) * 0.9;
  u.basYaw = kis(aciFark(yaw, u.govde), -1, 1); u.basPitch = kis(pitch, -0.7, 0.7); g.rotation.y = u.govde + Math.PI;
}
export function canlandir(g, dt, hiz) {
  const u = g.userData; u.yuru += ((hiz > 0.4 && u.poz !== 'oturan' ? 1 : 0) - u.yuru) * Math.min(1, dt * 8);
  u.konus += ((u.konusuyor ? 1 : 0) - u.konus) * Math.min(1, dt * 6);
  u.kalan = Math.max(0, u.kalan - dt);
  if (u.hedef) u.sonHedef.copy(u.hedef);
  u.bak += ((u.hedef && !u.olu ? 1 : 0) - u.bak) * Math.min(1, dt * 7);
  const em = u.kalan > 0 && (hiz <= 0.4 || u.tek === HAREKET.vurus) ? Math.min(1, u.kalan * 5) : 0;
  const temel = u.olu ? 0 : 1 - em, [dur, soz] = POZ[u.poz];
  const w = new Array(klipler.length).fill(0);
  w[dur] += (1 - u.yuru) * (1 - u.konus) * temel; w[1] += u.yuru * temel; w[soz] += (1 - u.yuru) * u.konus * temel;
  if (em && !u.olu) w[u.tek] = em;
  if (u.olu) w[HAREKET.olum] = 1;
  for (const m of u.mikser) {
    m.eylem.forEach((e, n) => e.setEffectiveWeight(w[n]));
    if (m.boyun && !m.ilk) m.boyun.quaternion.copy(m.taban);
    m.mx.update(dt);
    if (!m.boyun) continue;
    m.taban.copy(m.boyun.quaternion); m.ilk = false;
    if (u.olu) continue;
    // konuşurken başını hafifçe sallar; bir hedefe bakıyorsa genel baş yönü yerine o kullanılır
    const salla = u.konus * Math.sin(performance.now() / 260) * 0.06, serbest = 1 - u.bak;
    q1.setFromAxisAngle(eksen.set(0, 1, 0), (u.basYaw || 0) * serbest);
    g.getWorldQuaternion(q2); q1.multiply(qe.setFromAxisAngle(eksen.set(1, 0, 0).applyQuaternion(q2), -(u.basPitch || 0) * serbest + salla));
    m.boyun.parent.getWorldQuaternion(q2);
    m.boyun.quaternion.premultiply(qe.copy(q2).invert().multiply(q1).multiply(q2));
    if (u.bak > 0.01 && m.kafa) gozeBak(m, u.sonHedef, u.bak);
  }
}

export function etiket(yazi, g, y = 2.15) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const k = c.getContext('2d');
  k.fillStyle = '#000b'; k.fillRect(0, 0, 256, 64); k.fillStyle = '#fff'; k.font = 'bold 32px sans-serif'; k.textAlign = 'center'; k.fillText(yazi, 128, 43, 244);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(0.9, 0.225, 1); s.position.y = y; g.add(s); return s;
}
