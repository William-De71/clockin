import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Hours } from '#lib/calc.ts';
import { parseTime, toTime } from '#lib/format.ts';
import { applyPunch, canPunch, MOMENTS, nextMoment, type Moment } from '#lib/punch.ts';

const usual = { amStart: 480, amEnd: 720, pmStart: 780, pmEnd: 1020 };
/** Pointe à la suite et rend « 08:05-12:00-13:00-17:00 » */
function run(punches: readonly Moment[], ...list: [Moment, string][]) {
	let hours: Hours = { amStart: null, amEnd: null, pmStart: null, pmEnd: null };
	let guessed: Moment[] = [];
	for (const [m, at] of list) ({ hours, guessed } = applyPunch(hours, m, parseTime(at)!, punches, usual));
	return [MOMENTS.map((m) => toTime(hours[m])).join('-'), guessed.join()];
}

test('quatre pointages : les heures notées, rien de deviné', () => {
	assert.deepEqual(run(MOMENTS, ['amStart', '08:05'], ['amEnd', '12:10'], ['pmStart', '13:02'], ['pmEnd', '17:30']), ['08:05-12:10-13:02-17:30', '']);
});

test('deux pointages : la pause habituelle est déduite', () => {
	const two = ['amStart', 'pmEnd'] as const;
	assert.deepEqual(run(two, ['amStart', '08:05']), ['08:05---', '']);
	assert.deepEqual(run(two, ['amStart', '08:05'], ['pmEnd', '17:30']), ['08:05-12:00-13:00-17:30', '']);
	assert.deepEqual(run(two, ['amStart', '08:05'], ['pmEnd', '11:30']), ['08:05-11:30--', '']);
	assert.deepEqual(run(two, ['amStart', '08:05'], ['pmEnd', '12:30']), ['08:05-12:00--', '']);
	assert.deepEqual(run(two, ['amStart', '13:30'], ['pmEnd', '17:30']), ['--13:30-17:30', '']);
});

test('un seul pointage : le reste prend l’horaire habituel', () => {
	assert.deepEqual(run(['amStart'], ['amStart', '08:20']), ['08:20-12:00-13:00-17:00', '']);
	assert.deepEqual(run(['pmEnd'], ['pmEnd', '18:00']), ['08:00-12:00-13:00-18:00', '']);
});

test('pointage oublié : horaire habituel, signalé', () => {
	assert.deepEqual(run(MOMENTS, ['amStart', '08:05'], ['pmEnd', '17:30']), ['08:05-12:00-13:00-17:30', 'amEnd,pmStart']);
	assert.deepEqual(run(MOMENTS, ['amEnd', '12:05']), ['08:00-12:05--', 'amStart']);
	assert.deepEqual(run(MOMENTS, ['pmStart', '13:05']), ['--13:05-', '']);
});

test('ordre des pointages', () => {
	const h = { amStart: 480, amEnd: null, pmStart: 780, pmEnd: null };
	assert.deepEqual([canPunch(h, 'amEnd'), nextMoment(h, MOMENTS)], [false, 'pmEnd']);
	assert.equal(nextMoment({ ...h, pmEnd: 1020 }, MOMENTS), null);
});
