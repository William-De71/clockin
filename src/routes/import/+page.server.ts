import { fail } from '@sveltejs/kit';
import { bool } from '#lib/server/forms.ts';
import { previewImport, runImport } from '#lib/server/import/index.ts';
import { readOds } from '#lib/server/import/ods.ts';
import { ZipError } from '#lib/server/import/zip.ts';
import type { Actions } from './$types';

async function read(data: FormData) {
	const file = data.get('file');
	if (!(file instanceof File) || file.size === 0) return { message: 'Choisis un fichier .ods.' };
	try {
		return { content: readOds(new Uint8Array(await file.arrayBuffer())) };
	} catch (e) {
		if (e instanceof ZipError) return { message: `Import impossible : ${e.message}.` };
		console.error('[clockin] import illisible', e);
		return { message: 'Import impossible : fichier illisible ou abîmé.' };
	}
}

export const actions: Actions = {
	apercu: async ({ request }) => {
		const { content, message } = await read(await request.formData());
		return content ? { preview: previewImport(content) } : fail(400, { message });
	},
	importer: async ({ request }) => {
		const data = await request.formData();
		const { content, message } = await read(data);
		return content ? { done: { year: content.days.at(-1)!.date.slice(0, 4), ...runImport(content, bool(data, 'overwrite')) } } : fail(400, { message });
	}
};
