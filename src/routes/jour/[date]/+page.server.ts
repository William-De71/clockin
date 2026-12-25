import { error, fail, redirect } from '@sveltejs/kit';
import { isDate, todayISO } from '#lib/format.ts';
import { recupInfo } from '#lib/server/balances.ts';
import { readDay } from '#lib/server/dayForm.ts';
import { deleteDay, getDay, saveDay } from '#lib/server/days.ts';
import { FormError, str } from '#lib/server/forms.ts';
import { listPlaces } from '#lib/server/places.ts';
import { getRules } from '#lib/server/rules.ts';
import type { Actions, PageServerLoad } from './$types';

const checked = (date: string) => (isDate(date) ? date : error(404, 'Date invalide'));
/** Page où revenir : l'accueil ou le mois du jour. */
const backTo = (value: string | null, date: string) => (value === '/' ? '/' : `/mois?mois=${date.slice(0, 7)}`);

export const load: PageServerLoad = ({ params, url }) => {
	if (params.date === 'aujourdhui') redirect(303, `/jour/${todayISO()}`);
	const date = checked(params.date);
	const day = getDay(date);
	return {
		day,
		places: listPlaces().filter((p) => !p.archived || p.id === day.placeId),
		rules: getRules(),
		recup: recupInfo(date),
		back: backTo(url.searchParams.get('retour'), date)
	};
};

export const actions: Actions = {
	enregistrer: async ({ params, request }) => {
		const date = checked(params.date);
		const data = await request.formData();
		try {
			saveDay({ date, ...readDay(data) });
		} catch (e) {
			if (e instanceof FormError) return fail(400, { error: { field: e.field, message: e.message } });
			throw e;
		}
		redirect(303, backTo(str(data, 'retour'), date));
	},
	effacer: async ({ params, request }) => {
		const date = checked(params.date);
		const data = await request.formData();
		deleteDay(date);
		redirect(303, backTo(str(data, 'retour'), date));
	}
};
