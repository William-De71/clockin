import { listPlaces } from '#lib/server/places.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ places: listPlaces() });
