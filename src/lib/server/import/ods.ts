// Import du tableur de suivi (LibreOffice .ods) : une feuille par mois, une ligne
// par jour. Les colonnes sont retrouvées par leur titre. Seule la saisie est lue ;
// les caractéristiques des lieux (km, tickets, durée du télétravail) sont déduites
// des valeurs calculées par le tableur.
import type { DayEntry } from '#lib/calc.ts';
import { PLACE_COLORS, type Status } from '#lib/constants.ts';
import { isDate } from '#lib/format.ts';
import type { PlaceInput } from '../places.ts';
import { readZip, unescapeXml, ZipError } from './zip.ts';

type Cell = { text: string; date: string | null; minutes: number | null; value: number | null; formula: string | null };
export type ImportedDay = Omit<DayEntry, 'placeId'> & { place: string | null };
export type OdsContent = { places: PlaceInput[]; days: ImportedDay[]; warnings: string[] };

const EMPTY: Cell = { text: '', date: null, minutes: null, value: null, formula: null };
const MAX_COLUMNS = 60;

const attr = (tag: string, name: string) => {
	const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
	return m ? unescapeXml(m[1]) : null;
};
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();

function readCell(tag: string, body: string): Cell {
	const time = /^PT(\d+)H(\d+)M([\d.,]+)S$/.exec(attr(tag, 'office:time-value') ?? '');
	const value = attr(tag, 'office:value');
	return {
		text: [...body.replace(/<office:annotation[\s\S]*?<\/office:annotation>/g, '').matchAll(/<text:p\b[^>]*>([\s\S]*?)<\/text:p>/g)]
			.map((m) => unescapeXml(m[1].replace(/<[^>]+>/g, '')))
			.join(' ')
			.trim(),
		date: attr(tag, 'office:date-value')?.slice(0, 10) ?? null,
		minutes: time ? Math.round(Number(time[1]) * 60 + Number(time[2]) + Number(time[3].replace(',', '.')) / 60) : null,
		value: value === null ? null : Number(value),
		formula: attr(tag, 'table:formula')
	};
}

function* readRows(table: string): Generator<Cell[]> {
	for (const row of table.matchAll(/<table:table-row\b[^>]*?(?:\/>|>([\s\S]*?)<\/table:table-row>)/g)) {
		const cells: Cell[] = [];
		for (const c of (row[1] ?? '').matchAll(/<table:(covered-table-cell|table-cell)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/table:\1>)/g)) {
			const cell = readCell(c[2], c[3] ?? '');
			const repeat = Number(attr(c[2], 'table:number-columns-repeated') ?? 1);
			for (let i = 0; i < repeat && cells.length < MAX_COLUMNS; i++) cells.push(cell);
			if (cells.length >= MAX_COLUMNS) break;
		}
		yield cells;
	}
}

const STATUS_BY_TEXT: Record<string, Status> = { CONGES: 'conges', CONGE: 'conges', CA: 'anciennete', ANCIENNETE: 'anciennete', 'CONGES ANCIENNETE': 'anciennete', "CONGES D'ANCIENNETE": 'anciennete', 'CONGES D’ANCIENNETE': 'anciennete', FERIE: 'ferie', ABSENT: 'absent', RTT: 'rtt', RECUP: 'recup', RECUPERATION: 'recup', MALADIE: 'maladie', FERME: 'ferme' };

/** Valeur la plus fréquente */
function mode(values: number[]) {
	const counts = new Map<number, number>();
	for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
	return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export function readOds(bytes: Uint8Array): OdsContent {
	const xml = readZip(bytes, (n) => n === 'content.xml').get('content.xml');
	if (!xml) throw new ZipError('ce fichier n’est pas un classeur LibreOffice (.ods)');
	const content = new TextDecoder().decode(xml);

	const days = new Map<string, ImportedDay>();
	const warnings: string[] = [];
	const seen = new Map<string, { km: number; voucher: boolean; fixed: number[] }>();
	const stays: string[] = [];

	for (const table of content.matchAll(/<table:table\b([^>]*)>([\s\S]*?)<\/table:table>/g)) {
		let col: { date: number; place: number; status: number; am: number; pm: number; total: number; voucher: number; trip: number } | null = null;
		for (const cells of readRows(table[2])) {
			if (!col) {
				const titles = cells.map((c) => plain(c.text));
				const find = (re: RegExp) => titles.findIndex((t) => re.test(t));
				const found = {
					date: find(/^DATE$/), place: find(/^LIEU/), status: find(/^STATUT/), am: find(/^MATIN/), pm: find(/^APRES.?MIDI/),
					total: find(/^TOTAL \(HH/), voucher: find(/^TICKET/), trip: find(/^TRAJET/)
				};
				if (found.date >= 0 && found.place >= 0 && found.status >= 0 && found.am >= 0 && found.pm >= 0) col = found;
				continue;
			}
			const at = (i: number) => (i < 0 ? EMPTY : (cells[i] ?? EMPTY));
			const date = at(col.date).date;
			if (!date || !isDate(date)) continue;

			const place = at(col.place).text || null;
			const statusText = at(col.status).text;
			let status: Status | null = STATUS_BY_TEXT[plain(statusText)] ?? null;
			if (statusText && !status) warnings.push(`${date} : statut « ${statusText} » inconnu, ignoré.`);
			if (place && status) {
				warnings.push(`${date} : lieu et statut remplis, seul le lieu est gardé.`);
				status = null;
			}
			if (!place && !status) continue;
			if (days.has(date)) {
				warnings.push(`${date} : présent deux fois, seule la première ligne est gardée.`);
				continue;
			}

			const total = at(col.total);
			const [amStart, amEnd, pmStart, pmEnd] = [col.am, col.am + 1, col.pm, col.pm + 1].map((i) => at(i).minutes);
			const noHours = [amStart, amEnd, pmStart, pmEnd].every((v) => v === null);
			// Total tapé par-dessus la formule : durée forcée à la main
			const typed = place && total.minutes !== null && !total.formula;
			days.set(date, {
				date, place, status,
				...(place ? { amStart, amEnd, pmStart, pmEnd } : { amStart: null, amEnd: null, pmStart: null, pmEnd: null }),
				overrideMinutes: typed ? total.minutes : null,
				note: '',
				half: null
			});

			if (place) {
				const info = seen.get(place) ?? { km: 0, voucher: false, fixed: [] };
				info.km = Math.max(info.km, at(col.trip).value ?? 0);
				info.voucher ||= at(col.voucher).value === 1;
				if (noHours && !typed && total.minutes) info.fixed.push(total.minutes);
				seen.set(place, info);
			}
			// Formule « pas d'aller si j'y étais déjà la veille » : NOT(COUNTIF([.$D12];"*USINE*"))
			for (const m of (at(col.trip).formula ?? '').matchAll(/NOT\(COUNTIF\([^;]+;"\*([^*"]+)\*"\)\)/g)) if (!stays.includes(m[1])) stays.push(m[1]);
		}
	}
	if (days.size === 0) throw new ZipError('aucune journée trouvée : il faut des colonnes « Date », « Lieu travail », « Statut », « Matin » et « Après midi »');

	const places = [...seen].map(([name, info], i): PlaceInput => {
		const fixed = mode(info.fixed);
		return {
			name,
			color: PLACE_COLORS[i % PLACE_COLORS.length],
			remote: /MAISON|TELETRAVAIL|DOMICILE/.test(plain(name)),
			fixedMinutes: fixed,
			kmOneWay: info.km,
			stayOnSite: stays.some((s) => name.includes(s)),
			voucher: info.voucher
		};
	});
	return { places, days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)), warnings };
}
