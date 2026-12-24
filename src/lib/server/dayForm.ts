// Lecture et vérification du formulaire d'une journée (ou d'une période).
import { span, type DayEntry } from '#lib/calc.ts';
import { HALF_STATUSES, STATUSES, type HalfStatus, type Status } from '#lib/constants.ts';
import { FormError, intId, mealPrice, str, time } from './forms.ts';
import { getPlace } from './places.ts';

export function readDay(data: FormData): Omit<DayEntry, 'date'> {
	const choice = str(data, 'choice'); // « lieu:3 » ou « statut:conges »
	const note = str(data, 'note').slice(0, 500);
	const empty = { placeId: null, status: null, amStart: null, amEnd: null, pmStart: null, pmEnd: null, overrideMinutes: null, note, mealPrice: null, half: null };

	const [kind, value] = choice.split(':');
	if (kind === 'statut' && STATUSES.includes(value as Status)) return { ...empty, status: value as Status };

	const placeId = kind === 'lieu' ? intId(value) : null;
	if (!placeId || !getPlace(placeId)) throw new FormError('choice', 'Choisis un lieu de travail ou un statut.');

	const amStart = time(data, 'amStart', 'Début du matin');
	const amEnd = time(data, 'amEnd', 'Fin du matin');
	const pmStart = time(data, 'pmStart', 'Début de l’après-midi');
	const pmEnd = time(data, 'pmEnd', 'Fin de l’après-midi');
	const overrideMinutes = time(data, 'override', 'Durée');

	// Un début sans fin est permis (pointage en cours de journée), pas l'inverse
	if (amEnd !== null && amStart === null) throw new FormError('hours', 'Indique l’heure de début du matin.');
	if (pmEnd !== null && pmStart === null) throw new FormError('hours', 'Indique l’heure de début de l’après-midi.');
	if (span(amStart, amEnd) > 720 || span(pmStart, pmEnd) > 720) throw new FormError('hours', 'Une heure de fin est avant l’heure de début.');
	if (pmStart !== null && amStart !== null && pmStart < (amEnd ?? amStart)) throw new FormError('hours', 'L’après-midi commence avant la fin du matin.');

	const half = str(data, 'half') as HalfStatus;
	return { half: HALF_STATUSES.includes(half) ? half : null, placeId, status: null, amStart, amEnd, pmStart, pmEnd, overrideMinutes, note, ...(data.has('mealPrice') && { mealPrice: mealPrice(data, 'mealPrice') }) };
}
