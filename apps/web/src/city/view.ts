import type { get } from '../store';

type View = ReturnType<typeof get>['view'];
/** The ways to look at the city, in the order in which G goes through them. The phone's camera is apart from these. */
export const VIEWS: readonly { id: View; name: string }[] = [{ id: 'eyes', name: 'My eyes' }, { id: 'behind', name: 'Behind me' }, { id: 'sky', name: 'From above' }];
/** In a seat there are two: from the seat, and from outside. */
export const RIDING: readonly { id: View; name: string }[] = [{ id: 'eyes', name: 'My seat' }, { id: 'sky', name: 'From outside' }];
export const nextView = (now: View, riding: boolean): View => { const all = riding ? RIDING : VIEWS; return all[(all.findIndex((v) => v.id === now) + 1) % all.length]!.id; };
