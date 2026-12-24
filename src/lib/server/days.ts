import { and, asc, eq, gte, lte, min } from 'drizzle-orm';
import { isMissing, summarize, viewDay, type DayEntry, type DayView } from '#lib/calc.ts';
import { addDays, currentMonth, isWeekend, lastDay, mondayOf, todayISO, weekNumber } from '#lib/format.ts';
import { holidayName } from '#lib/holidays.ts';
import { gap } from '#lib/balance.ts';
import { getBalances } from './balances.ts';
import { db } from './db/index.ts';
import { days } from './db/schema.ts';
import { listPlaces } from './places.ts';
import { getRules } from './rules.ts';

/** Tous les jours de la période, saisis ou non, avec leurs calculs. */
export function getDays(from: string, to: string): DayView[] {
	// Un jour de plus de chaque côté : le trajet dépend de la veille et du lendemain
	const rows = db.select().from(days).where(and(gte(days.date, addDays(from, -1)), lte(days.date, addDays(to, 1)))).all();
	const byDate = new Map<string, DayEntry>(rows.map((r) => [r.date, r]));
	const places = new Map(listPlaces().map((p) => [p.id, p]));
	const rules = getRules();
	const out: DayView[] = [];
	for (let d = from; d <= to; d = addDays(d, 1)) {
		const entry = byDate.get(d);
		out.push(
			viewDay(
				d,
				entry,
				entry?.placeId ? (places.get(entry.placeId) ?? null) : null,
				byDate.get(addDays(d, -1))?.placeId ?? null,
				byDate.get(addDays(d, 1))?.placeId ?? null,
				rules
			)
		);
	}
	return out;
}

export const getDay = (date: string) => getDays(date, date)[0];

/** Premier jour saisi : on ne réclame rien avant. */
export const firstDate = () => db.select({ d: min(days.date) }).from(days).get()?.d ?? null;

export function yearsWithData() {
	const first = firstDate();
	const last = db.select({ d: days.date }).from(days).orderBy(asc(days.date)).all().at(-1)?.d;
	const now = currentMonth().slice(0, 4);
	const start = Number(first && first.slice(0, 4) < now ? first.slice(0, 4) : now);
	const end = Number(last && last.slice(0, 4) > now ? last.slice(0, 4) : now);
	return Array.from({ length: end - start + 1 }, (_, i) => String(end - i));
}

export function getMonth(month: string) {
	const from = `${month}-01`;
	const to = lastDay(month);
	const first = mondayOf(from);
	const all = getDays(first, addDays(mondayOf(to), 6));
	const since = firstDate();
	const today = todayISO();
	const balances = getBalances();
	const weeks = [];
	for (let i = 0; i < all.length; i += 7) {
		const full = all.slice(i, i + 7);
		const inMonth = full.filter((d) => d.date.startsWith(month));
		weeks.push({
			number: weekNumber(full[0].date),
			days: inMonth.map((d) => ({ ...d, missing: isMissing(d, since, today) })),
			total: summarize(inMonth),
			/** Écart de la semaine entière avec la durée prévue */
			gap: gap(full, balances, today),
			/** Total de la semaine entière quand elle est à cheval sur deux mois */
			fullMinutes: inMonth.length < 7 ? summarize(full).minutes : null
		});
	}
	return { weeks, total: summarize(all.filter((d) => d.date.startsWith(month))) };
}

export function getYear(year: string) {
	const all = getDays(`${year}-01-01`, `${year}-12-31`);
	const balances = getBalances();
	const today = todayISO();
	const months = Array.from({ length: 12 }, (_, i) => {
		const month = `${year}-${String(i + 1).padStart(2, '0')}`;
		const days = all.filter((d) => d.date.startsWith(month));
		return { month, ...summarize(days), gap: gap(days, balances, today) };
	});
	const places = new Map<number, { name: string; color: string; days: number; minutes: number }>();
	for (const d of all) {
		if (!d.place) continue;
		const p = places.get(d.place.id) ?? { name: d.place.name, color: d.place.color, days: 0, minutes: 0 };
		p.days++;
		p.minutes += d.minutes;
		places.set(d.place.id, p);
	}
	return { months, total: { ...summarize(all), gap: gap(all, balances, today) }, places: [...places.values()].sort((a, b) => b.days - a.days) };
}

/** Lieu proposé pour une journée vide : celui du même jour la semaine passée, sinon le dernier. */
export function suggestPlace(date: string) {
	const active = new Set(listPlaces().filter((p) => !p.archived).map((p) => p.id));
	const recent = getDays(addDays(date, -28), addDays(date, -1)).filter((d) => d.placeId && active.has(d.placeId));
	return recent.find((d) => d.date === addDays(date, -7))?.placeId ?? recent.at(-1)?.placeId ?? (active.size === 1 ? [...active][0] : null);
}

/** Jours ouvrés à compléter, du plus récent au plus ancien (60 derniers jours). */
export function missingDays() {
	const today = todayISO();
	const since = firstDate();
	return getDays(addDays(today, -60), addDays(today, -1))
		.filter((d) => isMissing(d, since, today))
		.map((d) => d.date)
		.reverse();
}

export function saveDay(entry: DayEntry) {
	const { date, ...set } = entry;
	db.insert(days).values(entry).onConflictDoUpdate({ target: days.date, set }).run();
}

/** Prix des repas de plusieurs jours déjà saisis. */
export function saveMealPrices(prices: { date: string; mealPrice: number | null }[]) {
	db.transaction((t) => {
		for (const { date, mealPrice } of prices) t.update(days).set({ mealPrice }).where(eq(days.date, date)).run();
	});
}

export const deleteDay = (date: string) => db.delete(days).where(eq(days.date, date)).run();

/** Remplit les jours ouvrés d'une période ; renvoie le nombre de jours écrits et ignorés. */
export function fillPeriod(from: string, to: string, entry: Omit<DayEntry, 'date'>, overwrite: boolean) {
	let written = 0;
	let skipped = 0;
	db.transaction((t) => {
		const existing = new Set(t.select({ d: days.date }).from(days).where(and(gte(days.date, from), lte(days.date, to))).all().map((r) => r.d));
		for (let d = from; d <= to; d = addDays(d, 1)) {
			if (isWeekend(d) || holidayName(d)) continue;
			if (existing.has(d) && !overwrite) {
				skipped++;
				continue;
			}
			t.insert(days).values({ date: d, ...entry }).onConflictDoUpdate({ target: days.date, set: entry }).run();
			written++;
		}
	});
	return { written, skipped };
}
