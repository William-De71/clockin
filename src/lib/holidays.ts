// Jours fériés légaux en France métropolitaine (hors Alsace-Moselle).
import { addDays } from './format.ts';

/** Dimanche de Pâques (calcul de Meeus, calendrier grégorien). */
export function easter(year: number) {
	const a = year % 19;
	const b = Math.floor(year / 100);
	const c = year % 100;
	const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
	const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
	const m = Math.floor((a + 11 * h + 22 * l) / 451);
	const n = h + l - 7 * m + 114;
	return `${year}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String((n % 31) + 1).padStart(2, '0')}`;
}

const cache = new Map<string, Map<string, string>>();

function ofYear(year: string) {
	let map = cache.get(year);
	if (!map) {
		const e = easter(Number(year));
		map = new Map([
			[`${year}-01-01`, 'Jour de l’an'],
			[addDays(e, 1), 'Lundi de Pâques'],
			[`${year}-05-01`, 'Fête du Travail'],
			[`${year}-05-08`, 'Victoire 1945'],
			[addDays(e, 39), 'Ascension'],
			[addDays(e, 50), 'Lundi de Pentecôte'],
			[`${year}-07-14`, 'Fête nationale'],
			[`${year}-08-15`, 'Assomption'],
			[`${year}-11-01`, 'Toussaint'],
			[`${year}-11-11`, 'Armistice 1918'],
			[`${year}-12-25`, 'Noël']
		]);
		cache.set(year, map);
	}
	return map;
}

export const holidayName = (iso: string) => ofYear(iso.slice(0, 4)).get(iso) ?? null;
