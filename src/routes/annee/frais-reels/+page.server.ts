import { fail } from '@sveltejs/kit';
import { fiscalYear, MEAL_MODES, POWERS, type FiscalParams, type Tier } from '#lib/fiscal.ts';
import { parseYear, todayISO } from '#lib/format.ts';
import { getFiscalReport, saveFiscalParams } from '#lib/server/fiscal.ts';
import { amount, bool, FormError, oneOf, str } from '#lib/server/forms.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const year = parseYear(url.searchParams.get('annee'));
	const { params, places, report } = getFiscalReport(year);
	const { detail, ...summary } = report;
	return { year, params, places, report: summary, days: detail.length, unfinished: year >= todayISO().slice(0, 4) };
};

function tier(data: FormData, key: string, label: string): Tier {
	const later = amount(data, `${key}Later`, label);
	const month = Number(str(data, `${key}Month`));
	if (later !== null && !(Number.isInteger(month) && month >= 2 && month <= 12)) throw new FormError(key, `${label} : choisis le mois du changement.`);
	return { amount: amount(data, key, label) ?? 0, later: later === null ? null : { month, amount: later } };
}

/** null quand la valeur est celle de l'année : une correction du barème s'appliquera. */
function corrected(data: FormData, key: string, label: string, official: number) {
	const value = amount(data, key, label);
	return value === null || value === official ? null : value;
}

export const actions: Actions = {
	default: async ({ request, url }) => {
		const year = parseYear(url.searchParams.get('annee'));
		const data = await request.formData();
		const rates = fiscalYear(year);
		try {
			const kept = new Set(data.getAll('place').map(Number));
			const params: FiscalParams = {
				power: oneOf(data, 'power', POWERS, 'Puissance'),
				electric: bool(data, 'electric'),
				declarant: str(data, 'declarant') === '2' ? 2 : 1,
				over40: bool(data, 'over40'),
				justification: str(data, 'justification').slice(0, 2000),
				excluded: data.getAll('listed').map(Number).filter((id) => Number.isInteger(id) && !kept.has(id)),
				transport: tier(data, 'transport', 'Participation au transport'),
				ticket: tier(data, 'ticket', 'Part employeur du ticket'),
				ticketOwn: tier(data, 'ticketOwn', 'Ta part du ticket'),
				teleworkPaid: bool(data, 'teleworkPaid'),
				mealMode: oneOf(data, 'mealMode', MEAL_MODES, 'Repas'),
				teleworkDay: corrected(data, 'teleworkDay', 'Forfait télétravail', rates.teleworkDay),
				meal: corrected(data, 'meal', 'Valeur du repas', rates.meal),
				name: str(data, 'name').slice(0, 80),
				vehicle: str(data, 'vehicle').slice(0, 80),
				annex: bool(data, 'annex')
			};
			saveFiscalParams(year, params);
			return { saved: true };
		} catch (e) {
			if (e instanceof FormError) return fail(400, { error: { field: e.field, message: e.message } });
			throw e;
		}
	}
};
