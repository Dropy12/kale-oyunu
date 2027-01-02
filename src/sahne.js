// Görüntü ayarları: renderer, kamera, ışıklar, sis, renk derecelendirme
import * as THREE from 'three';

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    color = ACESFilmicToneMapping( color );
    float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
    color = mix( vec3( l ), color, 0.62 );
    color *= mix( vec3( 0.90, 0.97, 1.12 ), vec3( 1.02, 1.0, 0.97 ), smoothstep( 0.05, 0.6, l ) );
    return clamp( ( color - 0.16 ) * 1.04 + 0.17, 0.0, 1.0 );
  }`);

export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.domElement.id = 'sahne'; document.body.prepend(renderer.domElement);
renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.25;

export const SIS = 0.027, ORTAM = 2.1;
export const sahne = new THREE.Scene(); sahne.background = new THREE.Color(0x10141a);
export const sis = sahne.fog = new THREE.FogExp2(0x151a22, SIS);
export const kamera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 500);
kamera.rotation.order = 'YXZ'; sahne.add(kamera);   // elde tutulan silah kameraya bağlanır
export const ortam = new THREE.HemisphereLight(0xc3d0e4, 0x454a54, ORTAM); sahne.add(ortam);
export const fener = new THREE.PointLight(0xe6eeff, 10, 13, 1.4); sahne.add(fener);
export const havuz = Array.from({ length: 3 }, () => { const l = new THREE.PointLight(0xffc08a, 20, 16, 1.6); sahne.add(l); return l; });

// görüş alanında olmayan karakterler hiç çizilmesin diye
const kesik = new THREE.Frustum(), km = new THREE.Matrix4(), kure = new THREE.Sphere();
export function gorusGuncelle() { kamera.updateMatrixWorld(); kesik.setFromProjectionMatrix(km.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse)); }
export function goruste(x, y, z, r) { kure.center.set(x, y, z); kure.radius = r; return kesik.intersectsSphere(kure); }

let dpr = Math.min(devicePixelRatio, 1.35), ustSinir = Math.min(devicePixelRatio, 1.6);
// tuvalin gerçek CSS boyutunu kullan: telefon yan çevrilince ölçü bozulmasın
export function boyutla() {
  const w = renderer.domElement.clientWidth || innerWidth, h = renderer.domElement.clientHeight || innerHeight;
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); kamera.aspect = w / h; kamera.updateProjectionMatrix();
}
new ResizeObserver(boyutla).observe(renderer.domElement);
boyutla();

// çözünürlük telefonun hızına göre ayarlanır; yavaşlatan bir basamağa geri çıkılmaz (sürekli boyut değişimi takılma yapar)
let sayac = 0, olcum = performance.now(), isinma = 2;
export function hizAyarla(t) {
  if (++sayac < 60) return;
  const fps = sayac * 1000 / (t - olcum); sayac = 0; olcum = t;
  if (isinma) { isinma--; return; }        // açılıştaki derleme takılmaları sayılmaz
  if (fps < 5) return;                     // sekme arkadaydı
  if (fps < 48 && dpr > 0.8) { ustSinir = dpr * 0.97; dpr = Math.max(0.8, dpr * 0.85); boyutla(); }
  else if (fps > 57 && dpr * 1.08 <= ustSinir) { dpr *= 1.08; boyutla(); }
}
