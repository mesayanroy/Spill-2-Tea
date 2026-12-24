export type PetKind = 'dog' | 'cat';
/** Coat colours: back, belly and socks, nose and paws. */
export const COATS = {
  dog: { honey: ['#b5793c', '#efe3cd', '#2a2320'], charcoal: ['#3b3a3d', '#d9d5cd', '#17161a'], cream: ['#dcc59c', '#f6eddb', '#3a2c26'], cocoa: ['#5b3a26', '#c79a6b', '#1d1512'] },
  cat: { ginger: ['#c47a35', '#f0dcc0', '#c98a80'], grey: ['#7a7d82', '#dcdbd7', '#8c6a66'], tuxedo: ['#26262a', '#f1ede6', '#a97a74'], cream: ['#d9c3a0', '#f7efe1', '#d59a90'] },
} as const satisfies Record<PetKind, Record<string, readonly [string, string, string]>>;
export const coatOf = (kind: PetKind, coat: string): readonly [string, string, string] => { const all: Record<string, readonly [string, string, string]> = COATS[kind]; return all[coat] ?? Object.values(all)[0]!; };

export type PetNeeds = { food: number; play: number; clean: number; trust: number };
export const PET_START: PetNeeds = { food: 70, play: 60, clean: 90, trust: 10 };
const cap = (v: number) => Math.min(100, Math.max(0, v));
export function changePet(p: PetNeeds, d: Partial<PetNeeds>): PetNeeds {
  return { food: cap(p.food + (d.food ?? 0)), play: cap(p.play + (d.play ?? 0)), clean: cap(p.clean + (d.clean ?? 0)), trust: cap(p.trust + (d.trust ?? 0)) };
}
/** Time passes slowly for a pet, and stops short of harm: nobody ever comes home to a suffering animal. */
export function petThrough(p: PetNeeds, hours: number): PetNeeds {
  const down = (v: number, perHour: number, floor: number) => (v <= floor ? v : Math.max(floor, v - perHour * hours));
  return { food: down(p.food, 3, 10), play: down(p.play, 3, 10), clean: down(p.clean, 0.8, 20), trust: p.food < 20 ? down(p.trust, 0.1, 10) : p.trust };
}
/** The chance that a command is obeyed. Cats obey less, and look unimpressed. */
export const obeys = (kind: PetKind, trust: number): number => (0.6 + 0.4 * (cap(trust) / 100)) * (kind === 'cat' ? 0.85 : 1);
export type PetView = { kind: PetKind; coat: string; name: string; x: number; z: number; yaw: number; speed: number; act: string; ball: number };
export type PetCard = { kind: PetKind; coat: string; name: string; needs: PetNeeds; rules: { id: string; text: string }[]; tricks: string[] };
export const MAX_RULES = 5;
