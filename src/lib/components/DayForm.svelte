<script lang="ts">
	// Saisie d'une journée : un lieu ou un statut, les horaires, avec le total en direct.
	import { Check, Eraser, Wand2 } from '@lucide/svelte';
	import { dayMinutes, staysHoliday, usualHours, type DayView, type Place, type Rules } from '#lib/calc.ts';
	import { HALF_STATUSES, STATUS_COLORS, STATUS_LABELS, STATUSES, type HalfStatus } from '#lib/constants.ts';
	import { enhanced } from '#lib/forms.ts';
	import { formatDecimal, formatDuration, formatGap, parseTime, toTime } from '#lib/format.ts';
	import type { RecupInfo } from '#lib/server/balances.ts';

	let {
		day,
		places,
		rules,
		recup,
		back
	}: { day: DayView; places: Place[]; rules: Rules; recup: RecupInfo; back: string } = $props();

	// Repartent de la valeur enregistrée quand la journée affichée change
	let choice = $derived(day.placeId ? `lieu:${day.placeId}` : day.effectiveStatus ? `statut:${day.effectiveStatus}` : '');
	let amStart = $derived(toTime(day.amStart));
	let amEnd = $derived(toTime(day.amEnd));
	let pmStart = $derived(toTime(day.pmStart));
	let pmEnd = $derived(toTime(day.pmEnd));
	let override = $derived(toTime(day.overrideMinutes));
	let half = $derived<HalfStatus | ''>(day.half ?? '');
	let pending = $state(false);
	// Gérée ici : le formulaire sert aussi sur l'accueil, qui ne reçoit pas le résultat de /jour
	let error = $state<{ field?: string; message?: string } | null>(null);

	const place = $derived(places.find((p) => choice === `lieu:${p.id}`) ?? null);
	const hours = $derived({ amStart: parseTime(amStart), amEnd: parseTime(amEnd), pmStart: parseTime(pmStart), pmEnd: parseTime(pmEnd) });
	const empty = $derived(!amStart && !amEnd && !pmStart && !pmEnd);
	const entry = $derived({ ...hours, overrideMinutes: parseTime(override), half: half || null });
	const kept = $derived(staysHoliday(day.holiday, entry, place));
	const minutes = $derived(kept ? 0 : dayMinutes(entry, place));

	/** Part de la journée prise en récup */
	const recupPart = $derived(day.weekend || day.holiday ? 0 : choice === 'statut:recup' ? 1 : place && half === 'recup' ? 0.5 : 0);

	function usual() {
		const h = usualHours(rules, place);
		amStart = toTime(h.amStart);
		amEnd = toTime(h.amEnd);
		pmStart = toTime(h.pmStart);
		pmEnd = toTime(h.pmEnd);
	}
</script>

<form
	method="POST"
	action="/jour/{day.date}?/enregistrer"
	class="space-y-5"
	{@attach enhanced(({ submitter, cancel }) => {
		if (submitter?.hasAttribute('formaction') && !confirm('Effacer la saisie de cette journée ?')) return cancel();
		pending = true;
		return async ({ result, update }) => {
			// En cas d'échec, on reste sur la page : update() irait sur celle de l'action
			error = result.type === 'failure' ? (result.data?.error ?? null) : null;
			if (result.type !== 'failure') await update({ reset: false });
			pending = false;
		};
	})}
>
	<input type="hidden" name="retour" value={back} />

	<fieldset>
		<legend class="label">Journée</legend>
		<div class="flex flex-wrap gap-2">
			{#each places as p (p.id)}{@render chip(`lieu:${p.id}`, p.name, p.color)}{/each}
			{#each STATUSES as s (s)}{@render chip(`statut:${s}`, STATUS_LABELS[s], STATUS_COLORS[s])}{/each}
		</div>
		{#if error?.field === 'choice'}<p class="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">{error.message}</p>{/if}
	</fieldset>

	{#if place}
		<div>
			<div class="grid gap-4 sm:grid-cols-2">
				<fieldset>
					<legend class="label">Matin</legend>
					<div class="flex items-center gap-2">
						<input type="time" name="amStart" class="input" bind:value={amStart} aria-label="Début du matin" />
						<span class="text-slate-400">→</span>
						<input type="time" name="amEnd" class="input" bind:value={amEnd} aria-label="Fin du matin" />
					</div>
				</fieldset>
				<fieldset>
					<legend class="label">Après-midi</legend>
					<div class="flex items-center gap-2">
						<input type="time" name="pmStart" class="input" bind:value={pmStart} aria-label="Début de l’après-midi" />
						<span class="text-slate-400">→</span>
						<input type="time" name="pmEnd" class="input" bind:value={pmEnd} aria-label="Fin de l’après-midi" />
					</div>
				</fieldset>
			</div>
			{#if error?.field && error.field !== 'choice'}<p class="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">{error.message}</p>{/if}
			<div class="mt-3 flex flex-wrap gap-2">
				{#if empty}
					<button type="button" class="btn-ghost border border-slate-300 dark:border-slate-700" onclick={usual}><Wand2 class="size-4" /> Horaires habituels</button>
				{/if}
			</div>
			{#if day.holiday}
				<p class="mt-2 text-sm text-amber-700 dark:text-amber-400">Jour férié ({day.holiday}) : {kept ? 'sans horaires, la journée reste fériée. Saisis-les si tu as vraiment travaillé.' : 'les heures travaillées comptent entièrement en plus.'}</p>
			{/if}
			{#if !kept && empty && place.fixedMinutes !== null}
				<p class="mt-2 text-sm text-slate-500 dark:text-slate-400">Sans horaires, {formatDuration(half ? minutes : place.fixedMinutes)} sont comptées pour ce lieu.</p>
			{/if}
		</div>

		<label class="flex flex-wrap items-center gap-3 text-sm text-slate-600 dark:text-slate-300">Demi-journée d’absence
			<select name="half" class="input w-44" bind:value={half}><option value="">Aucune</option>{#each HALF_STATUSES as s (s)}<option value={s}>{STATUS_LABELS[s]}</option>{/each}</select>
		</label>

		<details class="text-sm" open={Boolean(day.overrideMinutes !== null)}>
			<summary class="cursor-pointer text-slate-600 dark:text-slate-300">Imposer une durée à la place du calcul</summary>
			<div class="mt-2 flex items-center gap-3">
				<input type="time" name="override" class="input w-32" bind:value={override} aria-label="Durée imposée" />
				<span class="text-slate-500 dark:text-slate-400">Remplace le calcul. Vide : calcul automatique.</span>
			</div>
		</details>
		{#if !place.remote}
			<details class="text-sm" open={day.mealPrice !== null || error?.field === 'mealPrice'}>
				<summary class="cursor-pointer text-slate-600 dark:text-slate-300">Repas payé (frais réels)</summary>
				<div class="mt-2 flex items-center gap-3">
					<input name="mealPrice" class="input w-32" inputmode="decimal" value={day.mealPrice?.toLocaleString('fr-FR', { minimumFractionDigits: 2 }) ?? ''} placeholder="0,00" aria-label="Prix du repas en euros" />
					<span class="text-slate-500 dark:text-slate-400">Prix total en euros, si tu gardes le ticket de caisse.</span>
				</div>
			</details>
		{/if}
	{/if}

	{#if recupPart}
		<p class="text-sm text-slate-600 dark:text-slate-300">
			{#if recup.daily === null}
				Pour que la récup soit retirée du compteur, <a href="/annee/soldes" class="underline">indique ton temps de travail par jour</a>.
			{:else}
				{recupPart === 1 ? 'Journée' : 'Demi-journée'} de récup : {formatDuration(Math.round(recup.daily * recupPart))} à prendre sur ton compteur{recup.counter === null ? '' : ` (${formatGap(recup.counter)} aujourd’hui)`}.
			{/if}
		</p>
	{/if}

	<div>
		<label class="label" for="note-{day.date}">Note</label>
		<input id="note-{day.date}" name="note" class="input" value={day.note} maxlength="500" placeholder="Facultatif" />
	</div>

	<div class="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
		{#if place}
			<p class="mr-auto"><span class="text-xl font-semibold">{formatDuration(minutes)}</span> <span class="text-sm text-slate-500 dark:text-slate-400">soit {formatDecimal(minutes)}</span></p>
		{:else}
			<span class="mr-auto"></span>
		{/if}
		<!-- Enregistrer est le premier dans le code : c'est lui que déclenche la touche Entrée -->
		<button class="btn-primary order-last" disabled={pending || !choice}><Check class="size-4" /> Enregistrer</button>
		{#if day.filled}
			<button class="btn-danger" formaction="/jour/{day.date}?/effacer" formnovalidate disabled={pending}><Eraser class="size-4" /> Effacer</button>
		{/if}
	</div>
</form>

{#snippet chip(value: string, label: string, color: string)}
	<label class="flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-500
		{choice === value ? 'border-brand-600 bg-brand-50 text-brand-700 dark:border-brand-500 dark:bg-brand-500/15 dark:text-brand-100' : 'border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}">
		<input type="radio" name="choice" {value} bind:group={choice} class="sr-only" />
		<span class="size-2.5 shrink-0 rounded-full" style="background:{color}"></span>{label}
	</label>
{/snippet}
