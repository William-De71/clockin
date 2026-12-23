<script lang="ts">
	import { CalendarRange } from '@lucide/svelte';
	import FieldError from '#lib/components/FieldError.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { STATUS_LABELS, STATUSES } from '#lib/constants.ts';
	import { enhanced } from '#lib/forms.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const error = $derived(form && 'error' in form ? form.error : null);
	const done = $derived(form && 'done' in form ? form.done : null);
</script>

<PageHeader title="Remplir une période" subtitle="Congés, fermeture, télétravail prévu… en une seule fois" back="/mois" />

<form method="POST" class="card max-w-xl space-y-5 p-4 sm:p-6" {@attach enhanced(() => ({ update }) => update({ reset: false }))}>
	<div class="grid gap-4 sm:grid-cols-2">
		<div><label class="label" for="from">Du</label><input id="from" type="date" name="from" class="input" value={data.today} required /><FieldError {error} field="from" /></div>
		<div><label class="label" for="to">Au (inclus)</label><input id="to" type="date" name="to" class="input" value={data.today} required /><FieldError {error} field="to" /></div>
	</div>
	<div>
		<label class="label" for="choice">Remplir avec</label>
		<select id="choice" name="choice" class="input">
			<optgroup label="Statut">{#each STATUSES as s (s)}<option value="statut:{s}">{STATUS_LABELS[s]}</option>{/each}</optgroup>
			{#if data.places.length}<optgroup label="Lieu">{#each data.places as p (p.id)}<option value="lieu:{p.id}">{p.name}</option>{/each}</optgroup>{/if}
		</select>
		<FieldError {error} field="choice" />
	</div>
	<div><label class="label" for="note">Note</label><input id="note" name="note" class="input" maxlength="500" placeholder="Facultatif" /></div>
	<label class="flex items-center gap-2 text-sm"><input type="checkbox" name="overwrite" class="rounded text-brand-600" /> Remplacer les jours déjà saisis</label>
	<p class="text-sm text-slate-500 dark:text-slate-400">Les week-ends et les jours fériés ne sont pas modifiés.</p>
	{#if done}
		<p class="text-sm text-emerald-700 dark:text-emerald-400" role="status">
			{done.written} jour{done.written > 1 ? 's' : ''} rempli{done.written > 1 ? 's' : ''}{done.skipped ? `, ${done.skipped} déjà saisi${done.skipped > 1 ? 's' : ''} laissé${done.skipped > 1 ? 's' : ''} tel${done.skipped > 1 ? 's' : ''} quel${done.skipped > 1 ? 's' : ''}` : ''}.
			<a href="/mois?mois={done.from.slice(0, 7)}" class="underline">Voir le mois</a>
		</p>
	{/if}
	<button class="btn-primary"><CalendarRange class="size-4" /> Remplir</button>
</form>
