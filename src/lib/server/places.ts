import { and, asc, count, eq, gte } from 'drizzle-orm';
import type { Place } from '#lib/calc.ts';
import { addDays, formatDate } from '#lib/format.ts';
import { db } from './db/index.ts';
import { days, places } from './db/schema.ts';

export type PlaceInput = Omit<Place, 'id' | 'archived'>;

export const listPlaces = (): Place[] => db.select().from(places).orderBy(asc(places.archived), asc(places.id)).all();
export const activePlaces = () => listPlaces().filter((p) => !p.archived);
export const getPlace = (id: number) => db.select().from(places).where(eq(places.id, id)).get();
export const placeUsage = (id: number) => db.select({ n: count() }).from(days).where(eq(days.placeId, id)).get()!.n;

export const createPlace = (input: PlaceInput) => db.insert(places).values(input).returning().get().id;

/**
 * Modifie un lieu. Avec une date d'effet, les jours d'avant gardent les anciennes
 * valeurs : l'ancien lieu est archivé et les jours suivants passent sur le nouveau.
 */
export function updatePlace(id: number, input: PlaceInput, from: string | null) {
	if (!from) return void db.update(places).set(input).where(eq(places.id, id)).run();
	db.transaction((t) => {
		const old = t.select().from(places).where(eq(places.id, id)).get()!;
		t.update(places)
			.set({ archived: true, name: `${old.name} (jusqu’au ${formatDate(addDays(from, -1))})` })
			.where(eq(places.id, id))
			.run();
		const next = t.insert(places).values(input).returning().get();
		t.update(days).set({ placeId: next.id }).where(and(eq(days.placeId, id), gte(days.date, from))).run();
	});
}

export const setArchived = (id: number, archived: boolean) => db.update(places).set({ archived }).where(eq(places.id, id)).run();

/** Supprime un lieu jamais utilisé ; renvoie false s'il sert encore. */
export function deletePlace(id: number) {
	if (placeUsage(id) > 0) return false;
	db.delete(places).where(eq(places.id, id)).run();
	return true;
}
