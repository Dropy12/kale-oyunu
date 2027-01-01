import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
const [src, out] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const L = { universal: ['Idle_Loop', 'Walk_Loop', 'Idle_Talking_Loop', 'High_Wave', 'Victory_Cheer', 'Festival_Step', 'Yes', 'Sword_Attack', 'Death01', 'Sitting_Idle_Loop', 'Sitting_Talking_Loop', 'Idle_FoldArms_Loop', 'Idle_Torch_Loop', 'Interact'],
  golem: ['Flying_Idle', 'Punch', 'Headbutt', 'HitReact', 'Death'], cave_shade: ['Flying_Idle', 'Headbutt'] };
const ON = { universal: 'anim_', golem: 'golem_', cave_shade: 'azrail_' };
for (const [kl, adlar] of Object.entries(L)) for (const ad of adlar) await io.write(`${out}/${ON[kl]}${ad}.glb`, await io.read(`${src}/${kl}/${ad}.glb`));
