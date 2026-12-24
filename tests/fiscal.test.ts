import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_RULES, viewDay, type DayView, type Place } from '#lib/calc.ts';
import { DEFAULT_PARAMS, fiscalReport, fiscalYear, mileage, ticketSteps, type FiscalParams } from '#lib/fiscal.ts';

const place = (p: Partial<Place>): Place => ({ id: 1, name: 'Bureau', color: '#000000', remote: false, fixedMinutes: 420, kmOneWay: 50, stayOnSite: false, voucher: true, archived: false, ...p });
const day = (date: string, p: Place): DayView =>
	viewDay(date, { date, placeId: p.id, status: null, amStart: null, amEnd: null, pmStart: null, pmEnd: null, overrideMinutes: null, note: '' }, p, null, null, DEFAULT_RULES);
const office = place({});
const home = place({ id: 2, name: 'Maison', remote: true, kmOneWay: 0 });
const report = (days: DayView[], params: Partial<FiscalParams> = {}) => fiscalReport('2025', days, { ...DEFAULT_PARAMS, ...params });

test('barème kilométrique : trois tranches, électrique', () => {
	const s = fiscalYear('2025').scale['5'];
	assert.deepEqual([mileage(0, s, false), mileage(5000, s, false), mileage(10000, s, false), mileage(30000, s, false)], [0, 3180, 4965, 12810]);
	assert.equal(mileage(10000, s, true), 5958);
});

test('40 km par trajet au plus, sauf circonstances particulières', () => {
	const days = [day('2025-01-06', office), day('2025-01-07', office)];
	const r = report(days);
	assert.deepEqual([r.total.km, r.kmLost], [160, 40]);
	assert.deepEqual([report(days, { over40: true }).total.km, report(days, { over40: true }).kmLost], [200, 0]);
	assert.deepEqual([report(days, { excluded: [1] }).total.km, report(days, { excluded: [1] }).total.trips], [0, 0]);
});

test('participation de l’employeur : change en cours d’année, s’ajoute aux salaires', () => {
	const r = report([day('2025-01-06', office), day('2025-09-01', office), day('2025-09-02', office)], { transport: { amount: 4, later: { month: 9, amount: 5 } } });
	assert.deepEqual([r.months[0].transport, r.months[8].transport, r.income, r.incomeBox], [4, 10, 14, '1AJ']);
});

test('télétravail : forfait, plafond par mois, allocation versée', () => {
	const days = Array.from({ length: 31 }, (_, i) => day(`2025-07-${String(i + 1).padStart(2, '0')}`, home));
	assert.deepEqual([report(days.slice(0, 10)).total.telework, report(days).total.telework, report(days, { teleworkPaid: true }).total.telework], [27, 59.4, 0]);
	const year = Array.from({ length: 12 }, (_, m) => days.map((d) => ({ ...d, date: d.date.replace('-07-', `-${String(m + 1).padStart(2, '0')}-`) }))).flat();
	assert.equal(report(year).total.telework, 626.4);
});

test('repas : seulement sur place, moins la part employeur du ticket', () => {
	const days = [day('2025-01-06', office), day('2025-01-07', place({ id: 3, voucher: false })), day('2025-01-08', home)];
	const ticket = { amount: 5, later: null };
	assert.equal(report(days, { ticket }).total.meals, 0);
	assert.equal(report(days, { ticket, mealMode: 'flat' }).total.meals, 5.9);
	assert.equal(report(days, { ticket: { amount: 7, later: null }, mealMode: 'flat' }).total.meals, 5.45);
});

test('repas avec justificatif : prix payé moins repas au foyer et part employeur', () => {
	const paid = (date: string, p: Place, mealPrice: number) => ({ ...day(date, p), mealPrice });
	const noTicket = place({ id: 3, voucher: false });
	const days = [paid('2025-01-06', office, 15), paid('2025-01-07', office, 8), paid('2025-01-08', noTicket, 15), day('2025-01-09', noTicket), paid('2025-01-10', home, 15)];
	const ticket = { amount: 5, later: null };
	// 15 − 5,45 − 5 = 4,55 ; 8 € : rien ; 15 − 5,45 = 9,55 ; le télétravail ne compte pas
	const only = report(days, { ticket, mealMode: 'receipts' });
	assert.deepEqual([only.total.meals, only.total.mealsReceipts, only.total.receipts], [14.1, 14.1, 3]);
	const mixed = report(days, { ticket, mealMode: 'mixed' });
	assert.deepEqual([mixed.total.meals, mixed.total.mealsReceipts], [19.55, 14.1]);
	assert.deepEqual([report(days, { ticket, mealMode: 'flat' }).total.meals, report(days, { ticket, mealMode: 'flat' }).total.receipts], [11.8, 0]);
	assert.equal(report(days, { ticket }).total.meals, 0);
});

test('prix du ticket : employeur et salarié, chacun avec son changement', () => {
	const params = { ...DEFAULT_PARAMS, mealMode: 'flat' as const, ticket: { amount: 5, later: { month: 9, amount: 6 } }, ticketOwn: { amount: 4, later: { month: 3, amount: 4.5 } } };
	assert.deepEqual(ticketSteps(params, 5.45).map((s) => [s.month, s.price, s.deductible]), [[1, 9, 0.45], [3, 9.5, 0.45], [9, 10.5, 0]]);
	const days = [day('2025-01-06', office), day('2025-09-01', office)];
	const r = report(days, params);
	assert.deepEqual([r.total.ticket, r.total.ticketOwn, r.total.meals], [11, 8.5, 0.45]);
	assert.equal(report(days, { ...params, ticketOwn: DEFAULT_PARAMS.ticketOwn }).expenses, r.expenses);
});

test('année sans barème connu : valeurs les plus proches, signalées', () => {
	assert.deepEqual([fiscalYear('2025').official, fiscalYear('2031').official, fiscalYear('2031').from], [true, false, '2025']);
});
