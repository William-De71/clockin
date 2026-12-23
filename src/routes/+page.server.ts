import { getDay, getDays, getMonth, missingDays } from '#lib/server/days.ts';
import { activePlaces, listPlaces } from '#lib/server/places.ts';
import { getRules } from '#lib/server/rules.ts';
import { addDays, mondayOf, todayISO } from '#lib/format.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const today = todayISO();
	const day = getDay(today);
	const monday = mondayOf(today);
	return {
		today,
		day,
		places: listPlaces().filter((p) => !p.archived || p.id === day.placeId),
		ready: activePlaces().length > 0,
		rules: getRules(),
		week: getDays(monday, addDays(monday, 6)),
		month: getMonth(today.slice(0, 7)).total,
		missing: missingDays()
	};
};
