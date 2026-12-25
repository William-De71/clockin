import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_RULES, summarize, usualHours, viewDay, type DayEntry, type Place } from '#lib/calc.ts';
import { addDays, lastDay, parseTime, weekNumber } from '#lib/format.ts';
import { easter, holidayName } from '#lib/holidays.ts';

const place = (p: Partial<Place>): Place => ({ id: 1, name: 'Bureau', color: '#000000', remote: false, fixedMinutes: null, kmOneWay: 20, stayOnSite: false, voucher: true, archived: false, ...p });
const entry = (e: Partial<DayEntry>): DayEntry => ({ date: '2026-01-05', placeId: 1, status: null, amStart: null, amEnd: null, pmStart: null, pmEnd: null, overrideMinutes: null, note: '', ...e });
const full = { amStart: parseTime('08:10'), amEnd: parseTime('12:00'), pmStart: parseTime('13:00'), pmEnd: parseTime('17:00') };
const view = (date: string, e: Partial<DayEntry>, p: Place, prev: number | null = null, next: number | null = null, rules = DEFAULT_RULES) => viewDay(date, entry({ date, ...e }), p, prev, next, rules);

test('journée au bureau : durée, ticket, aller-retour', () => {
	const d = view('2026-01-05', full, place({}));
	assert.deepEqual([d.minutes, d.voucher, d.kmOut + d.kmBack, d.trips], [470, true, 40, 1]);
});

test('télétravail : durée fixe, durée imposée, sans trajet', () => {
	const home = place({ remote: true, fixedMinutes: 450, kmOneWay: 0 });
	assert.deepEqual([view('2026-01-06', {}, home).minutes, view('2026-01-06', {}, home).trips], [450, 0]);
	const half = view('2026-01-09', { overrideMinutes: 240 }, home);
	assert.deepEqual([half.minutes, half.voucher], [240, false]);
});

test('ticket à partir de cinq heures pile', () => {
	assert.equal(view('2026-01-05', { overrideMinutes: 299 }, place({})).voucher, false);
	assert.equal(view('2026-01-05', { overrideMinutes: 300 }, place({})).voucher, true);
});

test('nuits sur place : un aller au début, un retour à la fin', () => {
	const away = place({ stayOnSite: true });
	const days = [view('2026-03-10', full, away, null, 1), view('2026-03-11', full, away, 1, 1), view('2026-03-12', full, away, 1, null)];
	assert.deepEqual(days.map((d) => [d.kmOut, d.kmBack]), [[20, 0], [0, 0], [0, 20]]);
	assert.equal(summarize(days).trips, 1);
});

test('week-end : ni ticket ni trajet, sauf réglage', () => {
	const off = view('2026-01-10', full, place({}));
	assert.deepEqual([off.minutes, off.voucher, off.trips], [470, false, 0]);
	const on = view('2026-01-10', full, place({}), null, null, { ...DEFAULT_RULES, weekendCounts: true });
	assert.deepEqual([on.voucher, on.trips], [true, 1]);
});

test('jour férié vide : retiré des jours théoriques', () => {
	const d = viewDay('2026-05-01', undefined, null, null, null, DEFAULT_RULES);
	assert.equal(d.effectiveStatus, 'ferie');
	assert.equal(summarize([d]).theoretical, 0);
	// … mais un férié travaillé reste un jour travaillé
	const worked = view('2026-07-14', full, place({}));
	assert.deepEqual([worked.effectiveStatus, summarize([worked]).theoretical], [null, 1]);
});

test('calendrier', () => {
	assert.deepEqual([easter(2024), easter(2025), easter(2026), easter(2027)], ['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28']);
	assert.equal(holidayName('2026-05-14'), 'Ascension');
	assert.equal(lastDay('2028-02'), '2028-02-29');
	assert.equal(addDays('2026-12-31', 1), '2027-01-01');
	assert.deepEqual([weekNumber('2026-01-01'), weekNumber('2026-12-31'), weekNumber('2027-01-03'), weekNumber('2027-01-04')], [1, 53, 53, 1]);
});

test('horaires habituels : ceux du lieu, sinon ceux des règles', () => {
	const own = { amStart: 510, amEnd: 750, pmStart: 810, pmEnd: 1050 };
	assert.deepEqual(usualHours(DEFAULT_RULES, place(own)), own);
	assert.equal(usualHours(DEFAULT_RULES, place({})).amStart, 480);
	assert.equal(usualHours(DEFAULT_RULES, null).pmEnd, 1020);
});
