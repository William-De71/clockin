// Petits utilitaires de lecture des formulaires.
import { parseTime } from '#lib/format.ts';

export class FormError extends Error {
	constructor(
		public field: string,
		message: string
	) {
		super(message);
	}
}

export const str = (data: FormData, key: string) => String(data.get(key) ?? '').trim();

export function required(data: FormData, key: string, label: string) {
	const value = str(data, key);
	if (!value) throw new FormError(key, `${label} est obligatoire.`);
	return value;
}

/** Heure ou durée « HH:MM » en minutes ; null si le champ est vide. */
export function time(data: FormData, key: string, label: string) {
	const raw = str(data, key);
	if (!raw) return null;
	const minutes = parseTime(raw);
	if (minutes === null) throw new FormError(key, `${label} : heure invalide (ex. 08:10).`);
	return minutes;
}

/** Les quatre heures d'une journée habituelle ; null si tout est vide. */
export function usualDay(data: FormData) {
	const hours = {
		amStart: time(data, 'amStart', 'Début du matin'),
		amEnd: time(data, 'amEnd', 'Fin du matin'),
		pmStart: time(data, 'pmStart', 'Début de l’après-midi'),
		pmEnd: time(data, 'pmEnd', 'Fin de l’après-midi')
	};
	const order = Object.values(hours);
	if (order.every((v) => v === null)) return null;
	if (order.some((v, i) => v === null || (i > 0 && v < order[i - 1]!))) throw new FormError('hours', 'Indique quatre heures dans l’ordre de la journée.');
	return hours;
}

/** Durée « 35 », « 35:30 », « 35 h 30 » ou « 37,5 » en minutes, avec un signe si `signed` ; null si vide. */
export function duration(data: FormData, key: string, label: string, signed = false) {
	const raw = str(data, key).replace(/\s/g, '').replace('−', '-');
	if (!raw) return null;
	const m = /^([+-]?)(\d{1,4})(?:[:h](\d{2})?|[.,](\d{1,2}))?$/i.exec(raw);
	if (!m || Number(m[3] ?? 0) > 59 || (m[1] === '-' && !signed)) throw new FormError(key, `${label} : durée invalide (ex. 35:00).`);
	const minutes = Number(m[2]) * 60 + (m[4] ? Math.round(Number(`0.${m[4]}`) * 60) : Number(m[3] ?? 0));
	return m[1] === '-' ? -minutes : minutes;
}

/** Montant positif « 4,50 » ; null si le champ est vide. */
export function amount(data: FormData, key: string, label: string) {
	const raw = str(data, key).replace(/[\s€]/g, '').replace(',', '.');
	if (!raw) return null;
	if (!/^\d{1,5}(\.\d{1,3})?$/.test(raw)) throw new FormError(key, `${label} : montant invalide (ex. 4,50).`);
	return Number(raw);
}

/** Prix d'un repas ; zéro ou vide : pas de justificatif. */
export const mealPrice = (data: FormData, key: string, label = 'Repas payé') => amount(data, key, label) || null;

export function date(data: FormData, key: string, label: string, opts: { required?: boolean } = {}) {
	const value = str(data, key);
	if (!value) {
		if (opts.required) throw new FormError(key, `${label} est obligatoire.`);
		return null;
	}
	// Aller-retour par Date : rejette aussi les jours inexistants (31 février…)
	const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
	if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value)
		throw new FormError(key, `${label} : date invalide.`);
	return value;
}

export function oneOf<T extends string>(data: FormData, key: string, allowed: readonly T[], label: string): T {
	const value = str(data, key) as T;
	if (!allowed.includes(value)) throw new FormError(key, `${label} : valeur invalide.`);
	return value;
}

export const bool = (data: FormData, key: string) => data.get(key) === 'on' || data.get(key) === 'true';

export function color(data: FormData, key: string, fallback: string) {
	const value = str(data, key);
	return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

export function intId(value: string | undefined | null) {
	const n = Number(value);
	return Number.isInteger(n) && n > 0 ? n : null;
}
