// Dates, heures et durées. Les heures et les durées sont des minutes entières ;
// les dates sont du texte 'YYYY-MM-DD' (jour) ou 'YYYY-MM' (mois).

const pad = (n: number) => String(n).padStart(2, '0');

/** « 08:10 » → 490 ; null si illisible. */
export function parseTime(input: string): number | null {
	const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(input.trim());
	if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
	return Number(m[1]) * 60 + Number(m[2]);
}
/** 490 → « 08:10 » (valeur d'un champ heure) */
export const toTime = (minutes: number | null | undefined) =>
	minutes == null ? '' : `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** 450 → « 7 h 30 » */
export const formatDuration = (minutes: number) => `${Math.floor(minutes / 60).toLocaleString('fr-FR')} h ${pad(minutes % 60)}`;

/** 135 → « +2 h 15 », -30 → « −0 h 30 » */
export const formatGap = (minutes: number) => `${minutes > 0 ? '+' : minutes < 0 ? '−' : ''}${formatDuration(Math.abs(minutes))}`;

const decimal = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** 450 → « 7,50 » */
export const formatDecimal = (minutes: number) => decimal.format(minutes / 60);

const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
export const formatNumber = (n: number) => number.format(n);
export const formatKm = (km: number) => `${number.format(km)} km`;

const at = (iso: string) => new Date(`${iso}T12:00:00`);
const dayFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const longDayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const weekdayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });
const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const monthNameFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long' });
const shortMonthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'short' });

/** '2026-01-06' → « 6 janv. 2026 » */
export const formatDate = (iso: string) => dayFmt.format(at(iso));
/** '2026-01-06' → « mardi 6 janvier 2026 » */
export const formatLongDate = (iso: string) => longDayFmt.format(at(iso));
/** '2026-01-06' → « mar. » */
export const formatWeekday = (iso: string) => weekdayFmt.format(at(iso));
/** '2026-01' → « janvier 2026 » */
export const formatMonth = (month: string) => monthFmt.format(at(`${month}-15`));
/** '2026-01' → « janvier » */
export const formatMonthName = (month: string) => monthNameFmt.format(at(`${month}-15`));
/** '2026-01' → « janv. » */
export const formatShortMonth = (month: string) => shortMonthFmt.format(at(`${month}-15`));

export const todayISO = () => {
	const d = new Date();
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const currentMonth = () => todayISO().slice(0, 7);

/** Décale un jour 'YYYY-MM-DD' de n jours. */
export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** 1 = lundi … 7 = dimanche */
export const isoWeekday = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay() || 7;
export const isWeekend = (iso: string) => isoWeekday(iso) > 5;
/** Lundi de la semaine du jour donné */
export const mondayOf = (iso: string) => addDays(iso, 1 - isoWeekday(iso));

/** Numéro de semaine ISO : celle qui contient le jeudi. */
export function weekNumber(iso: string) {
	const thursday = addDays(mondayOf(iso), 3);
	const start = `${thursday.slice(0, 4)}-01-01`;
	return Math.floor((Date.parse(thursday) - Date.parse(start)) / 86_400_000 / 7) + 1;
}

/** Décale un mois 'YYYY-MM' de n mois. */
export function shiftMonth(month: string, n: number) {
	const [y, m] = month.split('-').map(Number);
	const d = new Date(Date.UTC(y, m - 1 + n, 1));
	return d.toISOString().slice(0, 7);
}
/** Dernier jour du mois 'YYYY-MM' */
export const lastDay = (month: string) => addDays(`${shiftMonth(month, 1)}-01`, -1);

export const isDate = (value: string) => {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const t = Date.parse(`${value}T00:00:00Z`);
	return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === value;
};

/** Lit un paramètre « mois » 'YYYY-MM' (mois courant par défaut). */
export const parseMonth = (value: string | null) => (value && /^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(value) ? value : currentMonth());
export const parseYear = (value: string | null) => (value && /^(19|20)\d{2}$/.test(value) ? value : currentMonth().slice(0, 4));
