<script lang="ts">
	// Pointage du jour : un gros bouton par moment, l'heure est celle du serveur.
	import { Check, CircleAlert } from '@lucide/svelte';
	import type { DayView, Place } from '#lib/calc.ts';
	import { enhanced } from '#lib/forms.ts';
	import { toTime } from '#lib/format.ts';
	import { canPunch, MOMENT_LABELS, MOMENTS, nextMoment, type Moment } from '#lib/punch.ts';

	let {
		day,
		places,
		punches,
		suggested,
		result
	}: { day: DayView; places: Place[]; punches: Moment[]; suggested: number | null; result: { punched?: string; punchError?: string } | null } = $props();

	const shown = $derived(MOMENTS.filter((m) => punches.includes(m)));
	const next = $derived(nextMoment(day, punches));
	let place = $derived(day.placeId ?? suggested);
	let pending = $state(false);
</script>

<section class="card mb-4 p-4 sm:p-6" aria-label="Pointage">
	<form
		method="POST"
		action="/?/pointer"
		{@attach enhanced(() => {
			pending = true;
			return async ({ update }) => {
				await update({ reset: false });
				pending = false;
			};
		})}
	>
		{#if day.placeId}
			<input type="hidden" name="place" value={day.placeId} />
		{:else if places.length > 1}
			<fieldset class="mb-4">
				<legend class="label">Où travailles-tu aujourd’hui ?</legend>
				<div class="flex flex-wrap gap-2">
					{#each places as p (p.id)}
						<label class="flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-500 {place === p.id ? 'border-brand-600 bg-brand-50 text-brand-700 dark:border-brand-500 dark:bg-brand-500/15 dark:text-brand-100' : 'border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}">
							<input type="radio" name="place" value={p.id} bind:group={place} class="sr-only" />
							<span class="size-2.5 shrink-0 rounded-full" style="background:{p.color}"></span>{p.name}
						</label>
					{/each}
				</div>
			</fieldset>
		{:else}
			<input type="hidden" name="place" value={places[0]?.id} />
		{/if}

		<div class="grid gap-3 {shown.length === 1 ? '' : shown.length === 3 ? 'grid-cols-3' : shown.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}">
			{#each shown as m (m)}
				{const { label, hint } = $derived(MOMENT_LABELS[m])}
				{#if day[m] !== null}
					<div class="flex min-h-20 flex-col items-center justify-center rounded-2xl bg-slate-100 px-2 py-3 text-center dark:bg-slate-800">
						<span class="flex items-center gap-1 text-sm text-slate-600 dark:text-slate-300"><Check class="size-4 text-emerald-600 dark:text-emerald-400" /> {label}</span>
						<span class="text-xl font-semibold">{toTime(day[m])}</span>
					</div>
				{:else}
					<button
						name="moment"
						value={m}
						disabled={pending || !place || !canPunch(day, m)}
						class="flex min-h-20 cursor-pointer flex-col items-center justify-center rounded-2xl border px-2 py-3 text-center transition disabled:cursor-not-allowed disabled:opacity-50
							{m === next ? 'border-transparent bg-brand-600 text-white shadow-md shadow-brand-600/30 hover:bg-brand-700' : 'border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}"
					>
						<span class="font-semibold">{label}</span>
						<span class="text-sm {m === next ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'}">{hint}</span>
					</button>
				{/if}
			{/each}
		</div>
	</form>
	{#if result?.punchError}
		<p class="mt-3 flex gap-2 text-sm text-red-600 dark:text-red-400" role="alert"><CircleAlert class="mt-0.5 size-4 shrink-0" /> {result.punchError}</p>
	{:else if result?.punched}
		<p class="mt-3 text-sm text-slate-600 dark:text-slate-300" role="status">{result.punched}</p>
	{/if}
</section>
