<script lang="ts">
	import { CircleAlert, CircleCheck, FileUp } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Tiles from '#lib/components/Tiles.svelte';
	import { enhanced } from '#lib/forms.ts';
	import { formatDate, formatDuration, formatKm } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	let pending = $state(false);
	let changed = $state(false);
	const preview = $derived(!changed && form && 'preview' in form ? form.preview : null);
	const done = $derived(!changed && form && 'done' in form ? form.done : null);
	const message = $derived(!changed && form && 'message' in form ? form.message : null);
</script>

<PageHeader title="Importer un tableur" subtitle="Classeur LibreOffice (.ods), une feuille par mois" back="/reglages" />

<form
	method="POST"
	action="?/apercu"
	enctype="multipart/form-data"
	{@attach enhanced(() => {
		pending = true;
		return async ({ update }) => {
			await update({ reset: false });
			changed = false;
			pending = false;
		};
	})}
>
	<div class="card space-y-4 p-4 sm:p-6">
		<input type="file" name="file" accept=".ods,application/vnd.oasis.opendocument.spreadsheet" required onchange={() => (changed = true)} aria-label="Fichier .ods"
			class="block w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-slate-100 file:px-4 file:py-2.5 file:text-sm file:font-medium dark:file:bg-slate-800 dark:file:text-slate-100" />
		<p class="text-sm text-slate-500 dark:text-slate-400">Rien n’est enregistré à cette étape : un aperçu s’affiche d’abord.</p>
		{#if message}<p class="flex gap-2 text-sm text-red-600 dark:text-red-400" role="alert"><CircleAlert class="size-5 shrink-0" /> {message}</p>{/if}
		<button class={preview ? 'btn-ghost border border-slate-300 dark:border-slate-700' : 'btn-primary'} disabled={pending}><FileUp class="size-4" /> {pending ? 'Lecture…' : 'Voir l’aperçu'}</button>
	</div>

	{#if done}
		<div class="card mt-4 flex gap-3 p-4 text-sm" role="status">
			<CircleCheck class="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
			<p>{done.written} journée{done.written > 1 ? 's' : ''} importée{done.written > 1 ? 's' : ''}{done.skipped ? `, ${done.skipped} déjà saisie(s) laissée(s) telle(s) quelle(s)` : ''}. <a href="/annee?annee={done.year}" class="underline">Voir l’année {done.year}</a></p>
		</div>
	{/if}

	{#if preview}
		<h2 class="mt-8 mb-1 px-1 font-semibold">Aperçu</h2>
		<p class="mb-3 px-1 text-sm text-slate-500 dark:text-slate-400">{preview.count} journées, du {formatDate(preview.from)} au {formatDate(preview.to)}. Compare ces totaux à ceux de ton tableur.</p>
		<Tiles total={preview.total} />

		<div class="card mt-4 divide-y divide-slate-100 text-sm dark:divide-slate-800">
			{#each preview.places as p (p.id)}
				<div class="flex items-start gap-3 p-4">
					<span class="mt-1.5 size-2.5 shrink-0 rounded-full" style="background:{p.color}"></span>
					<div class="min-w-0 flex-1">
						<p class="font-medium">{p.name} <span class="font-normal text-slate-500 dark:text-slate-400">· {p.isNew ? 'nouveau lieu' : 'lieu existant'}</span></p>
						<p class="text-slate-500 dark:text-slate-400">
							{[p.remote && 'télétravail', p.fixedMinutes !== null && `${formatDuration(p.fixedMinutes)} par défaut`, p.kmOneWay ? `${formatKm(p.kmOneWay)} aller` : 'sans trajet', p.voucher ? 'ticket restaurant' : 'sans ticket', p.stayOnSite && 'nuits sur place'].filter(Boolean).join(' · ')}
						</p>
					</div>
					<span class="shrink-0">{p.days} j</span>
				</div>
			{/each}
		</div>

		{#if preview.warnings.length}
			<div class="card mt-4 p-4 text-sm">
				<p class="flex items-center gap-2 font-medium"><CircleAlert class="size-4 text-amber-600 dark:text-amber-400" /> À vérifier</p>
				<ul class="mt-2 list-disc space-y-1 pl-6 text-slate-600 dark:text-slate-300">{#each preview.warnings as w, i (i)}<li>{w}</li>{/each}</ul>
			</div>
		{/if}

		<div class="mt-4 space-y-3 px-1">
			{#if preview.conflicts}
				<label class="flex items-center gap-2 text-sm"><input type="checkbox" name="overwrite" class="rounded text-brand-600" /> Remplacer les {preview.conflicts} journée(s) déjà saisie(s) dans l’application</label>
			{/if}
			<button class="btn-primary" formaction="?/importer" disabled={pending}><CircleCheck class="size-4" /> Importer</button>
		</div>
	{/if}
</form>
