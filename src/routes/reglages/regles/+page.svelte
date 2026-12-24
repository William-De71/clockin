<script lang="ts">
	import { Check } from '@lucide/svelte';
	import FieldError from '#lib/components/FieldError.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { enhanced } from '#lib/forms.ts';
	import { toTime } from '#lib/format.ts';
	import { MOMENT_LABELS, MOMENTS } from '#lib/punch.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const error = $derived(form && 'error' in form ? form.error : null);
	const FIELDS = [
		{ key: 'amStart', label: 'Arrivée' },
		{ key: 'amEnd', label: 'Pause' },
		{ key: 'pmStart', label: 'Reprise' },
		{ key: 'pmEnd', label: 'Départ' }
	] as const;
</script>

<PageHeader title="Règles de calcul" back="/reglages" />

<form method="POST" class="card max-w-2xl space-y-6 p-4 sm:p-6" {@attach enhanced(() => ({ update }) => update({ reset: false }))}>
	<fieldset>
		<legend class="label">Horaires habituels</legend>
		<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
			{#each FIELDS as f (f.key)}<label class="text-sm text-slate-600 dark:text-slate-300">{f.label}<input type="time" name={f.key} class="input mt-1" value={toTime(data.rules[f.key])} /></label>{/each}
		</div>
		<p class="mt-2 text-sm text-slate-500 dark:text-slate-400">Proposés par le bouton « Horaires habituels » de la saisie, et utilisés pour les moments non pointés.</p>
		<FieldError {error} field="hours" />
	</fieldset>
	<fieldset>
		<legend class="label">Pointages de la journée</legend>
		<div class="flex flex-wrap gap-x-5 gap-y-2 text-sm">
			{#each MOMENTS as m (m)}<label class="flex items-center gap-2"><input type="checkbox" name="punch" value={m} checked={data.rules.punches.includes(m)} class="rounded text-brand-600" /> {MOMENT_LABELS[m].label}</label>{/each}
		</div>
		<p class="mt-2 text-sm text-slate-500 dark:text-slate-400">Un bouton par moment coché sur l’accueil. Un moment décoché prend l’horaire habituel : avec « Matin » et « Soir » seulement, la pause de midi est déduite toute seule.</p>
		<FieldError {error} field="punch" />
	</fieldset>
	<div>
		<label class="label" for="voucher">Ticket restaurant à partir de</label>
		<input id="voucher" type="time" name="voucher" class="input w-32" value={toTime(data.rules.voucherMinutes)} />
		<p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Durée travaillée minimale dans la journée. S’applique aussi aux jours passés.</p>
		<FieldError {error} field="voucher" />
	</div>
	<label class="flex items-center gap-2 text-sm"><input type="checkbox" name="weekendCounts" checked={data.rules.weekendCounts} class="rounded text-brand-600" /> Compter aussi les tickets et les trajets du week-end</label>
	<div class="flex items-center gap-3">
		<button class="btn-primary"><Check class="size-4" /> Enregistrer</button>
		{#if form && 'saved' in form}<span class="text-sm text-emerald-700 dark:text-emerald-400" role="status">Enregistré.</span>{/if}
	</div>
</form>
