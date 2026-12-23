// Export CSV au format attendu par un tableur français : séparateur « ; »,
// virgule décimale, dates jj/mm/aaaa, et BOM UTF-8 pour qu'Excel lise les accents.
type Cell = string | number | null | undefined;

const quote = (v: Cell) => {
	const s = v === null || v === undefined ? '' : String(v);
	return /[";\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Minutes → heures décimales « 7,50 » (reste un nombre dans le tableur). */
export const csvHours = (minutes: number) => (minutes / 60).toFixed(2).replace('.', ',');
/** '2026-03-15' → '15/03/2026' */
export const csvDate = (iso: string) => iso.split('-').reverse().join('/');

export function toCsv(headers: string[], rows: Cell[][]) {
	return '\uFEFF' + [headers, ...rows].map((r) => r.map(quote).join(';')).join('\r\n') + '\r\n';
}

export function csvResponse(filename: string, body: string) {
	return new Response(body, {
		headers: {
			'Content-Type': 'text/csv; charset=utf-8',
			'Content-Disposition': `attachment; filename="${filename}"`,
			'Cache-Control': 'no-store'
		}
	});
}
