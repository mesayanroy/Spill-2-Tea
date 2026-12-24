import type { Pose, RoomId } from '@s2t/shared';

/** Live values read and written every frame. Kept out of React on purpose. */
export const live = {
  me: { x: 41.6, y: 0, z: 20.3, yaw: Math.PI, look: Math.PI, pitch: 0, speed: 0 } as Pose,
  partner: null as Pose | null,
  /** The moment the partner's pose above was worked out for. */
  partnerAt: 0,
  room: 'entry' as RoomId | null,
  visible: new Set<RoomId>(['entry']),
  /** Door id to how far it stands open, 0 to 1, signed by swing direction. */
  doors: new Map<string, number>(),
  /** Voice level of each side, 0 to 1. */
  talk: { me: 0, partner: 0 },
  /** Set by the server when a move was refused. */
  correct: null as { x: number; z: number } | null,
  /** Waypoints for the test autopilot. */
  route: [] as { x: number; z: number }[],
  frames: 0,
};

/** Counts for the whole previous frame, shadows and effects included. For the performance script. */
export const renderInfo = { current: { calls: 0, triangles: 0, geometries: 0, textures: 0 } };
