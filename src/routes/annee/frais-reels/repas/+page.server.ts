import { fail } from '@sveltejs/kit';
import { tierAt } from '#lib/fiscal.ts';
import { formatDate, parseYear } from '#lib/format.ts';
import { getDays, saveMealPrices } from '#lib/server/days.ts';
import { getFiscalReport } from '#lib/server/fiscal.ts';
import { FormError, mealPrice } from '#lib/server/forms.ts';
import type { Actions, PageServerLoad } from './$types';

/** Jours sur place dont le repas peut être déduit. */
function mealDays(year: string) {
	const { params, report } = getFiscalReport(year);
	const days = getDays(`${year}-01-01`, `${year}-12-31`)
		.filter((d) => d.place && d.minutes > 0 && !d.place.remote && !params.excluded.includes(d.place.id))
		.map((d) => ({ date: d.date, place: d.place!.name, price: d.mealPrice, voucher: d.voucher, employer: d.voucher ? tierAt(params.ticket, Number(d.date.slice(5, 7))) : 0 }));
	return { days, meal: report.meal, mode: params.mealMode };
}

export const load: PageServerLoad = ({ url }) => {
	const year = parseYear(url.searchParams.get('annee'));
	return { year, ...mealDays(year) };
};

export const actions: Actions = {
	default: async ({ request, url }) => {
		const data = await request.formData();
		try {
			const { days } = mealDays(parseYear(url.searchParams.get('annee')));
			saveMealPrices(days.filter((d) => data.has(d.date)).map(({ date }) => ({ date, mealPrice: mealPrice(data, date, `Repas du ${formatDate(date)}`) })));
			return { saved: true };
		} catch (e) {
			if (e instanceof FormError) return fail(400, { error: { field: e.field, message: e.message } });
			throw e;
		}
	}
};
