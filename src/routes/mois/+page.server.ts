import { parseMonth, todayISO } from '#lib/format.ts';
import { getMonth } from '#lib/server/days.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const month = parseMonth(url.searchParams.get('mois'));
	return { month, today: todayISO(), ...getMonth(month) };
};
