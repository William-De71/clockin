// Règles de calcul d'une journée, reprises du tableur d'origine :
//  - durée : matin + après-midi ; un lieu à durée fixe (télétravail) compte sa
//    durée si aucun horaire n'est saisi ; une durée saisie à la main l'emporte ;
//  - ticket restaurant : lieu qui y donne droit et durée au moins égale au seuil ;
//  - trajet : un aller et un retour par jour travaillé sur place. Sur un lieu où
//    l'on reste dormir, l'aller ne compte que le premier jour, le retour le dernier ;
//  - jour férié : posé tout seul si le jour est vide, ou en télétravail sans horaires ;
//  - ni ticket ni trajet le week-end, sauf réglage contraire.
// Utilisé par le serveur et, pour l'aperçu en direct, par le formulaire.
import type { HalfStatus, Status } from './constants.ts';
import { isWeekend } from './format.ts';
import { holidayName } from './holidays.ts';
import { MOMENTS, type Moment } from './punch.ts';

export type Hours = { amStart: number | null; amEnd: number | null; pmStart: number | null; pmEnd: number | null };

/** Les heures d'un lieu sont ses horaires habituels ; absentes, ceux des règles s'appliquent */
export type Place = Partial<Hours> & {
	id: number;
	name: string;
	color: string;
	remote: boolean;
	fixedMinutes: number | null;
	kmOneWay: number;
	stayOnSite: boolean;
	voucher: boolean;
	archived: boolean;
};

export type DayEntry = Hours & {
	date: string;
	placeId: number | null;
	status: Status | null;
	overrideMinutes: number | null;
	note: string;
	/** Repas payé, avec justificatif ; absent = inchangé à l'enregistrement */
	mealPrice?: number | null;
	/** Absence d'une demi-journée, l'autre étant travaillée */
	half?: HalfStatus | null;
};

export type Rules = Hours & { voucherMinutes: number; weekendCounts: boolean; /** Moments à pointer ; les autres prennent l'horaire habituel */ punches: Moment[] };

export const DEFAULT_RULES: Rules = { voucherMinutes: 300, weekendCounts: false, punches: [...MOMENTS], amStart: 480, amEnd: 720, pmStart: 780, pmEnd: 1020 };

/** Horaires habituels d'une journée : ceux du lieu s'il en a, sinon ceux des règles. */
export function usualHours(rules: Hours, place: Partial<Hours> | null | undefined): Record<Moment, number> {
	const from = place && MOMENTS.every((m) => place[m] != null) ? place : rules;
	return Object.fromEntries(MOMENTS.map((m) => [m, from[m] ?? DEFAULT_RULES[m]!])) as Record<Moment, number>;
}

/** Durée entre deux heures ; passe minuit si la fin est avant le début. */
export const span = (start: number | null, end: number | null) => (start === null || end === null ? 0 : (end - start + 1440) % 1440);

const hasHours = (h: Hours) => h.amStart !== null || h.amEnd !== null || h.pmStart !== null || h.pmEnd !== null;

export function dayMinutes(entry: Hours & { overrideMinutes: number | null; half?: HalfStatus | null }, place: Pick<Place, 'fixedMinutes'> | null) {
	if (!place) return 0;
	if (entry.overrideMinutes !== null) return entry.overrideMinutes;
	if (!hasHours(entry) && place.fixedMinutes !== null) return entry.half ? Math.round(place.fixedMinutes / 2) : place.fixedMinutes;
	return span(entry.amStart, entry.amEnd) + span(entry.pmStart, entry.pmEnd);
}

/** Télétravail noté un jour férié sans horaire ni durée imposée : la journée reste fériée. */
export const staysHoliday = (holiday: string | null, entry: Hours & { overrideMinutes: number | null }, place: Pick<Place, 'remote'> | null) =>
	holiday !== null && place !== null && place.remote && !hasHours(entry) && entry.overrideMinutes === null;

export type DayView = DayEntry & {
	mealPrice: number | null;
	half: HalfStatus | null;
	weekend: boolean;
	holiday: string | null;
	/** Statut saisi, ou « férié » quand un jour férié est resté vide */
	effectiveStatus: Status | null;
	place: Place | null;
	minutes: number;
	voucher: boolean;
	kmOut: number;
	kmBack: number;
	/** Allers-retours (0,5 pour un aller ou un retour seul) */
	trips: number;
	filled: boolean;
};

export function viewDay(
	date: string,
	entry: DayEntry | undefined,
	entered: Place | null,
	previousPlaceId: number | null,
	nextPlaceId: number | null,
	rules: Rules
): DayView {
	const weekend = isWeekend(date);
	const holiday = holidayName(date);
	const kept = entry !== undefined && staysHoliday(holiday, entry, entered);
	const place = kept ? null : entered;
	const minutes = entry ? dayMinutes(entry, place) : 0;
	const counts = place !== null && (!weekend || rules.weekendCounts);
	const travels = counts && place.kmOneWay > 0;
	const out = travels && !(place.stayOnSite && previousPlaceId === place.id);
	const back = travels && !(place.stayOnSite && nextPlaceId === place.id);
	return {
		date,
		placeId: kept ? null : (entry?.placeId ?? null),
		status: entry?.status ?? null,
		amStart: entry?.amStart ?? null,
		amEnd: entry?.amEnd ?? null,
		pmStart: entry?.pmStart ?? null,
		pmEnd: entry?.pmEnd ?? null,
		overrideMinutes: entry?.overrideMinutes ?? null,
		note: entry?.note ?? '',
		mealPrice: entry?.mealPrice ?? null,
		half: place ? (entry?.half ?? null) : null,
		weekend,
		holiday,
		effectiveStatus: entry?.status ?? (!place && holiday ? 'ferie' : null),
		place,
		minutes,
		voucher: counts && place.voucher && minutes >= rules.voucherMinutes,
		kmOut: out ? place.kmOneWay : 0,
		kmBack: back ? place.kmOneWay : 0,
		trips: (Number(out) + Number(back)) / 2,
		filled: Boolean(entry && (entry.placeId || entry.status))
	};
}

export type Summary = {
	theoretical: number;
	worked: number;
	remote: number;
	leave: number;
	seniority: number;
	rtt: number;
	recup: number;
	sick: number;
	absent: number;
	minutes: number;
	vouchers: number;
	trips: number;
	km: number;
};

export function summarize(days: DayView[]): Summary {
	const s: Summary = { theoretical: 0, worked: 0, remote: 0, leave: 0, seniority: 0, rtt: 0, recup: 0, sick: 0, absent: 0, minutes: 0, vouchers: 0, trips: 0, km: 0 };
	for (const d of days) {
		if (!d.weekend && d.effectiveStatus !== 'ferie') s.theoretical++;
		if (d.minutes > 0) s.worked++;
		if (d.place?.remote) s.remote++;
		const [off, part] = d.half ? [d.half, 0.5] : [d.status, 1];
		if (off === 'conges') s.leave += part;
		if (off === 'anciennete') s.seniority += part;
		if (off === 'rtt') s.rtt += part;
		if (off === 'recup') s.recup += part;
		if (off === 'maladie') s.sick += part;
		if (off === 'absent') s.absent += part;
		if (d.voucher) s.vouchers++;
		s.minutes += d.minutes;
		s.trips += d.trips;
		s.km += d.kmOut + d.kmBack;
	}
	return s;
}

/** Jour ouvré passé dont la saisie manque, ou lieu saisi sans aucune durée. */
export const isMissing = (d: DayView, since: string | null, today: string) =>
	since !== null && d.date >= since && d.date <= today && !d.effectiveStatus && (d.place ? d.minutes === 0 : !d.weekend);
