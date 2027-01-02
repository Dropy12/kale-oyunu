// Yapı taşları: malzemeler, bloklar, alevler, model yükleme ve çarpışma
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sahne, sis } from './sahne.js';
import { GEN, YUK, KAT, R, kis } from './temel.js';

// ---------- dokular (Poly Haven, fotoğraf taraması) ----------
const yukleyici = new THREE.TextureLoader();
function malzeme(ad, ek = {}) {
  const yap = (tur, srgb) => { const t = yukleyici.load(`dokular/${ad}_${tur}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const orm = yap('orm');
  return new THREE.MeshStandardMaterial({ map: yap('color', true), normalMap: yap('normal'), aoMap: orm, roughnessMap: orm, metalnessMap: orm, vertexColors: true, ...ek });
}
export const duvarM = malzeme('castle_wall'), zeminM = malzeme('flagstone'), tavanM = malzeme('dark_stone'),
  ahsapM = malzeme('planks'), demirM = malzeme('iron', { metalness: 1, color: 0x6e7078 });
export const tavan = new THREE.Group(); sahne.add(tavan);

// kutu geometrisi: dünya ölçekli UV + köşelerde koyulaşma (ambient occlusion)
export function blok(x, y, z, w, h, d, mat, ebeveyn = sahne, olcek = 3) {
  const g = new THREE.BoxGeometry(w, h, d, Math.ceil(w / 1.5), Math.ceil(h / 1), Math.ceil(d / 1.5));
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, renk = [];
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i) + x, Y = p.getY(i) + y, Z = p.getZ(i) + z, nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    uv.setXY(i, (nx > 0.5 ? Z : X) / olcek, (ny > 0.5 ? Z : Y) / olcek);
    const yy = Y < -0.6 ? Y + KAT : Y;   // yeraltı katı kendi tabanına göre gölgelenir
    const a = ny > 0.5 ? 0.5 + 0.5 * kis((GEN - Math.abs(X)) / 2.5, 0, 1) : 0.4 + 0.6 * kis(Math.min(yy / 1.4, (YUK - yy) / 2), 0, 1);
    renk.push(a, a, a);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(renk, 3));
  const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); ebeveyn.add(o); return o;
}

// aynı malzemeli sabit blokları bölge bölge tek parçaya birleştirir (çizim sayısı düşer)
export function birlestir(kok) {
  const gruplar = new Map();
  for (const o of [...kok.children]) if (o.isMesh && o.material.vertexColors) {
    const anahtar = `${o.material.uuid}|${Math.floor(-o.position.z / 24)}|${o.position.y < -0.6 ? 1 : 0}`;
    (gruplar.get(anahtar) || gruplar.set(anahtar, []).get(anahtar)).push(o);
  }
  for (const l of gruplar.values()) {
    const g = mergeGeometries(l.map(o => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); }));
    l.forEach(o => { kok.remove(o); o.geometry.dispose(); }); kok.add(new THREE.Mesh(g, l[0].material));
  }
}

// ---------- alevler ----------
const hale = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  r.addColorStop(0, '#fff3c0'); r.addColorStop(0.18, '#ff9a2eee'); r.addColorStop(0.45, '#ff5a1030'); r.addColorStop(1, '#0000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c); })();
const alevM = new THREE.SpriteMaterial({ map: hale, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
export const alevler = [];   // { b, x, y, z, faz }
export const haleSprite = b => { const s = new THREE.Sprite(alevM); s.scale.set(b, b * 1.3, 1); return s; };
export function alev(x, y, z, b) { alevler.push({ b, x, y, z, faz: Math.random() * 9 }); }

// titreşim ekran kartında hesaplanır: bütün alevler tek çizimde, işlemciye yük yok
export const alevZamani = { value: 0 };
const alevSis = { value: 0 };
export function alevleriKur() {
  const g = new THREE.InstancedBufferGeometry(), duzlem = new THREE.PlaneGeometry(1, 1);
  g.index = duzlem.index; g.setAttribute('position', duzlem.attributes.position); g.setAttribute('uv', duzlem.attributes.uv);
  g.setAttribute('yer', new THREE.InstancedBufferAttribute(new Float32Array(alevler.flatMap(a => [a.x, a.y, a.z])), 3));
  g.setAttribute('olcu', new THREE.InstancedBufferAttribute(new Float32Array(alevler.flatMap(a => [a.b, a.faz])), 2));
  const m = new THREE.ShaderMaterial({
    uniforms: { map: { value: hale }, zaman: alevZamani, sisY: alevSis }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 yer; attribute vec2 olcu; uniform float zaman, sisY; varying vec2 vUv; varying float vSis;
      void main() { vUv = uv; float t = zaman, f = 1.0 + 0.09 * sin(t / 0.09 + olcu.y) + 0.06 * sin(t / 0.037 + olcu.y * 3.0);
        vec4 mv = modelViewMatrix * vec4(yer, 1.0); mv.x += sin(t * 5.0 + olcu.y * 7.0) * 0.012; mv.xy += position.xy * olcu.x * f * vec2(1.0, 1.3);
        float d = -mv.z * sisY; vSis = exp(-d * d); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vSis;
      void main() { vec4 r = texture2D(map, vUv); gl_FragColor = vec4(r.rgb, r.a * vSis);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.onBeforeRender = () => alevSis.value = sis.density; sahne.add(o);
}

// ---------- sabit dekorlar ----------
// Meşale, fıçı, kafatası, taş blok gibi kıpırdamayan her şey malzeme ve oda bazında tek parçaya birleştirilir;
// oyuncudan uzaktaki odalar hiç çizilmez. Telefonda kasmayı önleyen asıl kazanç budur.
const sabitler = [];   // { o, z1, z2 }
function duzGeometri(g) {
  const y = new THREE.BufferGeometry();
  for (const [ad, a] of Object.entries(g.attributes)) {
    const d = new Float32Array(a.count * a.itemSize), al = [a.getX, a.getY, a.getZ, a.getW];
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) d[i * a.itemSize + k] = al[k].call(a, i);
    y.setAttribute(ad, new THREE.BufferAttribute(d, a.itemSize));
  }
  if (g.index) y.setIndex(new THREE.BufferAttribute(Uint32Array.from(g.index.array), 1));
  return y;
}
export function sabitle(bolumNo) {
  sahne.updateMatrixWorld(true);
  const gruplar = new Map(), kutu = new THREE.Box3();
  const ekle = m => {
    if (m.isSkinnedMesh || m.isInstancedMesh || Array.isArray(m.material) || m.material.transparent) return;
    const g = duzGeometri(m.geometry).applyMatrix4(m.matrixWorld); g.computeBoundingBox(); kutu.copy(g.boundingBox);
    let ust = m; while (ust.parent && ust.parent !== tavan) ust = ust.parent;
    const tavanda = ust.parent === tavan;
    const anahtar = [m.material.uuid, bolumNo(kutu.max.z - 0.1), bolumNo(kutu.min.z + 0.1), kutu.max.y < -0.5 ? 1 : 0, tavanda ? 1 : 0, !!g.index, Object.keys(g.attributes).sort().join()].join('|');
    (gruplar.get(anahtar) || gruplar.set(anahtar, { mat: m.material, tavanda, geo: [], eski: [] }).get(anahtar)).geo.push(g);
    gruplar.get(anahtar).eski.push(m);
  };
  const gez = (o, sabit) => {
    sabit ||= !!o.userData.sabit;
    if (o.isMesh && (sabit || (o.material.vertexColors && (o.parent === sahne || o.parent === tavan)))) ekle(o);
    for (const c of [...o.children]) gez(c, sabit);
  };
  gez(sahne, false);
  for (const { mat, tavanda, geo, eski } of gruplar.values()) {
    const g = mergeGeometries(geo); if (!g) continue;
    eski.forEach(m => m.removeFromParent()); geo.forEach(x => x.dispose());
    const o = new THREE.Mesh(g, mat); (tavanda ? tavan : sahne).add(o); o.matrixAutoUpdate = false;
    g.computeBoundingBox(); sabitler.push({ o, z1: g.boundingBox.min.z, z2: g.boundingBox.max.z });
  }
}
export function uzaklariGizle(z, menzil) { for (const s of sabitler) s.o.visible = s.z2 > z - menzil && s.z1 < z + menzil; }

// ---------- modeller ----------
const yukle = new GLTFLoader(); yukle.setMeshoptDecoder(MeshoptDecoder);
export const gltf = {};
export const modelYukle = async adlar => Promise.all(adlar.map(async a => gltf[a] = await yukle.loadAsync(`modeller/${a}.glb`)));
export function koy(ad, x, y, z, hedef, don = 0, ebeveyn = sahne) {
  const o = gltf[ad].scene.clone(true), k = new THREE.Box3().setFromObject(o), s = hedef / (k.max.y - k.min.y);
  o.scale.multiplyScalar(s); o.position.set(x, y - k.min.y * s, z); o.rotation.y = don; o.userData.sabit = true; ebeveyn.add(o); return o;
}

// ---------- çarpışma ----------
export const engeller = [];   // { x1, x2, z1, z2, kat, aktif? }
const alanlar = [];           // yürünebilir dikdörtgenler (oyuncu yarıçapı düşülmüş)
export function engel(x, z, w, d, { kat = 0, aktif } = {}) { engeller.push({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2, kat, aktif }); }
export const alan = (x1, x2, z1, z2, kat = 0) => alanlar.push({ x1, x2, z1, z2, kat });
const ic = (e, x, z) => x > e.x1 - R && x < e.x2 + R && z > e.z1 - R && z < e.z2 + R;
export function carpar(x, z, ox, oz, kat) {
  if (!alanlar.some(a => a.kat === kat && x >= a.x1 && x <= a.x2 && z >= a.z1 && z <= a.z2)) return true;
  // hareketli engel (kapı, kafes) oyuncunun üstüne kapanırsa içeriden çıkmasına izin verilir
  return engeller.some(e => e.kat === kat && ic(e, x, z) && (!e.aktif || (e.aktif() && !ic(e, ox, oz))));
}
// başka oyuncuların modelleri ara değer alırken kolonların içinden geçmesin
export function itekle(p, kat) {
  for (const e of engeller) {
    if (e.kat !== kat || e.aktif) continue;
    const s = p.x - (e.x1 - R), sg = e.x2 + R - p.x, o = p.z - (e.z1 - R), a = e.z2 + R - p.z;
    if (s <= 0 || sg <= 0 || o <= 0 || a <= 0) continue;
    const m = Math.min(s, sg, o, a);
    if (m === s) p.x -= s; else if (m === sg) p.x += sg; else if (m === o) p.z -= o; else p.z += a;
  }
}
