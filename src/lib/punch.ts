// Pointage : note l'heure d'un des quatre moments de la journée. Les moments que
// l'on ne pointe pas (réglage) prennent l'horaire habituel ; un moment oublié
// aussi, mais il est signalé pour être corrigé.
import type { Hours } from './calc.ts';

export const MOMENTS = ['amStart', 'amEnd', 'pmStart', 'pmEnd'] as const;
export type Moment = (typeof MOMENTS)[number];
export const MOMENT_LABELS: Record<Moment, { label: string; hint: string }> = {
	amStart: { label: 'Matin', hint: 'j’arrive' },
	amEnd: { label: 'Midi', hint: 'je vais manger' },
	pmStart: { label: 'Après manger', hint: 'je reprends' },
	pmEnd: { label: 'Soir', hint: 'je pars' }
};

const lastIndex = (h: Hours) => MOMENTS.findLastIndex((m) => h[m] !== null);

/** On ne pointe que dans l'ordre : rien avant la dernière heure déjà notée. */
export const canPunch = (h: Hours, moment: Moment) => MOMENTS.indexOf(moment) > lastIndex(h);
export const nextMoment = (h: Hours, punches: readonly Moment[]) => MOMENTS.find((m) => punches.includes(m) && canPunch(h, m)) ?? null;

type Usual = { [K in Moment]: number };

/** Nouvelles heures, et moments oubliés remplis avec l'horaire habituel. */
export function applyPunch(hours: Hours, moment: Moment, now: number, punches: readonly Moment[], usual: Usual) {
	const h: Hours = { amStart: hours.amStart, amEnd: hours.amEnd, pmStart: hours.pmStart, pmEnd: hours.pmEnd };
	const guessed: Moment[] = [];
	const fill = (m: Moment, min: number) => {
		h[m] = Math.max(min, Math.min(now, usual[m]));
		if (punches.includes(m)) guessed.push(m);
	};

	if (moment === 'amStart' && now >= usual.amEnd) moment = 'pmStart'; // journée commencée l'après-midi
	else if (moment !== 'amStart' && h.amStart === null && h.pmStart === null && moment !== 'pmStart') fill('amStart', 0);

	if (moment === 'pmStart' && h.amStart !== null && h.amEnd === null) fill('amEnd', h.amStart);
	if (moment === 'pmEnd' && h.pmStart === null) {
		if (h.amEnd === null && now <= usual.pmStart) {
			// Parti avant l'après-midi : le départ termine la matinée
			if (now > usual.amEnd) fill('amEnd', h.amStart!);
			else h.amEnd = now;
			return { hours: h, guessed };
		}
		if (h.amEnd === null) fill('amEnd', h.amStart!);
		fill('pmStart', h.amEnd!);
	}
	h[moment] = now;

	// Plus rien à pointer ensuite : la fin de journée prend l'horaire habituel
	const i = MOMENTS.indexOf(moment);
	if (!punches.some((p) => MOMENTS.indexOf(p) > i)) {
		let last = now;
		for (const m of MOMENTS.slice(i + 1)) {
			if (usual[m] < last) break;
			last = h[m] = usual[m];
		}
	}
	return { hours: h, guessed };
}
