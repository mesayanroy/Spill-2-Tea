import type { CareId } from '../life/economy';
import type { NeedsChange } from '../life/health';
import type { PetNeeds } from '../pet/pet';

/** How the hands move meanwhile. The client knows what each of these looks like. */
export type Hands = 'rub' | 'brush' | 'face' | 'keys' | 'paint' | 'pour' | 'fold' | 'iron' | 'bell' | 'rest' | 'read' | 'write' | 'stretch' | 'look' | 'snack'
  | 'run' | 'curl' | 'squat' | 'bench' | 'legs' | 'push' | 'pull' | 'stroke' | 'feed' | 'type' | 'bake' | 'shoes'
  | 'lift' | 'kettle' | 'cycle' | 'row' | 'box' | 'barre' | 'sip' | 'strum' | 'juggle';
type Of = {
  label: string; seconds: number; needs: NeedsChange; hands: Hands;
  /** Steam or foam on the screen. Nobody is ever shown undressed. */
  veil?: 'steam' | 'foam';
  /** What it does for the pet. Only offered when there is one. */
  pet?: Partial<PetNeeds>;
  /** Seconds for one repetition. The screen shows a beat to follow. */
  rep?: number;
  /** The version for two: both take a place at the same object. */
  together?: { label: string; ask: string; care: CareId };
};
/** One session: tired, hungry for air, and better for it. Health goes up, see `change`. */
const GYM: NeedsChange = { fitness: 12, energy: -15, hygiene: -10, mood: 4 };
/** Things one does for a moment at some object. Adding one is a line here and its name on an object. */
export const DOINGS = {
  wash_hands: { label: 'Wash your hands', seconds: 6, needs: { hygiene: 6 }, hands: 'rub' },
  brush_teeth: { label: 'Brush your teeth', seconds: 9, needs: { hygiene: 14 }, hands: 'brush', together: { label: 'Brush teeth together', ask: '{name} hands you your toothbrush', care: 'brush' } },
  freshen_up: { label: 'Freshen up', seconds: 8, needs: { hygiene: 5, mood: 3 }, hands: 'face' },
  shower: { label: 'Take a shower', seconds: 12, needs: { hygiene: 60, energy: 4 }, hands: 'rest', veil: 'steam' },
  bath: { label: 'Take a bath', seconds: 16, needs: { hygiene: 45, mood: 8, energy: 6 }, hands: 'rest', veil: 'foam', together: { label: 'Share a foam bath', ask: '{name} is running a bath, with a lot of foam', care: 'bath' } },
  fold: { label: 'Fold the laundry', seconds: 9, needs: { mood: 2 }, hands: 'fold', together: { label: 'Fold together', ask: '{name} has the other end of a bed sheet', care: 'fold' } },
  iron: { label: 'Iron a shirt', seconds: 9, needs: { mood: 1 }, hands: 'iron' },
  ring_bell: { label: 'Ring the bell', seconds: 3, needs: { mood: 2 }, hands: 'bell' },
  sit_quietly: { label: 'Sit quietly', seconds: 14, needs: { mood: 9, energy: 4 }, hands: 'rest', together: { label: 'Sit quietly together', ask: '{name} would like to sit in silence with you', care: 'quiet' } },
  play_piano: { label: 'Play the piano', seconds: 16, needs: { mood: 9 }, hands: 'keys', },
  paint_picture: { label: 'Paint for a while', seconds: 16, needs: { mood: 9 }, hands: 'paint' },
  stretch: { label: 'Stretch', seconds: 14, needs: { fitness: 6, energy: 3, mood: 3 }, hands: 'stretch', together: { label: 'Stretch together', ask: '{name} rolled out a second mat', care: 'sport' } },
  water_plants: { label: 'Water the plants', seconds: 7, needs: { mood: 4 }, hands: 'pour' },
  stargaze: { label: 'Look through the telescope', seconds: 12, needs: { mood: 7 }, hands: 'look', together: { label: 'Stargaze together', ask: '{name} found something in the sky', care: 'watch' } },
  swing: { label: 'Swing a little', seconds: 14, needs: { mood: 6 }, hands: 'rest', together: { label: 'Share the swing', ask: '{name} made room on the swing', care: 'quiet' } },
  read: { label: 'Read a book', seconds: 14, needs: { mood: 7, energy: 2 }, hands: 'read' },
  plan: { label: 'Plan on the whiteboard', seconds: 9, needs: { mood: 3 }, hands: 'write' },
  snack: { label: 'Make toast', seconds: 8, needs: { food: 12 }, hands: 'snack' },
  watch: { label: 'Watch something', seconds: 20, needs: { mood: 6 }, hands: 'rest', together: { label: 'Watch together', ask: '{name} picked something to watch', care: 'watch' } },
  meeting: { label: 'Join a meeting', seconds: 20, needs: { mood: 1, energy: -2 }, hands: 'type' },
  bake: { label: 'Bake a lemon cake', seconds: 17, needs: {}, hands: 'bake' },
  shoes: { label: 'Change your shoes', seconds: 4, needs: { mood: 1 }, hands: 'shoes' },
  feed_pet: { label: 'Fill the bowls', seconds: 6, needs: { mood: 3 }, hands: 'feed', pet: { food: 45, trust: 2 }, together: { label: 'Feed them together', ask: '{name} is holding the food bag. You take the water?', care: 'pet' } },
  groom_pet: { label: 'Brush their coat', seconds: 9, needs: { mood: 4 }, hands: 'stroke', pet: { clean: 50, trust: 3 }, together: { label: 'Groom them together', ask: '{name} needs a second pair of hands for a wash and a brush', care: 'pet' } },
  play_pet: { label: 'Play with the toys', seconds: 9, needs: { mood: 6, fitness: 1 }, hands: 'stroke', pet: { play: 45, trust: 3 }, together: { label: 'Play with them together', ask: '{name} found the squeaky toy', care: 'pet' } },
  stroke: { label: 'Stroke', seconds: 4, needs: { mood: 3 }, hands: 'stroke' },
  run: { label: 'Run for a while', seconds: 18, needs: GYM, hands: 'run', together: { label: 'Run side by side', ask: '{name} started the treadmill next to theirs for you', care: 'sport' } },
  curl: { label: 'Lift dumbbells', seconds: 18, rep: 2.4, needs: GYM, hands: 'curl', together: { label: 'Lift together', ask: '{name} picked out two pairs of dumbbells', care: 'sport' } },
  squat: { label: 'Do squats', seconds: 18, rep: 3, needs: GYM, hands: 'squat', together: { label: 'Squats, with a spotter', ask: '{name} asks you to stand behind them for squats', care: 'sport' } },
  bench: { label: 'Do a bench press', seconds: 18, rep: 3, needs: GYM, hands: 'bench', together: { label: 'Bench press, with a spotter', ask: '{name} asks you to watch the bar', care: 'sport' } },
  leg_press: { label: 'Do a leg press', seconds: 18, rep: 2.6, needs: GYM, hands: 'legs' },
  chest_press: { label: 'Do a chest press', seconds: 18, rep: 2.6, needs: GYM, hands: 'push' },
  deadlift: { label: 'Do deadlifts', seconds: 18, rep: 3, needs: GYM, hands: 'lift', together: { label: 'Deadlifts, cheered on', ask: '{name} asks you to count the reps', care: 'sport' } },
  swing_bell: { label: 'Swing a kettlebell', seconds: 18, rep: 2, needs: GYM, hands: 'kettle', together: { label: 'Swing kettlebells together', ask: '{name} picked out two kettlebells', care: 'sport' } },
  cycle: { label: 'Ride the bike', seconds: 18, needs: GYM, hands: 'cycle', together: { label: 'Ride side by side', ask: '{name} is on a bike, and the one next to it is free', care: 'sport' } },
  row: { label: 'Row for a while', seconds: 18, rep: 2.8, needs: GYM, hands: 'row' },
  box: { label: 'Hit the punching bag', seconds: 18, needs: GYM, hands: 'box', together: { label: 'Box, with one holding the bag', ask: '{name} put the gloves on and asks you to hold the bag', care: 'sport' } },
  barre: { label: 'Practise at the barre', seconds: 14, rep: 3.2, needs: { fitness: 8, energy: -4, mood: 5 }, hands: 'barre', together: { label: 'Practise at the barre together', ask: '{name} made room at the barre', care: 'sport' } },
  drink_water: { label: 'Drink some water', seconds: 5, needs: { energy: 3, mood: 1 }, hands: 'sip' },
  play_guitar: { label: 'Play the guitar', seconds: 16, needs: { mood: 9 }, hands: 'strum' },
  juggle: { label: 'Keep the ball up', seconds: 16, needs: { fitness: 8, energy: -4, mood: 6 }, hands: 'juggle', together: { label: 'Keep the ball up together', ask: '{name} flicks the football up to you', care: 'sport' } },
  pull_down: { label: 'Pull the cable down', seconds: 18, rep: 2.6, needs: GYM, hands: 'pull' },
} as const satisfies Record<string, Of>;
export type DoingId = keyof typeof DOINGS;
export const doing = (id: string): Of | undefined => (Object.hasOwn(DOINGS, id) ? DOINGS[id as DoingId] : undefined);
/** The ones that have a version for two. Their name is also the name of the shared moment. */
export type SharedDoing = { [K in DoingId]: (typeof DOINGS)[K] extends { together: unknown } ? K : never }[DoingId];
