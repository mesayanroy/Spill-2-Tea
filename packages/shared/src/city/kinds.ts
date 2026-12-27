import type { ItemKind } from '../content/items';

/** Every kind of place one can walk into. `sells` is what of the shop's goods stands on its shelves, `width` how much of a street front it takes. */
type Kind = { label: string; sells?: readonly ItemKind[]; width: number; /** How it is furnished. */ room: 'shop' | 'cafe' | 'restaurant' | 'stall' | 'care' | 'desk' | 'salon' | 'gym' | 'reading' | 'cinema' | 'hall' | 'hotel' | 'showroom'; colour: string; names: readonly string[] };
export const PLACES = {
  cafe: { label: 'Café', width: 9, room: 'cafe', colour: '#6b4a35', names: ['Café', 'Coffee House', 'Coffee and Books', 'Tea Room'] },
  restaurant: { label: 'Restaurant', width: 10, room: 'restaurant', colour: '#8a3b2c', names: ['Kitchen', 'Dining Room', 'Thali House', 'Biryani House', 'Table'] },
  stall: { label: 'Street kitchen', width: 5, room: 'stall', colour: '#b5542f', names: ['Rolls', 'Chaat Corner', 'Dosa Corner', 'Momo Corner'] },
  bakery: { label: 'Bakery', width: 6.5, room: 'shop', sells: ['treat'], colour: '#a8623f', names: ['Bakery', 'Bakehouse', 'Bread and Cake'] },
  sweets: { label: 'Sweet shop', width: 6, room: 'shop', sells: ['treat'], colour: '#c0703a', names: ['Sweets', 'Mishti', 'Sweet Shop'] },
  juice: { label: 'Juice bar', width: 5, room: 'stall', colour: '#4d8a4a', names: ['Juice Bar', 'Lassi Corner', 'Fresh Juice'] },
  grocery: { label: 'Grocer', width: 8, room: 'shop', sells: ['ration', 'treat'], colour: '#3f7048', names: ['Grocer', 'Provisions', 'Daily Store', 'Greens'] },
  clothes: { label: 'Clothes shop', width: 8, room: 'shop', sells: ['clothes'], colour: '#6a3f66', names: ['Textiles', 'Tailors', 'Saree House', 'Clothing'] },
  shoes: { label: 'Shoe shop', width: 6.5, room: 'shop', sells: ['shoes'], colour: '#5a4636', names: ['Shoes', 'Footwear', 'Shoemakers'] },
  jeweller: { label: 'Jeweller', width: 6.5, room: 'shop', sells: ['jewellery', 'watch'], colour: '#8a6a2a', names: ['Jewellers', 'Gold and Silver', 'Watches and Rings'] },
  electronics: { label: 'Electronics shop', width: 8, room: 'shop', sells: ['electronics'], colour: '#2d4a6a', names: ['Electronics', 'Radio and Camera', 'Sound House'] },
  furniture: { label: 'Furniture shop', width: 10, room: 'shop', sells: ['furniture', 'big'], colour: '#6b5233', names: ['Furniture', 'Wood and Cane', 'Home Store'] },
  art: { label: 'Gallery', width: 7, room: 'shop', sells: ['art'], colour: '#3a3f55', names: ['Gallery', 'Prints and Frames', 'Art House'] },
  flowers: { label: 'Florist', width: 5, room: 'shop', sells: ['flowers'], colour: '#a5476a', names: ['Flowers', 'Florist', 'Garlands'] },
  pets: { label: 'Pet shop', width: 6, room: 'shop', sells: ['pet'], colour: '#4a7a7a', names: ['Pet Shop', 'Paws and Whiskers', 'Pet Corner'] },
  kitchenware: { label: 'Kitchen shop', width: 6.5, room: 'shop', sells: ['kitchen'], colour: '#7a5a3a', names: ['Kitchenware', 'Pots and Pans', 'Copper and Clay'] },
  pharmacy: { label: 'Pharmacy', width: 6, room: 'care', colour: '#2f7a5a', names: ['Pharmacy', 'Medicines', 'Chemist'] },
  clinic: { label: 'Clinic', width: 9, room: 'care', colour: '#3a7a8a', names: ['Clinic', 'Family Doctor', 'Health Centre'] },
  salon: { label: 'Salon', width: 6.5, room: 'salon', colour: '#8a4a6a', names: ['Salon', 'Hair and Shave', 'Barber'] },
  studio: { label: 'Fitness studio', width: 10, room: 'gym', colour: '#3b4a58', names: ['Fitness', 'Yoga Studio', 'Gym'] },
  bank: { label: 'Bank', width: 9, room: 'desk', colour: '#2a4a7a', names: ['Savings Bank', 'City Bank', 'Peoples Bank'] },
  post: { label: 'Post office', width: 8, room: 'desk', colour: '#a83a2f', names: ['Post Office'] },
  property: { label: 'Property office', width: 8, room: 'desk', colour: '#4a5a3a', names: ['Homes and Flats', 'Property Office', 'Keys and Homes'] },
  library: { label: 'Library', width: 10, room: 'reading', colour: '#5a3a2a', names: ['Library', 'Reading Room'] },
  cinema: { label: 'Cinema', width: 13, room: 'cinema', colour: '#5a2438', names: ['Cinema', 'Picture House', 'Talkies'] },
  hotel: { label: 'Hotel', width: 11, room: 'hotel', colour: '#4a3a5a', names: ['Hotel', 'Guest House', 'Lodge'] },
  police: { label: 'Police station', width: 9, room: 'desk', colour: '#2f3f6a', names: ['Police Station'] },
  fire: { label: 'Fire station', width: 11, room: 'desk', colour: '#a8322a', names: ['Fire Station'] },
  museum: { label: 'Museum', width: 12, room: 'hall', colour: '#6a5a4a', names: ['Museum', 'City Museum'] },
  hospital: { label: 'Hospital', width: 18, room: 'care', colour: '#2f6a8a', names: ['Hospital', 'General Hospital'] },
  school: { label: 'School', width: 16, room: 'hall', colour: '#7a5a2f', names: ['School', 'High School'] },
  temple: { label: 'Temple', width: 14, room: 'hall', colour: '#a5602f', names: ['Temple'] },
  mall: { label: 'Mall', width: 22, room: 'hall', colour: '#3a4a5a', names: ['Mall', 'City Mall'] },
  cars: { label: 'Car showroom', width: 26, room: 'showroom', colour: '#22394a', names: ['Motors', 'Car House', 'Auto World'] },
  bikes: { label: 'Bike showroom', width: 20, room: 'showroom', colour: '#7a2f22', names: ['Bikes', 'Two Wheels', 'Bike House'] },
  station: { label: 'Coach station', width: 18, room: 'desk', colour: '#3f5a4a', names: ['Coach Station'] },
} as const satisfies Record<string, Kind>;
export type PlaceKind = keyof typeof PLACES;
export const PLACE_KINDS = Object.keys(PLACES) as PlaceKind[];
export const placeKind = (k: PlaceKind): Kind => PLACES[k];

/** The order in which shops follow each other along a street. What a street needs most comes up most. */
export const DECK: readonly PlaceKind[] = [
  'cafe', 'grocery', 'flowers', 'pharmacy', 'clothes', 'bakery', 'property', 'restaurant', 'jeweller', 'bank', 'stall', 'clinic', 'electronics', 'sweets', 'salon', 'art', 'cafe', 'shoes', 'studio', 'post', 'furniture', 'juice', 'pets', 'library',
  'restaurant', 'kitchenware', 'hotel', 'grocery', 'cinema', 'police', 'stall', 'clothes', 'museum', 'pharmacy', 'fire',
];
/** Places that have a block to themselves, and roughly where from the middle of the map. */
export const CAMPUSES: readonly { kind: PlaceKind; x: number; z: number }[] = [
  { kind: 'temple', x: -130, z: -90 }, { kind: 'hospital', x: 330, z: 80 }, { kind: 'school', x: -200, z: 160 }, { kind: 'mall', x: 330, z: 330 }, { kind: 'station', x: 190, z: -330 },
  { kind: 'bank', x: 165, z: -8 }, { kind: 'cars', x: 165, z: -95 }, { kind: 'bikes', x: -120, z: 60 },
];

/** Words before the kind of shop: made up, and the same shop always gets the same one. */
export const NAMES = ['Lotus', 'Banyan', 'Tulsi', 'Neem', 'Marigold', 'Monsoon', 'Sparrow', 'Kite', 'Lantern', 'Copper', 'Indigo', 'Saffron', 'Jasmine', 'Blue Door', 'Two Cups', 'Peepal', 'Cardamom', 'Clay', 'Corner', 'Old Town', 'Morning', 'Sunday', 'Paper Boat', 'Mango Tree', 'Little', 'Evening', 'Riverside', 'Green Gate', 'Moon', 'Tamarind', 'First Light', 'Swing', 'Verandah', 'Courtyard', 'Silver Fish', 'Red Brick'] as const;
