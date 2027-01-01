import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, simplify, textureCompress, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const [src, out, ...sadece] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
async function isle(giris, cikis, { tut, oran = 1, boyut = 512, anim } = {}) {
  if (sadece.length && !sadece.includes(cikis)) return;
  const doc = await io.read(`${src}/${giris}`);
  if (tut) for (const n of doc.getRoot().listNodes()) if (n.getMesh() && !tut.includes(n.getMesh().getName())) n.dispose();
  if (anim) for (const a of doc.getRoot().listAnimations()) if (!anim.includes(a.getName())) { a.listSamplers().forEach(s => s.dispose()); a.listChannels().forEach(c => c.dispose()); a.dispose(); }
  const adim = [dedup()];
  if (oran < 1) adim.push(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: oran, error: 0.01, lockBorder: true }));
  adim.push(prune({ keepLeaves: true }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [boyut, boyut], quality: 82 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await doc.transform(...adim);
  await io.write(`${out}/${cikis}.glb`, doc);
  let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) t += (p.getIndices()?.getCount() || 0) / 3;
  console.log(cikis, 'ucgen', t);
}
await isle('characters/man.glb', 'erkek_bas', { oran: 0.35, boyut: 512 });
await isle('characters/woman.glb', 'kadin_bas', { oran: 0.7 });
await isle('wear/man/peasant.glb', 'erkek_koylu', { oran: 0.25 });
await isle('wear/woman/peasant.glb', 'kadin_koylu');
await isle('wear/man/hair.glb', 'erkek_sac1', { tut: ['Hair_SidePart'], boyut: 256 });
await isle('wear/man/hair.glb', 'erkek_sac2', { tut: ['Hair_Buzzed'], boyut: 256 });
await isle('wear/woman/hair.glb', 'kadin_sac1', { tut: ['Hair_Woman_Long'], boyut: 256 });
await isle('wear/woman/hair.glb', 'kadin_sac2', { tut: ['Hair_Buns'], boyut: 256 });
await isle('animations/humanoid.glb', 'anim', { anim: ['Idle_Loop', 'Walk_Loop'] });
await isle('props/barrel.glb', 'fici', { boyut: 256 });
await isle('world/brazier.glb', 'mangal');
await isle('cave/skull_crossbones.glb', 'kafatasi');
await isle('cave/chain_gibbet.glb', 'kafes');
await isle('cave/torch.glb', 'mesale');
await isle('wear/man/ranger.glb', 'tuccar_govde', { tut: ['Ranger_Body', 'Ranger_Arms', 'Ranger_Legs', 'Ranger_Feet', 'Ranger_Hood', 'Ranger_Belt_1', 'Ranger_Pauldron'], oran: 0.25 });
await isle('creatures/golem.glb', 'golem');
await isle('creatures/skull_wraith.glb', 'azrail', { boyut: 256 });
await isle('weapons/broadsword.glb', 'kilic', { boyut: 256 });
