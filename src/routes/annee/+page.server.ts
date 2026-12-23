import { parseYear } from '#lib/format.ts';
import { getYear } from '#lib/server/days.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const year = parseYear(url.searchParams.get('annee'));
	return { year, ...getYear(year) };
};
