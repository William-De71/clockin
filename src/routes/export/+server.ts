// Export CSV, une ligne par jour : ?mois=2026-05 ou ?annee=2026.
import { STATUS_LABELS } from '#lib/constants.ts';
import { lastDay, parseMonth, parseYear, toTime } from '#lib/format.ts';
import { csvDate, csvHours, csvResponse, toCsv } from '#lib/server/csv.ts';
import { getDays } from '#lib/server/days.ts';
import type { RequestHandler } from './$types';

const km = (n: number) => String(n).replace('.', ',');

export const GET: RequestHandler = ({ url }) => {
	const month = url.searchParams.has('mois') ? parseMonth(url.searchParams.get('mois')) : null;
	const year = parseYear(url.searchParams.get('annee'));
	const days = month ? getDays(`${month}-01`, lastDay(month)) : getDays(`${year}-01-01`, `${year}-12-31`);
	const body = toCsv(
		['Date', 'Lieu', 'Statut', 'Matin début', 'Matin fin', 'Après-midi début', 'Après-midi fin', 'Total', 'Total décimal', 'Ticket restaurant', 'Km aller', 'Km retour', 'Note', 'Repas payé', 'Demi-journée'],
		days.map((d) => [
			csvDate(d.date), d.place?.name, d.effectiveStatus ? STATUS_LABELS[d.effectiveStatus] : '',
			toTime(d.amStart), toTime(d.amEnd), toTime(d.pmStart), toTime(d.pmEnd),
			toTime(d.minutes), csvHours(d.minutes), d.voucher ? 1 : 0, km(d.kmOut), km(d.kmBack), d.note, d.mealPrice === null ? '' : km(d.mealPrice), d.half ? STATUS_LABELS[d.half] : ''
		])
	);
	return csvResponse(`heures-${month ?? year}.csv`, body);
};
