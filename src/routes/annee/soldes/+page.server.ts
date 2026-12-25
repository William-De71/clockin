import { fail } from '@sveltejs/kit';
import { LEAVE_KINDS, LEAVE_LABELS, leavePeriod, type Balances } from '#lib/balance.ts';
import { isDate, todayISO } from '#lib/format.ts';
import { getBalances, hoursBalance, leaveBalance, saveBalances } from '#lib/server/balances.ts';
import { amount, bool, duration, FormError, str } from '#lib/server/forms.ts';
import type { Actions, PageServerLoad } from './$types';

/** Décalage par rapport à la période en cours : -1 = la précédente */
const offsetOf = (url: URL) => {
	const n = Number(url.searchParams.get('periode') ?? 0);
	return Number.isInteger(n) && Math.abs(n) <= 20 ? n : 0;
};

export const load: PageServerLoad = ({ url }) => {
	const offset = offsetOf(url);
	const b = getBalances();
	return {
		offset,
		balances: b,
		today: todayISO(),
		leave: LEAVE_KINDS.map((kind) => ({ ...leaveBalance(kind, b, offset), previous: leaveBalance(kind, b, offset - 1).left })),
		hours: hoursBalance(b)
	};
};

const save = (section: 'conges' | 'heures', read: (data: FormData, b: Balances, url: URL) => Balances) =>
	(async ({ request, url }) => {
		try {
			saveBalances(read(await request.formData(), getBalances(), url));
			return { section, saved: true };
		} catch (e) {
			if (e instanceof FormError) return fail(400, { section, error: { field: e.field, message: e.message } });
			throw e;
		}
	}) satisfies Actions[string];

export const actions: Actions = {
	conges: save('conges', (data, b, url) => {
		const next: Balances = { ...b, startMonth: { ...b.startMonth }, rights: { ...b.rights }, saturdays: bool(data, 'saturdays') };
		for (const kind of LEAVE_KINDS) {
			const month = Number(str(data, `${kind}Start`));
			if (!(Number.isInteger(month) && month >= 1 && month <= 12)) throw new FormError(`${kind}Start`, 'Mois invalide.');
			next.startMonth[kind] = month;
			const { key } = leavePeriod(kind, next, todayISO(), offsetOf(url));
			const allowance = amount(data, `${kind}Allowance`, `Droits, ${LEAVE_LABELS[kind]}`);
			const carry = amount(data, `${kind}Carry`, `Report, ${LEAVE_LABELS[kind]}`) ?? 0;
			if (allowance === null) delete next.rights[key];
			else next.rights[key] = { allowance, carry };
		}
		return next;
	}),
	heures: save('heures', (data, b) => {
		const from = data.getAll('from').map(String);
		const minutes = data.getAll('daily').map(String);
		const weekly: Balances['weekly'] = [];
		for (const [i, text] of minutes.entries()) {
			if (!text.trim()) continue; // durée effacée : ligne retirée
			const one = new FormData();
			one.set('daily', text);
			const value = duration(one, 'daily', 'Temps de travail par jour')!;
			if (value < 1 || value > 1440) throw new FormError('daily', 'Temps de travail par jour : durée invalide (ex. 7:00).');
			if (!isDate(from[i] ?? '')) throw new FormError('daily', 'Indique la date de début de chaque durée.');
			if (weekly.some((w) => w.from === from[i])) throw new FormError('daily', 'Deux durées commencent le même jour.');
			// Une semaine qui ne se divise pas par cinq est affichée arrondie : la garder si rien ne change
			const same = b.weekly.find((w) => w.from === from[i] && Math.round(w.minutes / 5) === value);
			weekly.push({ from: from[i], minutes: same?.minutes ?? value * 5 });
		}
		return { ...b, weekly: weekly.sort((x, y) => x.from.localeCompare(y.from)), opening: duration(data, 'opening', 'Compteur au départ', true) ?? 0 };
	})
};
