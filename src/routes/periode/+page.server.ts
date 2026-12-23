import { fail } from '@sveltejs/kit';
import { addDays, todayISO } from '#lib/format.ts';
import { readDay } from '#lib/server/dayForm.ts';
import { fillPeriod } from '#lib/server/days.ts';
import { bool, date, FormError } from '#lib/server/forms.ts';
import { activePlaces } from '#lib/server/places.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ today: todayISO(), places: activePlaces() });

export const actions: Actions = {
	default: async ({ request }) => {
		const data = await request.formData();
		try {
			const from = date(data, 'from', 'Du', { required: true })!;
			const to = date(data, 'to', 'Au', { required: true })!;
			if (to < from) throw new FormError('to', 'La fin est avant le début.');
			if (to > addDays(from, 366)) throw new FormError('to', 'La période est limitée à un an.');
			return { done: { from, ...fillPeriod(from, to, readDay(data), bool(data, 'overwrite')) } };
		} catch (e) {
			if (e instanceof FormError) return fail(400, { error: { field: e.field, message: e.message } });
			throw e;
		}
	}
};
