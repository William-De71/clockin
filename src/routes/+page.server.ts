import { fail } from '@sveltejs/kit';
import { DEFAULT_RULES } from '#lib/calc.ts';
import { addDays, mondayOf, todayISO, toTime } from '#lib/format.ts';
import { applyPunch, canPunch, MOMENT_LABELS, MOMENTS } from '#lib/punch.ts';
import { balanceSummary } from '#lib/server/balances.ts';
import { getDay, getDays, getMonth, missingDays, saveDay, suggestPlace } from '#lib/server/days.ts';
import { FormError, intId, oneOf, str } from '#lib/server/forms.ts';
import { activePlaces, getPlace, listPlaces } from '#lib/server/places.ts';
import { getRules } from '#lib/server/rules.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const today = todayISO();
	const day = getDay(today);
	const monday = mondayOf(today);
	return {
		today,
		day,
		places: listPlaces().filter((p) => !p.archived || p.id === day.placeId),
		suggested: day.placeId ? null : suggestPlace(today),
		ready: activePlaces().length > 0,
		rules: getRules(),
		week: getDays(monday, addDays(monday, 6)),
		month: getMonth(today.slice(0, 7)).total,
		balances: balanceSummary(),
		missing: missingDays()
	};
};

export const actions: Actions = {
	/** Note l'heure actuelle du serveur pour un moment de la journée. */
	pointer: async ({ request }) => {
		const data = await request.formData();
		const day = getDay(todayISO());
		const rules = getRules();
		const d = new Date();
		const now = d.getHours() * 60 + d.getMinutes();
		try {
			const moment = oneOf(data, 'moment', MOMENTS, 'Pointage');
			const placeId = day.placeId ?? intId(str(data, 'place'));
			if (day.status) throw new FormError('moment', 'Cette journée a déjà un statut : change-la dans la saisie.');
			if (!placeId || !getPlace(placeId)) throw new FormError('moment', 'Choisis d’abord un lieu de travail.');
			if (!canPunch(day, moment)) throw new FormError('moment', `${MOMENT_LABELS[moment].label} est déjà passé : corrige l’heure dans la saisie.`);
			if (MOMENTS.some((m) => day[m] !== null && day[m] > now)) throw new FormError('moment', 'Une heure notée aujourd’hui est après l’heure actuelle : corrige-la dans la saisie.');
			const usual = Object.fromEntries(MOMENTS.map((m) => [m, rules[m] ?? DEFAULT_RULES[m]!])) as Record<(typeof MOMENTS)[number], number>;
			const { hours, guessed } = applyPunch(day, moment, now, rules.punches, usual);
			saveDay({ date: day.date, placeId, status: null, overrideMinutes: day.overrideMinutes, note: day.note, ...hours });
			const forgotten = guessed.map((m) => `${MOMENT_LABELS[m].label.toLowerCase()} ${toTime(hours[m])}`).join(', ');
			return { punched: `Pointé à ${toTime(now)}.${forgotten ? ` Non pointé, horaire habituel noté : ${forgotten}. Corrige-le plus bas si besoin.` : ''}` };
		} catch (e) {
			if (e instanceof FormError) return fail(400, { punchError: e.message });
			throw e;
		}
	}
};
