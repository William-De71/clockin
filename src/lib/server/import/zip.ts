// Lecture minimale d'une archive ZIP (un .ods en est une) avec les seuls outils de
// Node, et décodage des entités XML.
import { inflateRawSync } from 'node:zlib';

export class ZipError extends Error {}

/** Limites contre les archives piégées (« zip bombs ») */
const MAX_ENTRY = 50 * 1024 * 1024;
const MAX_TOTAL = 150 * 1024 * 1024;

/** Contenu des fichiers de l'archive ZIP (seulement ceux dont on a besoin). */
export function readZip(bytes: Uint8Array, wanted: (name: string) => boolean) {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	// Fin du répertoire central : signature 0x06054b50, dans les derniers 64 Ko
	let eocd = -1;
	for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
		if (view.getUint32(i, true) === 0x06054b50) {
			eocd = i;
			break;
		}
	}
	if (eocd < 0) throw new ZipError('fichier illisible (archive invalide)');
	const count = view.getUint16(eocd + 10, true);
	let p = view.getUint32(eocd + 16, true);
	const files = new Map<string, Uint8Array>();
	const decoder = new TextDecoder();
	let total = 0;

	for (let n = 0; n < count; n++) {
		if (p + 46 > bytes.length || view.getUint32(p, true) !== 0x02014b50) throw new ZipError('fichier illisible (répertoire)');
		const method = view.getUint16(p + 10, true);
		const compSize = view.getUint32(p + 20, true);
		const size = view.getUint32(p + 24, true);
		const nameLen = view.getUint16(p + 28, true);
		const extraLen = view.getUint16(p + 30, true);
		const commentLen = view.getUint16(p + 32, true);
		const offset = view.getUint32(p + 42, true);
		const name = decoder.decode(bytes.subarray(p + 46, p + 46 + nameLen));
		p += 46 + nameLen + extraLen + commentLen;
		if (!wanted(name)) continue;

		if (size > MAX_ENTRY || (total += size) > MAX_TOTAL) throw new ZipError('fichier trop volumineux');
		const localName = view.getUint16(offset + 26, true);
		const localExtra = view.getUint16(offset + 28, true);
		const start = offset + 30 + localName + localExtra;
		const raw = bytes.subarray(start, start + compSize);
		if (method === 0) files.set(name, raw);
		else if (method === 8) files.set(name, inflateRawSync(raw, { maxOutputLength: MAX_ENTRY }));
		else throw new ZipError('fichier illisible (compression inconnue)');
	}
	return files;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export const unescapeXml = (s: string) =>
	s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
		e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITIES[e] ?? m)
	);
