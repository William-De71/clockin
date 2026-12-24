// Soldes de congés et d'heures : réglages et calculs sur les journées saisies.
import { eq } from 'drizzle-orm';
import { countLeave, DEFAULT_BALANCES, gap, LEAVE_KINDS, leavePeriod, rightsFor, trackingStart, type Balances, type LeaveKind } from '#lib/balance.ts';
import { isMissing } from '#lib/calc.ts';
import { addDays, todayISO } from '#lib/format.ts';
import { db } from './db/index.ts';
import { settings } from './db/schema.ts';
import { getDays } from './days.ts';

const KEY = 'balances';

export function getBalances(): Balances {
	const row = db.select().from(settings).where(eq(settings.key, KEY)).get();
	return row ? { ...DEFAULT_BALANCES, ...(JSON.parse(row.value) as Partial<Balances>) } : DEFAULT_BALANCES;
}

export function saveBalances(balances: Balances) {
	const value = JSON.stringify(balances);
	db.insert(settings).values({ key: KEY, value }).onConflictDoUpdate({ target: settings.key, set: { value } }).run();
}

/** Droits, jours pris et restants ; `rights: null` tant que rien n'est réglé. */
export function leaveBalance(kind: LeaveKind, b: Balances, offset = 0) {
	const today = todayISO();
	const period = leavePeriod(kind, b, today, offset);
	const rights = rightsFor(kind, period.key, b);
	const used = countLeave(getDays(addDays(period.from, -7), period.to), kind, period.from, today, b.saturdays);
	return { kind, ...period, rights, ...used, left: rights ? rights.allowance + rights.carry - used.taken - used.planned : null };
}

/** Compteur d'heures depuis le début du suivi ; null s'il n'est pas réglé. */
export function hoursBalance(b: Balances) {
	const from = trackingStart(b);
	if (!from) return null;
	const today = todayISO();
	const days = from <= today ? getDays(from, today) : [];
	return { from, minutes: b.opening + (gap(days, b, today) ?? 0), missing: days.filter((d) => d.date < today && isMissing(d, from, today)).length };
}

/** Résumé de l'accueil : seulement ce qui est réglé. */
export function balanceSummary() {
	const b = getBalances();
	return { leave: LEAVE_KINDS.map((k) => leaveBalance(k, b)).filter((l) => l.rights && (l.rights.allowance || l.rights.carry || l.taken || l.planned)), hours: hoursBalance(b) };
}
