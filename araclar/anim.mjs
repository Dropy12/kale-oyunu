// yürüme, bekleme ve konuşma animasyonlarını tek küçük dosyada toplar
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, unpartition, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
const [src, out] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const ad of ['Idle_Loop', 'Walk_Loop', 'Idle_Talking_Loop']) {
  await io.write(`${out}/anim_${ad}.glb`, await io.read(`${src}/${ad}.glb`));
}
