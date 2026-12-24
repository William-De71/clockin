import { parseYear } from '#lib/format.ts';
import { getFiscalReport } from '#lib/server/fiscal.ts';
import { fiscalPdf } from '#lib/server/fiscalPdf.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const year = parseYear(url.searchParams.get('annee'));
	const { report, params } = getFiscalReport(year);
	const pdf = await fiscalPdf(report, params);
	return new Response(new Uint8Array(pdf), {
		headers: {
			'Content-Type': 'application/pdf',
			'Content-Disposition': `attachment; filename="frais-reels-${year}.pdf"`,
			'Cache-Control': 'no-store'
		}
	});
};
