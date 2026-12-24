// Réglages des frais réels, gardés par année : une nouvelle année reprend ceux
// de la précédente, sauf les valeurs corrigées à la main.
import { eq, like } from 'drizzle-orm';
import { DEFAULT_PARAMS, fiscalReport, type FiscalParams } from '#lib/fiscal.ts';
import { db } from './db/index.ts';
import { settings } from './db/schema.ts';
import { getDays } from './days.ts';

const PREFIX = 'fiscal:';

export function getFiscalParams(year: string): FiscalParams {
	const own = db.select().from(settings).where(eq(settings.key, PREFIX + year)).get();
	if (own) return { ...DEFAULT_PARAMS, ...(JSON.parse(own.value) as Partial<FiscalParams>) };
	const previous = db.select().from(settings).where(like(settings.key, `${PREFIX}%`)).all()
		.filter((r) => r.key < PREFIX + year)
		.sort((a, b) => a.key.localeCompare(b.key))
		.at(-1);
	if (!previous) return DEFAULT_PARAMS;
	const p = { ...DEFAULT_PARAMS, ...(JSON.parse(previous.value) as Partial<FiscalParams>) };
	// Le montant en vigueur en décembre devient celui de janvier
	const carry = (t: FiscalParams['transport']) => ({ amount: t.later?.amount ?? t.amount, later: null });
	return { ...p, transport: carry(p.transport), ticket: carry(p.ticket), ticketOwn: carry(p.ticketOwn), teleworkDay: null, meal: null };
}

export function saveFiscalParams(year: string, params: FiscalParams) {
	const value = JSON.stringify(params);
	db.insert(settings).values({ key: PREFIX + year, value }).onConflictDoUpdate({ target: settings.key, set: { value } }).run();
}

export function getFiscalReport(year: string) {
	const params = getFiscalParams(year);
	const days = getDays(`${year}-01-01`, `${year}-12-31`);
	const places = new Map<number, { id: number; name: string; kmOneWay: number }>();
	for (const d of days) if (d.place && !d.place.remote && d.place.kmOneWay > 0) places.set(d.place.id, { id: d.place.id, name: d.place.name, kmOneWay: d.place.kmOneWay });
	return { params, places: [...places.values()], report: fiscalReport(year, days, params) };
}
