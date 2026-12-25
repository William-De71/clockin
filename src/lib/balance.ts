// Soldes : congés, congés d'ancienneté et RTT par période de droits, heures en plus ou en moins par
// rapport à la durée de travail prévue.
import type { DayView } from './calc.ts';
import { addDays, shiftMonth } from './format.ts';

export const LEAVE_KINDS = ['conges', 'anciennete', 'rtt'] as const;
export type LeaveKind = (typeof LEAVE_KINDS)[number];
export const LEAVE_LABELS: Record<LeaveKind, string> = { conges: 'Congés', anciennete: 'Congés d’ancienneté', rtt: 'RTT' };

export type Balances = {
	/** Premier mois de la période de droits (6 = juin) */
	startMonth: Record<LeaveKind, number>;
	/** Congés comptés du lundi au samedi (30 par an) au lieu du lundi au vendredi (25) */
	saturdays: boolean;
	/** Droits par période, « conges:2026-06 » ; une période sans réglage reprend les droits de la précédente */
	rights: Record<string, { allowance: number; carry: number }>;
	/** Durée prévue par semaine, en minutes (cinq fois la journée), à partir de chaque date ; vide = pas de suivi */
	weekly: { from: string; minutes: number }[];
	/** Heures déjà en compteur au départ (négatif si dues) */
	opening: number;
};

export const DEFAULT_BALANCES: Balances = { startMonth: { conges: 6, anciennete: 6, rtt: 1 }, saturdays: false, rights: {}, weekly: [], opening: 0 };

// --- Congés et RTT

export function leavePeriod(kind: LeaveKind, b: Balances, today: string, offset = 0) {
	const start = b.startMonth[kind];
	const year = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < start ? 1 : 0) + offset;
	const month = `${year}-${String(start).padStart(2, '0')}`;
	return { key: `${kind}:${month}`, from: `${month}-01`, to: addDays(`${shiftMonth(month, 12)}-01`, -1) };
}

export function rightsFor(kind: LeaveKind, key: string, b: Balances) {
	if (b.rights[key]) return b.rights[key];
	const previous = Object.keys(b.rights).filter((k) => k.startsWith(`${kind}:`) && k < key).sort().at(-1);
	return previous ? { allowance: b.rights[previous].allowance, carry: 0 } : null;
}

/** Jours décomptés, jour par jour. `days` se suivent et commencent une semaine avant `from`. */
export function countLeave(days: DayView[], kind: LeaveKind, from: string, today: string, saturdays: boolean) {
	let taken = 0;
	let planned = 0;
	let friday = false; // le dernier jour ouvré était-il un jour de congé entier ?
	for (const d of days) {
		const off = d.holiday !== null || d.status === 'ferie';
		let n = 0;
		if (!d.weekend && !off) {
			n = d.status === kind ? 1 : d.half === kind ? 0.5 : 0;
			friday = d.status === kind;
		} else if (saturdays && kind === 'conges' && !off && !d.place && new Date(`${d.date}T00:00:00Z`).getUTCDay() === 6) {
			n = friday || d.status === kind ? 1 : 0;
		}
		if (d.date < from) continue;
		if (d.date <= today) taken += n;
		else planned += n;
	}
	return { taken, planned };
}

// --- Heures prévues et écart

const weeklyAt = (date: string, b: Balances) => b.weekly.filter((w) => w.from <= date).sort((x, y) => x.from.localeCompare(y.from)).at(-1)?.minutes ?? null;

/** Temps de travail d'une journée, en minutes ; null avant le début du suivi. */
export function dailyAt(date: string, b: Balances) {
	const weekly = weeklyAt(date, b);
	return weekly === null ? null : weekly / 5;
}

/** Journée finie : passée, ou celle d'aujourd'hui une fois la dernière heure notée. */
const closed = (d: DayView, today: string) =>
	d.date < today || (d.date === today && (d.pmEnd !== null || d.overrideMinutes !== null || (d.minutes > 0 && d.amStart === null && d.pmStart === null) || (!d.place && d.effectiveStatus !== null)));

/**
 * Écart d'une journée en minutes ; null si elle ne compte pas (à venir, en cours,
 * pas encore saisie, avant le début du suivi).
 * Congés, RTT, maladie, férié, absence et fermeture : rien n'est dû. Récup d'heures :
 * le temps de travail d'une journée est retiré du compteur.
 */
export function dayGap(d: DayView, b: Balances, today: string): number | null {
	const due = dailyAt(d.date, b);
	if (due === null || !closed(d, today)) return null;
	if (d.weekend || d.holiday) return d.minutes || d.place ? d.minutes : 0;
	if (d.place) return d.minutes === 0 ? null : d.minutes - (d.half && d.half !== 'recup' ? due / 2 : due);
	if (!d.effectiveStatus) return null;
	return d.effectiveStatus === 'recup' ? -due : 0;
}

/** Écart de plusieurs jours ; null si aucun n'est suivi. */
export function gap(days: DayView[], b: Balances, today: string): number | null {
	const gaps = days.map((d) => dayGap(d, b, today)).filter((g) => g !== null);
	return gaps.length ? Math.round(gaps.reduce((s, g) => s + g, 0)) : null;
}

/** Heures de récup posées, en minutes : prises jusqu'à aujourd'hui, et prévues ensuite. */
export function countRecup(days: DayView[], b: Balances, today: string) {
	let taken = 0;
	let planned = 0;
	for (const d of days) {
		const due = dailyAt(d.date, b);
		if (due === null || d.weekend || d.holiday) continue;
		const n = d.half === 'recup' ? due / 2 : d.status === 'recup' ? due : 0;
		if (d.date <= today) taken += n;
		else planned += n;
	}
	return { taken: Math.round(taken), planned: Math.round(planned) };
}

export const trackingStart = (b: Balances) => b.weekly.map((w) => w.from).sort()[0] ?? null;
