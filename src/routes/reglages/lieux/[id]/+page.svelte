<script lang="ts">
	import { Archive, ArchiveRestore, Check, Trash } from '@lucide/svelte';
	import ColorPicker from '#lib/components/ColorPicker.svelte';
	import FieldError from '#lib/components/FieldError.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { confirmed, enhanced } from '#lib/forms.ts';
	import { toTime } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const p = $derived(data.place);
	const error = $derived(form?.error);
	let scope = $state('tout');
	const FIELDS = [
		{ key: 'amStart', label: 'Arrivée' },
		{ key: 'amEnd', label: 'Pause' },
		{ key: 'pmStart', label: 'Reprise' },
		{ key: 'pmEnd', label: 'Départ' }
	] as const;
</script>

<PageHeader title={p ? p.name : 'Nouveau lieu'} back="/reglages/lieux" />

<form method="POST" action="?/enregistrer" class="card max-w-2xl space-y-5 p-4 sm:p-6" {@attach enhanced(() => ({ update }) => update({ reset: false }))}>
	<div><label class="label" for="name">Nom</label><input id="name" name="name" class="input" value={p?.name ?? ''} maxlength="80" required /><FieldError {error} field="name" /></div>
	<div><span class="label">Couleur</span><ColorPicker name="color" value={data.color} /></div>
	<div class="grid gap-4 sm:grid-cols-2">
		<div>
			<label class="label" for="km">Distance aller (km)</label>
			<input id="km" name="km" class="input" inputmode="decimal" value={p?.kmOneWay ? String(p.kmOneWay).replace('.', ',') : ''} placeholder="0" />
			<FieldError {error} field="km" />
		</div>
		<div>
			<label class="label" for="fixed">Temps de travail par jour ici</label>
			<input id="fixed" type="time" name="fixed" class="input" value={toTime(p?.fixedMinutes)} />
			<p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Compté si aucun horaire n’est saisi, par exemple en télétravail. Vide : horaires obligatoires.</p>
			<FieldError {error} field="fixed" />
		</div>
	</div>
	<fieldset>
		<legend class="label">Horaires habituels ici</legend>
		<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
			{#each FIELDS as f (f.key)}<label class="text-sm text-slate-600 dark:text-slate-300">{f.label}<input type="time" name={f.key} class="input mt-1" value={toTime(p?.[f.key])} /></label>{/each}
		</div>
		<p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Vides : ceux des <a href="/reglages/regles" class="underline">règles de calcul</a>.</p>
		<FieldError {error} field="hours" />
	</fieldset>
	<div class="space-y-3 text-sm">
		<label class="flex items-center gap-2"><input type="checkbox" name="remote" checked={p?.remote} class="rounded text-brand-600" /> C’est du télétravail</label>
		<label class="flex items-center gap-2"><input type="checkbox" name="voucher" checked={p?.voucher} class="rounded text-brand-600" /> Donne droit à un ticket restaurant</label>
		<label class="flex items-start gap-2"><input type="checkbox" name="stayOnSite" checked={p?.stayOnSite} class="mt-0.5 rounded text-brand-600" /> <span>Je dors sur place<span class="block text-slate-500 dark:text-slate-400">Pour des jours qui se suivent : un seul aller au début, un seul retour à la fin.</span></span></label>
	</div>
	{#if p && data.usage > 0 && !p.archived}
		<fieldset class="space-y-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-800">
			<legend class="px-1 font-medium">Appliquer les changements</legend>
			<label class="flex items-center gap-2"><input type="radio" name="scope" value="tout" bind:group={scope} class="text-brand-600" /> À tout l’historique ({data.usage} jours)</label>
			<label class="flex flex-wrap items-center gap-2"><input type="radio" name="scope" value="date" bind:group={scope} class="text-brand-600" /> À partir du <input type="date" name="from" value={data.today} disabled={scope !== 'date'} class="input w-40 disabled:opacity-50" aria-label="Date d’effet" /></label>
			<FieldError {error} field="from" />
		</fieldset>
	{/if}
	<button class="btn-primary"><Check class="size-4" /> Enregistrer</button>
</form>

{#if p}
	<div class="mt-4 flex max-w-2xl flex-wrap gap-2">
		<form method="POST" action="?/archiver" {@attach enhanced()}>
			<button class="btn-ghost">{#if p.archived}<ArchiveRestore class="size-4" /> Réactiver{:else}<Archive class="size-4" /> Archiver{/if}</button>
		</form>
		{#if data.usage === 0}
			<form method="POST" action="?/supprimer" {@attach confirmed('Supprimer ce lieu ?')}><button class="btn-danger"><Trash class="size-4" /> Supprimer</button></form>
		{/if}
	</div>
	<FieldError {error} field="delete" />
{/if}
