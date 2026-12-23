import { summarize, viewDay, type DayEntry } from '#lib/calc.ts';
import { addDays } from '#lib/format.ts';
import { db } from '../db/index.ts';
import { days, places } from '../db/schema.ts';
import { listPlaces } from '../places.ts';
import { getRules } from '../rules.ts';
import type { OdsContent } from './ods.ts';

/** Ce que donnera l'import, avant d'écrire quoi que ce soit. */
export function previewImport({ places: imported, days: list, warnings }: OdsContent) {
	const known = listPlaces();
	const existing = new Set(db.select({ d: days.date }).from(days).all().map((r) => r.d));
	const all = imported.map((p, i) => known.find((k) => k.name === p.name) ?? { ...p, id: -1 - i, archived: false });
	const placeOf = new Map(imported.map((p, i) => [p.name, all[i]]));
	const byDate = new Map(list.map((d) => [d.date, d]));
	const idAt = (date: string) => placeOf.get(byDate.get(date)?.place ?? '')?.id ?? null;
	const rules = getRules();
	const views = [];
	for (let date = list[0].date; date <= list.at(-1)!.date; date = addDays(date, 1)) {
		const d = byDate.get(date);
		const place = d?.place ? placeOf.get(d.place)! : null;
		views.push(viewDay(date, d && { ...d, placeId: place?.id ?? null }, place, idAt(addDays(date, -1)), idAt(addDays(date, 1)), rules));
	}
	return {
		from: list[0].date,
		to: list.at(-1)!.date,
		count: list.length,
		conflicts: list.filter((d) => existing.has(d.date)).length,
		places: all.map((p) => ({ ...p, isNew: p.id < 0, days: list.filter((d) => d.place === p.name).length })),
		total: summarize(views),
		warnings
	};
}

export function runImport({ places: imported, days: list }: OdsContent, overwrite: boolean) {
	let written = 0;
	db.transaction((t) => {
		const ids = new Map(t.select().from(places).all().map((p) => [p.name, p.id]));
		for (const p of imported) if (!ids.has(p.name)) ids.set(p.name, t.insert(places).values(p).returning().get().id);
		const existing = new Set(t.select({ d: days.date }).from(days).all().map((r) => r.d));
		for (const { place, ...d } of list) {
			if (existing.has(d.date) && !overwrite) continue;
			const { date, ...set }: DayEntry = { ...d, placeId: place ? ids.get(place)! : null };
			t.insert(days).values({ date, ...set }).onConflictDoUpdate({ target: days.date, set }).run();
			written++;
		}
	});
	return { written, skipped: list.length - written };
}
