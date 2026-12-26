import { HOME_CITY, cityPlan, flatsIn, type CityId, type Plan } from '@s2t/shared/city';
import { buffers, type Glyphs } from './build';
import { blockDetail, type Layers } from './detail';
import { flatDetail, flatSigns } from './flats3d';
import { homeLayers } from './home';
import { roomDetail } from './rooms3d';
import { specials, type Special } from './special';
import { outskirts, pieceOf, type Piece } from './pack';

/** Works out pieces of the city away from the picture, so that walking never stutters. */
export type Ask = { id: number } & ({ what: 'open'; city: CityId; glyphs: Glyphs } | { what: 'piece'; pi: number; pj: number } | { what: 'outskirts' } | { what: 'block'; i: number; j: number } | { what: 'room'; unit: string } | { what: 'special' });
let plan: Plan, glyphs: Glyphs;
const send = (id: number, data: unknown, give: ArrayBufferLike[]) => { (postMessage as (m: unknown, t: Transferable[]) => void)({ id, data }, give as ArrayBuffer[]); };
const answer = (q: Ask): void => {
  switch (q.what) {
    case 'open': plan = cityPlan(q.city); glyphs = q.glyphs; send(q.id, true, []); break;
    case 'piece': { const p: Piece = pieceOf(plan, q.pi, q.pj); send(q.id, p, [...p.masses.flatMap((m) => [m.a.buffer, m.b.buffer, m.paint.buffer, m.trim.buffer]), p.ground.position.buffer, p.ground.normal.buffer, p.ground.run.buffer, p.ground.kind.buffer, p.ground.index.buffer, p.greens.trees.buffer, p.greens.bushes.buffer]); break; }
    case 'outskirts': send(q.id, outskirts(plan), []); break;
    case 'block': case 'room': { const l: Layers | null = q.what === 'block' ? blockDetail(plan, q.i, q.j, glyphs) : roomDetail(plan, q.unit, glyphs); send(q.id, l, l ? [...buffers(l.solid), ...buffers(l.clear)] : []); break; }
    case 'special': { const l = [...specials(plan, glyphs), ...flatsIn(plan.city.id).map((f): Special => ({ name: f.id, at: [f.door.x, f.y, f.door.z], layers: flatDetail(f, glyphs) })), { name: 'signs', at: [0, 0, 0], layers: flatSigns(flatsIn(plan.city.id), glyphs) }]; if (plan.city.id === HOME_CITY) l.push({ name: 'home', at: [22, 0, 11], layers: homeLayers() }); send(q.id, l, l.flatMap((o) => [...buffers(o.layers.solid), ...buffers(o.layers.clear)])); break; }
  }
};
/** Every question gets an answer. One shop that cannot be built must not stop the rest of the city. */
onmessage = ({ data: q }: MessageEvent<Ask>) => { try { answer(q); } catch (e) { console.error(`${q.what} could not be built:`, e); send(q.id, null, []); } };
