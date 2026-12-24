/** Prepares the pet's body: keeps one copy of the clips we use. `pnpm exec tsx scripts/pets.ts <shiba.glb>` */
import { NodeIO } from '@gltf-transform/core';
import { dedup, prune } from '@gltf-transform/functions';

const io = new NodeIO(), doc = await io.read(process.argv[2]!);
const KEEP = ['Idle', 'Idle_2', 'Walk', 'Gallop', 'Eating', 'Attack', 'Death'];
for (const a of doc.getRoot().listAnimations()) if (!KEEP.includes(a.getName())) { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); }
await doc.transform(dedup(), prune({ keepLeaves: true }));
await io.write('apps/web/public/pets/shiba.glb', doc);
