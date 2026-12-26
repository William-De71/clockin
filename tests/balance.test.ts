import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countLeave, countRecup, dayGap, DEFAULT_BALANCES, gap, leavePeriod, rightsFor, type Balances } from '#lib/balance.ts';
import { DEFAULT_RULES, summarize, viewDay, type DayEntry, type Place } from '#lib/calc.ts';
import { addDays } from '#lib/format.ts';

const office: Place = { id: 1, name: 'Bureau', color: '#000000', remote: false, fixedMinutes: 420, kmOneWay: 0, stayOnSite: false, voucher: false, archived: false };
const day = (date: string, e: Partial<DayEntry> | null = {}) =>
	viewDay(date, e ? { date, placeId: null, status: null, amStart: null, amEnd: null, pmStart: null, pmEnd: null, overrideMinutes: null, note: '', ...e } : undefined, e?.placeId ? office : null, null, null, DEFAULT_RULES);
const work = (date: string, minutes: number, e: Partial<DayEntry> = {}) => day(date, { placeId: 1, overrideMinutes: minutes, ...e });
/** Tous les jours de `from` à `to`, en congé du lundi au vendredi entre `a` et `b` */
const leave = (from: string, to: string, a: string, b: string) => {
	const out = [];
	for (let d = from; d <= to; d = addDays(d, 1)) out.push(d >= a && d <= b && ![0, 6].includes(new Date(d).getUTCDay()) ? day(d, { status: 'conges' }) : day(d, null));
	return out;
};
const b35: Balances = { ...DEFAULT_BALANCES, weekly: [{ from: '2026-01-05', minutes: 2100 }] };

test('congés : ouvrés, ouvrables, férié non décompté, à venir', () => {
	// Deux semaines du 4 au 15 mai 2026 : le 8 mai et l'Ascension (14) sont fériés
	const days = leave('2026-05-01', '2026-05-31', '2026-05-04', '2026-05-15');
	assert.deepEqual(countLeave(days, 'conges', '2026-05-01', '2026-05-31', false), { taken: 8, planned: 0 });
	assert.deepEqual(countLeave(days, 'conges', '2026-05-01', '2026-05-31', true), { taken: 10, planned: 0 });
	assert.deepEqual(countLeave(days, 'conges', '2026-05-01', '2026-05-10', false), { taken: 4, planned: 4 });
	assert.deepEqual(countLeave(days, 'rtt', '2026-05-01', '2026-05-31', false), { taken: 0, planned: 0 });
});

test('demi-journée : une moitié de congé, moitié de la durée prévue', () => {
	const d = work('2026-01-06', 210, { half: 'conges' });
	assert.equal(countLeave([d], 'conges', '2026-01-01', '2026-01-31', false).taken, 0.5);
	assert.deepEqual([summarize([d]).leave, dayGap(d, b35, '2026-01-31')], [0.5, 0]);
	assert.equal(dayGap(work('2026-01-06', 210, { half: 'recup' }), b35, '2026-01-31'), -210);
	assert.equal(day('2026-01-06', { placeId: 1, half: 'rtt' }).minutes, 210);
});

test('période de droits et report', () => {
	assert.deepEqual(leavePeriod('conges', DEFAULT_BALANCES, '2026-05-31'), { key: 'conges:2025-06', from: '2025-06-01', to: '2026-05-31' });
	assert.equal(leavePeriod('conges', DEFAULT_BALANCES, '2026-06-01').key, 'conges:2026-06');
	assert.equal(leavePeriod('rtt', DEFAULT_BALANCES, '2026-06-01', -1).to, '2025-12-31');
	const b = { ...DEFAULT_BALANCES, rights: { 'conges:2025-06': { allowance: 25, carry: 3 } } };
	assert.deepEqual([rightsFor('conges', 'conges:2026-06', b), rightsFor('conges', 'conges:2024-06', b), rightsFor('rtt', 'rtt:2026-01', b)], [{ allowance: 25, carry: 0 }, null, null]);
});

test('écart : jours travaillés, week-end, férié, absences, récupération', () => {
	const today = '2026-12-31';
	const g = (d: ReturnType<typeof day>) => dayGap(d, b35, today);
	assert.deepEqual([g(work('2026-01-05', 480)), g(work('2026-01-10', 120)), g(work('2026-05-01', 60))], [60, 120, 60]);
	assert.deepEqual([g(day('2026-01-06', { status: 'conges' })), g(day('2026-01-06', { status: 'maladie' })), g(day('2026-01-06', { status: 'recup' })), g(day('2026-05-01', null))], [0, 0, -420, 0]);
	// Pas saisi, ou avant le début du suivi : ne compte pas
	assert.deepEqual([g(day('2026-01-06', null)), g(work('2026-01-02', 480))], [null, null]);
	assert.equal(gap([work('2026-01-05', 480), work('2026-01-06', 390), day('2026-01-07', null)], b35, today), 30);
});

test('écart : la journée en cours attend la dernière heure', () => {
	const at = (e: Partial<DayEntry>) => dayGap(day('2026-01-06', { placeId: 1, ...e }), b35, '2026-01-06');
	assert.equal(at({ amStart: 480, amEnd: 720 }), null);
	assert.equal(at({ amStart: 480, amEnd: 720, pmStart: 780, pmEnd: 1020 }), 60);
	assert.equal(dayGap(work('2026-01-07', 480), b35, '2026-01-06'), null);
});

test('écart : changement de durée en cours d’année', () => {
	const b = { ...b35, weekly: [...b35.weekly, { from: '2026-07-01', minutes: 2340 }] };
	assert.deepEqual([dayGap(work('2026-06-30', 480), b, '2026-12-31'), dayGap(work('2026-07-01', 480), b, '2026-12-31')], [60, 12]);
});

test('récup d’heures : une journée ou une demie, prise ou prévue', () => {
	const days = [day('2026-01-06', { status: 'recup' }), work('2026-01-07', 210, { half: 'recup' }), day('2026-01-13', { status: 'recup' }), day('2026-05-01', { status: 'recup' }), day('2026-01-02', { status: 'recup' })];
	// Le 1er mai est férié, le 2 janvier précède le suivi
	assert.deepEqual(countRecup(days, b35, '2026-01-10'), { taken: 630, planned: 420 });
	assert.equal(gap(days, b35, '2026-01-10'), -630);
});

test('congés d’ancienneté : comptés à part, sans effet sur le compteur', () => {
	const days = [day('2026-01-06', { status: 'anciennete' }), work('2026-01-07', 210, { half: 'anciennete' })];
	assert.equal(countLeave(days, 'anciennete', '2026-01-01', '2026-01-31', false).taken, 1.5);
	assert.equal(countLeave(days, 'conges', '2026-01-01', '2026-01-31', true).taken, 0);
	assert.deepEqual([summarize(days).seniority, summarize(days).leave, gap(days, b35, '2026-01-31')], [1.5, 0, 0]);
});

test('férié : posé tout seul sur un télétravail sans horaires', () => {
	const home: Place = { ...office, remote: true, fixedMinutes: 462 };
	const at = (date: string, e: Partial<DayEntry> = {}) =>
		viewDay(date, { date, placeId: 1, status: null, amStart: null, amEnd: null, pmStart: null, pmEnd: null, overrideMinutes: null, note: '', ...e }, home, null, null, DEFAULT_RULES);
	const b = { ...DEFAULT_BALANCES, weekly: [{ from: '2026-01-01', minutes: 2310 }] };
	// Semaine du 9 novembre 2026, le mercredi 11 est l'Armistice
	const week = [450, null, null, 480, null].map((m, i) => at(addDays('2026-11-09', i), { overrideMinutes: m }));
	assert.deepEqual([week[2].effectiveStatus, week[2].placeId, week[2].minutes], ['ferie', null, 0]);
	const s = summarize(week);
	assert.deepEqual([s.minutes, s.theoretical, s.remote, gap(week, b, '2026-12-31')], [1854, 4, 4, 6]);
	// Vraiment travaillé : tout est en plus
	assert.equal(dayGap(at('2026-11-11', { amStart: 480, amEnd: 720 }), b, '2026-12-31'), 240);
});
