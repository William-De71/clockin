// Frais réels (impôt sur le revenu) : trajets domicile-travail au barème
// kilométrique, télétravail au forfait, repas avec ou sans justificatif, et
// remboursements de l'employeur à ajouter aux salaires.
// Règles : notice 2041-ALK et pages « frais de transport » et « frais de repas »
// d'impots.gouv.fr ; à revoir chaque année dans FISCAL_YEARS.
import type { DayView } from './calc.ts';

export const POWERS = ['3', '4', '5', '6', '7'] as const;
export type Power = (typeof POWERS)[number];
export const POWER_LABELS: Record<Power, string> = { '3': '3 CV et moins', '4': '4 CV', '5': '5 CV', '6': '6 CV', '7': '7 CV et plus' };

/** jusqu'à 5 000 km : d × a ; jusqu'à 20 000 km : d × b + c ; au-delà : d × e */
type Scale = { a: number; b: number; c: number; e: number };

export type FiscalYear = {
	scale: Record<Power, Scale>;
	teleworkDay: number;
	teleworkMonthMax: number;
	teleworkYearMax: number;
	/** Valeur d'un repas pris au foyer, retenue comme frais sans justificatif */
	meal: number;
};

const FISCAL_YEARS: Record<string, FiscalYear> = {
	'2025': {
		scale: {
			'3': { a: 0.529, b: 0.316, c: 1065, e: 0.37 },
			'4': { a: 0.606, b: 0.34, c: 1330, e: 0.407 },
			'5': { a: 0.636, b: 0.357, c: 1395, e: 0.427 },
			'6': { a: 0.665, b: 0.374, c: 1457, e: 0.447 },
			'7': { a: 0.697, b: 0.394, c: 1515, e: 0.47 }
		},
		teleworkDay: 2.7,
		teleworkMonthMax: 59.4,
		teleworkYearMax: 626.4,
		meal: 5.45
	}
};

/** Valeurs de l'année ; à défaut les plus proches connues, signalées par `official: false`. */
export function fiscalYear(year: string): FiscalYear & { official: boolean; from: string } {
	const known = Object.keys(FISCAL_YEARS).sort();
	const from = FISCAL_YEARS[year] ? year : (known.filter((y) => y < year).at(-1) ?? known[0]);
	return { ...FISCAL_YEARS[from], official: from === year, from };
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const MAX_KM = 40;
export const ELECTRIC = 1.2;

/** Montant qui peut changer une fois en cours d'année. */
export type Tier = { amount: number; later: { month: number; amount: number } | null };
export const tierAt = (t: Tier, month: number) => (t.later && month >= t.later.month ? t.later.amount : t.amount);

/** Repas déduits : aucun ; au forfait ; seulement ceux payés avec justificatif (cantine comprise) ; justificatifs et forfait les autres jours. */
export const MEAL_MODES = ['none', 'flat', 'receipts', 'mixed'] as const;
export type MealMode = (typeof MEAL_MODES)[number];
export const MEAL_MODE_LABELS: Record<MealMode, string> = {
	none: 'Ne pas déduire de repas',
	flat: 'Au forfait, sans justificatif',
	receipts: 'Avec justificatifs seulement',
	mixed: 'Avec justificatifs, au forfait les autres jours'
};

/**
 * Frais supplémentaires d'un repas, moins la part de l'employeur dans le ticket.
 * Avec justificatif : prix payé moins la valeur d'un repas au foyer ; sinon, cette valeur.
 */
export const mealExpense = (price: number | null, meal: number, employer: number) => round2(Math.max(0, (price === null ? meal : price - meal) - employer));

export type FiscalParams = {
	power: Power;
	electric: boolean;
	declarant: 1 | 2;
	/** Distance réelle retenue au-delà de 40 km par trajet (à justifier) */
	over40: boolean;
	justification: string;
	/** Lieux dont les trajets ne sont pas déduits (remboursés par l'employeur…) */
	excluded: number[];
	/** Participation de l'employeur : par aller-retour, par ticket restaurant */
	transport: Tier;
	ticket: Tier;
	/** Part du salarié par ticket : pour information, n'entre pas dans le calcul */
	ticketOwn: Tier;
	/** L'employeur verse une allocation de télétravail : rien à déduire */
	teleworkPaid: boolean;
	mealMode: MealMode;
	/** Valeurs corrigées à la main ; null = celles de l'année */
	teleworkDay: number | null;
	meal: number | null;
	name: string;
	vehicle: string;
	annex: boolean;
};

export const DEFAULT_PARAMS: FiscalParams = {
	power: '5', electric: false, declarant: 1, over40: false, justification: '', excluded: [],
	transport: { amount: 0, later: null }, ticket: { amount: 0, later: null }, ticketOwn: { amount: 0, later: null },
	teleworkPaid: false, mealMode: 'none', teleworkDay: null, meal: null, name: '', vehicle: '', annex: true
};

/** Prix du ticket (employeur + salarié) et repas déductible ce jour-là, à chaque changement de l'année. */
export function ticketSteps(params: FiscalParams, meal: number) {
	const from = [...new Set([1, params.ticket.later?.month ?? 1, params.ticketOwn.later?.month ?? 1])].sort((a, b) => a - b);
	return from.map((month) => {
		const employer = tierAt(params.ticket, month);
		const own = tierAt(params.ticketOwn, month);
		return { month, employer, own, price: round2(employer + own), deductible: mealExpense(null, meal, employer) };
	});
}


export function mileage(km: number, scale: Scale, electric: boolean) {
	const base = km <= 5000 ? km * scale.a : km <= 20000 ? km * scale.b + scale.c : km * scale.e;
	return round2(base * (electric ? ELECTRIC : 1));
}

const fr = (n: number, digits = 0) => n.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: 3 });
export function mileageFormula(km: number, scale: Scale, electric: boolean) {
	const base = km <= 5000 ? `${fr(km)} km × ${fr(scale.a, 3)}` : km <= 20000 ? `${fr(km)} km × ${fr(scale.b, 3)} + ${fr(scale.c)}` : `${fr(km)} km × ${fr(scale.e, 3)}`;
	return electric ? `(${base}) × 1,2` : base;
}

export type FiscalMonth = {
	month: number;
	worked: number;
	onSite: number;
	remote: number;
	/** Jours sur place sans ticket restaurant */
	noVoucher: number;
	trips: number;
	km: number;
	transport: number;
	telework: number;
	meals: number;
	/** Repas avec justificatif : nombre et part dans les frais de repas */
	receipts: number;
	mealsReceipts: number;
	vouchers: number;
	ticket: number;
	ticketOwn: number;
};
export type FiscalDay = { date: string; place: string; remote: boolean; kmReal: number; km: number; voucher: boolean; excluded: boolean; mealPrice: number | null; meal: number };

export function fiscalReport(year: string, days: DayView[], params: FiscalParams) {
	const rates = fiscalYear(year);
	const teleworkDay = params.teleworkDay ?? rates.teleworkDay;
	const meal = params.meal ?? rates.meal;
	const leg = (km: number) => (params.over40 ? km : Math.min(km, MAX_KM));
	const months: FiscalMonth[] = Array.from({ length: 12 }, (_, i) => ({
		month: i + 1, worked: 0, onSite: 0, remote: 0, noVoucher: 0, trips: 0, km: 0, transport: 0, telework: 0, meals: 0, receipts: 0, mealsReceipts: 0, vouchers: 0, ticket: 0, ticketOwn: 0
	}));
	const detail: FiscalDay[] = [];
	let longest = 0;
	let kmUncapped = 0;

	for (const d of days) {
		if (!d.place || d.minutes === 0) continue;
		const month = Number(d.date.slice(5, 7));
		const m = months[month - 1];
		const excluded = !d.place.remote && params.excluded.includes(d.place.id);
		const km = excluded ? 0 : leg(d.kmOut) + leg(d.kmBack);
		let expense = 0;
		let price: number | null = null;
		m.worked++;
		if (d.place.remote) m.remote++;
		else {
			m.onSite++;
			if (!d.voucher) m.noVoucher++;
			if (params.mealMode !== 'flat' && params.mealMode !== 'none' && !excluded) price = d.mealPrice;
			if (!excluded && (price !== null || params.mealMode === 'flat' || params.mealMode === 'mixed')) expense = mealExpense(price, meal, d.voucher ? tierAt(params.ticket, month) : 0);
			m.meals += expense;
			if (price !== null) {
				m.receipts++;
				m.mealsReceipts += expense;
			}
		}
		if (d.voucher) {
			m.vouchers++;
			m.ticket += tierAt(params.ticket, month);
			m.ticketOwn += tierAt(params.ticketOwn, month);
		}
		if (!excluded) {
			m.trips += d.trips;
			m.km += km;
			m.transport += d.trips * tierAt(params.transport, month);
			kmUncapped += d.kmOut + d.kmBack;
			longest = Math.max(longest, d.kmOut, d.kmBack);
		}
		detail.push({ date: d.date, place: d.place.name, remote: d.place.remote, kmReal: d.kmOut + d.kmBack, km, voucher: d.voucher, excluded, mealPrice: price, meal: expense });
	}
	for (const m of months) {
		m.telework = params.teleworkPaid ? 0 : round2(Math.min(m.remote * teleworkDay, rates.teleworkMonthMax));
		m.km = round2(m.km);
		m.transport = round2(m.transport);
		m.meals = round2(m.meals);
		m.mealsReceipts = round2(m.mealsReceipts);
		m.ticket = round2(m.ticket);
		m.ticketOwn = round2(m.ticketOwn);
	}
	const sum = (key: Exclude<keyof FiscalMonth, 'month'>) => round2(months.reduce((s, m) => s + m[key], 0));
	const total = {
		worked: sum('worked'), onSite: sum('onSite'), remote: sum('remote'), noVoucher: sum('noVoucher'), trips: sum('trips'), km: sum('km'),
		transport: sum('transport'), telework: Math.min(sum('telework'), rates.teleworkYearMax), meals: sum('meals'), receipts: sum('receipts'), mealsReceipts: sum('mealsReceipts'), vouchers: sum('vouchers'), ticket: sum('ticket'), ticketOwn: sum('ticketOwn')
	};
	const scale = rates.scale[params.power];
	const mileageAmount = mileage(total.km, scale, params.electric);
	const [incomeBox, expensesBox] = params.declarant === 1 ? ['1AJ', '1AK'] : ['1BJ', '1BK'];
	return {
		year, rates, teleworkDay, meal, months, total, detail,
		mileage: mileageAmount,
		formula: total.km > 0 ? mileageFormula(total.km, scale, params.electric) : 'aucun kilomètre retenu',
		/** Trajet le plus long retenu, et kilomètres perdus par la limite de 40 km */
		longest,
		kmLost: params.over40 ? 0 : round2(kmUncapped - total.km),
		/** Montants à reporter, à l'euro le plus proche */
		expenses: Math.round(round2(mileageAmount + total.telework + total.meals)),
		income: Math.round(total.transport),
		incomeBox, expensesBox
	};
}
export type FiscalReport = ReturnType<typeof fiscalReport>;
