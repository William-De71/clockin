// Rapport PDF des frais réels, A4 paysage : résultat et tableau par mois, détail
// du calcul, puis en annexe la liste des jours. Police Helvetica intégrée au
// format PDF : rien à embarquer, mais seulement les caractères latins courants.
import PDFDocument from 'pdfkit';
import { formatDate, formatMonthName, formatNumber, formatWeekday, todayISO } from '#lib/format.ts';
import { MAX_KM, POWER_LABELS, round2, ticketSteps, type FiscalMonth, type FiscalParams, type FiscalReport, type Tier } from '#lib/fiscal.ts';

const BRAND = '#0f766e';
const INK = '#0f172a';
const MUTED = '#64748b';
const LINE = '#cbd5e1';
const M = 36;
const W = 841.89 - 2 * M;
const BOTTOM = 595.28 - M - 14;

// Espaces fines de l'affichage français et caractères absents de Helvetica
const CP1252 = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const clean = (s: string) =>
	[...s.replace(/[\u202f\u2009]/g, '\u00a0').replace(/\u2212/g, '-').replace(/\r\n?/g, '\n').normalize('NFC')].map((c) => (c === '\n' || (c >= ' ' && c <= '~') || (c >= '\u00a0' && c <= 'ÿ') || CP1252.includes(c) ? c : '?')).join('');
const euros = (n: number, digits = 2) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })} €`;
const tierText = (t: Tier, unit: string) =>
	`${euros(t.amount)} ${unit}${t.later ? `, puis ${euros(t.later.amount)} à partir de ${formatMonthName(`2000-${String(t.later.month).padStart(2, '0')}`)}` : ''}`;

export function fiscalPdf(report: FiscalReport, params: FiscalParams): Promise<Buffer> {
	const { year, total } = report;
	const doc = new PDFDocument({
		size: 'A4', layout: 'landscape', margin: M, bufferPages: true, lang: 'fr-FR',
		info: { Title: `Frais réels ${year}`, Author: clean(params.name) || 'Clockin', Creator: 'Clockin' }
	});
	const done = new Promise<Buffer>((resolve, reject) => {
		const chunks: Buffer[] = [];
		doc.on('data', (c: Buffer) => chunks.push(c)).on('end', () => resolve(Buffer.concat(chunks))).on('error', reject);
	});
	const font = (bold: boolean, size: number, color = INK) => doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color);
	const write = (text: string, x: number, y: number, width: number, align: 'left' | 'right' | 'center' = 'left') => doc.text(clean(text), x, y, { width, align });
	const cell = (text: string, x: number, y: number, width: number, align: 'left' | 'right' | 'center' = 'left') =>
		doc.text(clean(text), x, y, { width, align, lineBreak: false, height: 12, ellipsis: true });
	const heading = (text: string, y: number) => {
		font(true, 12, BRAND);
		write(text, M, y, W);
		return doc.y + 6;
	};

	// --- Page 1 : résultat et tableau
	font(true, 20);
	write(`Frais réels ${year}`, M, M, W / 2);
	font(false, 9, MUTED);
	write(`Déclaration ${Number(year) + 1} des revenus ${year}${params.name ? ` · ${params.name}` : ''}`, M, doc.y + 2, W / 2);
	font(false, 9, MUTED);
	const estimate = [!report.rates.official && `barèmes ${report.rates.from}, ceux de ${year} ne sont pas encore connus de Clockin`, year >= todayISO().slice(0, 4) && 'année non terminée'].filter(Boolean);
	write(`Établi le ${formatDate(todayISO())} avec Clockin${estimate.length ? `\nEstimation : ${estimate.join(' ; ')}` : ''}`, M + W / 2, M + 6, W / 2, 'right');

	const tiles = [
		['Trajets', euros(report.mileage), report.formula],
		['Télétravail', euros(total.telework), params.teleworkPaid ? 'allocation versée par l’employeur' : `${total.remote} j × ${euros(report.teleworkDay)}`],
		['Repas', euros(total.meals), params.mealMode === 'none' ? 'non demandés' : params.mealMode === 'flat' ? 'forfait, moins la part employeur' : `dont ${euros(total.mealsReceipts)} avec justificatif`],
		[`Frais réels, case ${report.expensesBox}`, euros(report.expenses, 0), 'montant à déclarer'],
		[`À ajouter aux salaires, case ${report.incomeBox}`, euros(report.income, 0), 'participation transport de l’employeur']
	];
	const gap = 8;
	const tw = (W - gap * (tiles.length - 1)) / tiles.length;
	tiles.forEach(([label, value, sub], i) => {
		const x = M + i * (tw + gap);
		const strong = i === 3;
		doc.roundedRect(x, 88, tw, 62, 6);
		if (strong) doc.fill(BRAND);
		else doc.lineWidth(0.8).stroke(LINE);
		font(false, 8, strong ? '#ffffff' : MUTED);
		cell(label, x + 9, 96, tw - 14);
		font(true, 16, strong ? '#ffffff' : INK);
		cell(value, x + 9, 110, tw - 14);
		font(false, 7.5, strong ? '#ffffff' : MUTED);
		cell(sub, x + 9, 134, tw - 14);
	});

	const n = (v: number) => (v ? formatNumber(v) : '–');
	const e = (v: number) => (v ? euros(v) : '–');
	const COLUMNS: [string, number, (m: Omit<FiscalMonth, 'month'>) => string][] = [
		['Jours\ntravaillés', 58, (m) => n(m.worked)],
		['Sur\nplace', 48, (m) => n(m.onSite)],
		['Télé-\ntravail', 48, (m) => n(m.remote)],
		['Sur place\nsans ticket', 58, (m) => n(m.noVoucher)],
		['Allers-\nretours', 52, (m) => n(m.trips)],
		['Distance\nretenue', 68, (m) => (m.km ? `${formatNumber(m.km)} km` : '–')],
		['Participation\ntransport', 76, (m) => e(m.transport)],
		['Forfait\ntélétravail', 68, (m) => e(m.telework)],
		['Frais de\nrepas', 64, (m) => e(m.meals)],
		['Tickets\nrestaurant', 60, (m) => n(m.vouchers)],
		['Part employeur\ndes tickets', 0, (m) => e(m.ticket)]
	];
	const first = 78;
	COLUMNS.at(-1)![1] = W - first - COLUMNS.reduce((s, c) => s + c[1], 0);
	let y = heading('Mois par mois', 168);
	const row = (label: string, value: (c: (typeof COLUMNS)[number]) => string, bold: boolean) => {
		font(bold, 8.5);
		cell(label, M + 6, y + 5, first - 6);
		let x = M + first;
		for (const c of COLUMNS) {
			cell(value(c), x, y + 5, c[1] - 6, 'right');
			x += c[1];
		}
	};
	doc.rect(M, y, W, 28).fill('#f1f5f9');
	font(true, 7.5, MUTED);
	cell('Mois', M + 6, y + 10, first);
	let x = M + first;
	for (const [label, width] of COLUMNS) {
		doc.text(clean(label), x, y + 6, { width: width - 6, align: 'right' });
		x += width;
	}
	y += 28;
	for (const m of report.months) {
		const name = formatMonthName(`${year}-${String(m.month).padStart(2, '0')}`);
		row(name[0].toUpperCase() + name.slice(1), (c) => c[2](m), false);
		y += 19;
		doc.moveTo(M, y).lineTo(M + W, y).lineWidth(0.4).stroke(LINE);
	}
	row('Total', (c) => c[2](total), true);
	doc.moveTo(M, y).lineTo(M + W, y).lineWidth(1).stroke(MUTED);

	// --- Page 2 : détail du calcul
	doc.addPage();
	y = heading('Détail du calcul', M);
	const limited = params.over40 ? `distance réelle retenue, y compris au-delà de ${MAX_KM} km par trajet` : `${MAX_KM} km au plus par trajet`;
	const receipts = params.mealMode === 'receipts' || params.mealMode === 'mixed';
	const flat = params.mealMode === 'flat' || params.mealMode === 'mixed';
	const employerShare = total.ticket ? ` (${tierText(params.ticket, 'par ticket')})` : '';
	const lines: [string, string, string][] = [
		['Véhicule', [params.vehicle, POWER_LABELS[params.power], params.electric ? 'électrique (barème majoré de 20 %)' : ''].filter(Boolean).join(', '), ''],
		['Trajets domicile-travail', `${formatNumber(total.trips)} allers-retours, un par jour au plus ; ${limited}`, `${formatNumber(total.km)} km`],
		['Barème kilométrique', report.formula, euros(report.mileage)],
		['Télétravail', params.teleworkPaid ? 'Allocation versée par l’employeur : aucun frais déduit' : `${total.remote} jours × ${euros(report.teleworkDay)}, au plus ${euros(report.rates.teleworkMonthMax)} par mois et ${euros(report.rates.teleworkYearMax)} par an`, euros(total.telework)],
		...(params.mealMode === 'none' ? [['Repas', 'Non demandés', euros(0)] as [string, string, string]] : []),
		...(receipts ? [['Repas avec justificatif', `${total.receipts} repas : prix payé moins ${euros(report.meal)} (repas pris au foyer), moins la part employeur du ticket${employerShare}`, euros(total.mealsReceipts)] as [string, string, string]] : []),
		...(flat ? [['Repas sans justificatif', `${euros(report.meal)} par jour sur place${receipts ? ' sans justificatif' : ''}, moins la part employeur du ticket${employerShare}`, euros(round2(total.meals - total.mealsReceipts))] as [string, string, string]] : []),
		...(total.vouchers && (total.ticket || total.ticketOwn) ? [[
			'Tickets restaurant',
			`${total.vouchers} tickets ; ${ticketSteps(params, report.meal).map((s) => `${s.month > 1 ? `à partir de ${formatMonthName(`2000-${String(s.month).padStart(2, '0')}`)}, ` : ''}${euros(s.price)} (employeur ${euros(s.employer)}, salarié ${euros(s.own)})`).join(' ; ')}. Sur l’année : employeur ${euros(total.ticket)}, salarié ${euros(total.ticketOwn)}`,
			''
		] as [string, string, string]] : []),
		[`Total, case ${report.expensesBox}`, 'Arrondi à l’euro le plus proche', euros(report.expenses, 0)],
		[`À ajouter aux salaires, case ${report.incomeBox}`, `Participation de l’employeur au transport : ${tierText(params.transport, 'par aller-retour')} (${euros(total.transport)})`, euros(report.income, 0)]
	];
	for (const [label, text, amount] of lines) {
		const strong = label.startsWith('Total') || label.startsWith('À ajouter');
		font(false, 9.5);
		const h = doc.heightOfString(clean(text), { width: W - 300 });
		font(strong, 9.5);
		write(label, M, y + 5, 190);
		font(false, 9.5, strong ? INK : MUTED);
		write(text, M + 195, y + 5, W - 300);
		font(true, 9.5);
		cell(amount, M + W - 100, y + 5, 100, 'right');
		y += Math.max(h, 12) + 10;
		doc.moveTo(M, y).lineTo(M + W, y).lineWidth(0.4).stroke(LINE);
	}
	if (params.over40 && report.longest > MAX_KM) {
		y = heading(`Distance supérieure à ${MAX_KM} km : circonstances particulières`, y + 18);
		font(false, 9.5);
		write(params.justification || 'À compléter : l’administration ne retient la distance au-delà de 40 km que si l’éloignement est justifié (emploi, contraintes familiales…).', M, y, W);
		y = doc.y;
	}
	if (y > BOTTOM - 70) {
		doc.addPage();
		y = M - 18;
	}
	font(false, 8, MUTED);
	write(`Jours, lieux et distances saisis dans Clockin. Règles : notice 2041-ALK et pages « Frais de transport » et « Frais de repas » d’impots.gouv.fr. Garde les justificatifs (carte grise, bulletins de salaire, attestation de télétravail${receipts ? ', tickets de caisse des repas' : ''}) : l’administration peut les demander.`, M, y + 18, W);

	// --- Annexe : un jour par ligne, sur deux colonnes
	if (params.annex && report.detail.length) {
		const colW = (W - 24) / 2;
		const top = M + 38;
		// Deux colonnes de plus quand des repas ont un justificatif
		const kmX = colW - (receipts ? 208 : 100);
		const perColumn = Math.floor((BOTTOM - top) / 14);
		report.detail.forEach((d, i) => {
			const slot = i % (perColumn * 2);
			const cx = M + (slot >= perColumn ? colW + 24 : 0);
			if (slot === 0) {
				doc.addPage();
				heading(i === 0 ? 'Annexe : jours travaillés' : 'Annexe : jours travaillés (suite)', M);
			}
			if (slot % perColumn === 0) {
				font(true, 7.5, MUTED);
				cell('Date', cx, top - 13, 80);
				cell('Lieu', cx + 82, top - 13, 100);
				cell('Km retenus', cx + kmX, top - 13, 60, 'right');
				cell('Ticket', cx + kmX + 62, top - 13, 38, 'right');
				if (receipts) {
					cell('Repas payé', cx + colW - 104, top - 13, 52, 'right');
					cell('Déduit', cx + colW - 48, top - 13, 48, 'right');
				}
			}
			const dy = top + (slot % perColumn) * 14;
			doc.moveTo(cx, dy - 2).lineTo(cx + colW, dy - 2).lineWidth(0.3).stroke(LINE);
			font(false, 8);
			cell(`${formatWeekday(d.date)} ${d.date.split('-').reverse().join('/')}`, cx, dy + 2, 80);
			cell(d.place, cx + 82, dy + 2, kmX - 84);
			cell(d.remote ? 'télétravail' : d.excluded ? 'non déduit' : formatNumber(d.km), cx + kmX, dy + 2, 60, 'right');
			cell(d.voucher ? 'oui' : '–', cx + kmX + 62, dy + 2, 38, 'right');
			if (receipts) {
				cell(d.mealPrice === null ? '–' : euros(d.mealPrice), cx + colW - 104, dy + 2, 52, 'right');
				cell(d.meal ? euros(d.meal) : '–', cx + colW - 48, dy + 2, 48, 'right');
			}
		});
	}

	const pages = doc.bufferedPageRange().count;
	for (let i = 0; i < pages; i++) {
		doc.switchToPage(i);
		doc.page.margins.bottom = 0; // écrire dans la marge sans créer de page
		font(false, 7.5, MUTED);
		cell(`Clockin · Frais réels ${year}`, M, 595.28 - M, 300);
		cell(`${i + 1} / ${pages}`, M + W - 100, 595.28 - M, 100, 'right');
	}
	doc.end();
	return done;
}
