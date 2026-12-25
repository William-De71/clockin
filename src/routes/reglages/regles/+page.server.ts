import { fail } from '@sveltejs/kit';
import { MOMENTS } from '#lib/punch.ts';
import { bool, FormError, time, usualDay } from '#lib/server/forms.ts';
import { activePlaces } from '#lib/server/places.ts';
import { getRules, saveRules } from '#lib/server/rules.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ rules: getRules(), places: activePlaces() });

export const actions: Actions = {
	default: async ({ request }) => {
		const data = await request.formData();
		try {
			const hours = usualDay(data);
			if (!hours) throw new FormError('hours', 'Indique quatre heures dans l’ordre de la journée.');
			const voucherMinutes = time(data, 'voucher', 'Seuil');
			if (voucherMinutes === null) throw new FormError('voucher', 'Le seuil est obligatoire.');
			const punches = MOMENTS.filter((m) => data.getAll('punch').includes(m));
			if (!punches.length) throw new FormError('punch', 'Garde au moins un pointage.');
			saveRules({ ...hours, punches, voucherMinutes, weekendCounts: bool(data, 'weekendCounts') });
			return { saved: true };
		} catch (e) {
			if (e instanceof FormError) return fail(400, { error: { field: e.field, message: e.message } });
			throw e;
		}
	}
};
