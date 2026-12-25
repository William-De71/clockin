<script lang="ts">
	import { Check, ChevronLeft, ChevronRight, CircleAlert } from '@lucide/svelte';
	import { LEAVE_LABELS } from '#lib/balance.ts';
	import FieldError from '#lib/components/FieldError.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { enhanced } from '#lib/forms.ts';
	import { formatDate, formatDuration, formatGap, formatMonthName, formatNumber, toTime } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const b = $derived(data.balances);
	const errorIn = (section: string) => (form && 'error' in form && form.section === section ? form.error : null);
	const savedIn = (section: string) => Boolean(form && 'saved' in form && form.section === section);
	const number = (n: number | undefined) => (n === undefined ? '' : n.toLocaleString('fr-FR', { useGrouping: false }));
	const keep = () => enhanced(() => ({ update }) => update({ reset: false }));
</script>

<PageHeader title="Congés et heures" subtitle="Ce qu’il te reste, et ton compteur d’heures" back="/annee" />

<div class="mb-4 flex items-center gap-2">
	<a href="/annee/soldes?periode={data.offset - 1}" class="btn-ghost px-2.5" aria-label="Période précédente"><ChevronLeft class="size-5" /></a>
	<span class="text-center text-sm font-semibold">{data.offset === 0 ? 'Période en cours' : data.offset === -1 ? 'Période précédente' : data.offset === 1 ? 'Période suivante' : `Période ${data.offset > 0 ? '+' : '−'}${Math.abs(data.offset)}`}</span>
	<a href="/annee/soldes?periode={data.offset + 1}" class="btn-ghost px-2.5" aria-label="Période suivante"><ChevronRight class="size-5" /></a>
</div>

<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
	{#each data.leave as l (l.kind)}
		<section class="card p-4 sm:p-5">
			<h2 class="font-semibold">{LEAVE_LABELS[l.kind]}</h2>
			<p class="text-xs text-slate-500 dark:text-slate-400">du {formatDate(l.from)} au {formatDate(l.to)}</p>
			{#if l.rights}
				<p class="mt-3 text-2xl font-semibold tracking-tight {(l.left ?? 0) < 0 ? 'text-red-600 dark:text-red-400' : ''}">{formatNumber(l.left ?? 0)} j <span class="text-sm font-normal text-slate-500 dark:text-slate-400">restants</span></p>
				<dl class="mt-3 grid grid-cols-[1fr_auto] gap-y-1 text-sm">
					<dt class="text-slate-600 dark:text-slate-300">Droits</dt><dd class="text-right">{formatNumber(l.rights.allowance)}</dd>
					{#if l.rights.carry}<dt class="text-slate-600 dark:text-slate-300">Report</dt><dd class="text-right">+{formatNumber(l.rights.carry)}</dd>{/if}
					<dt class="text-slate-600 dark:text-slate-300">Pris</dt><dd class="text-right">{formatNumber(l.taken)}</dd>
					<dt class="text-slate-600 dark:text-slate-300">Prévus</dt><dd class="text-right">{formatNumber(l.planned)}</dd>
				</dl>
				{#if l.previous !== null && l.previous > 0 && !l.rights.carry}
					<p class="mt-3 text-xs text-slate-500 dark:text-slate-400">Il restait {formatNumber(l.previous)} j à la fin de la période d’avant : saisis-les en report si tu peux les garder.</p>
				{/if}
			{:else}
				<p class="mt-3 text-sm text-slate-500 dark:text-slate-400">{formatNumber(l.taken + l.planned)} j posés. Indique tes droits plus bas pour voir ce qu’il reste.</p>
			{/if}
		</section>
	{/each}
	<section class="card p-4 sm:p-5">
		<h2 class="font-semibold">Compteur d’heures</h2>
		{#if data.hours}
			<p class="text-xs text-slate-500 dark:text-slate-400">depuis le {formatDate(data.hours.from)}</p>
			<p class="mt-3 text-2xl font-semibold tracking-tight">{formatGap(data.hours.minutes)}</p>
			<p class="mt-1 text-sm text-slate-500 dark:text-slate-400">{data.hours.minutes >= 0 ? 'faites en plus de la durée prévue' : 'en moins que la durée prévue'}</p>
			{#if data.hours.recup.taken || data.hours.recup.planned}
				<dl class="mt-3 grid grid-cols-[1fr_auto] gap-y-1 text-sm">
					<dt class="text-slate-600 dark:text-slate-300">Récups prises, déjà retirées</dt><dd class="text-right">{formatDuration(data.hours.recup.taken)}</dd>
					{#if data.hours.recup.planned}
						<dt class="text-slate-600 dark:text-slate-300">Récups prévues</dt><dd class="text-right">{formatDuration(data.hours.recup.planned)}</dd>
						<dt class="text-slate-600 dark:text-slate-300">Compteur après</dt><dd class="text-right font-medium">{formatGap(data.hours.minutes - data.hours.recup.planned)}</dd>
					{/if}
				</dl>
			{/if}
			{#if data.hours.missing}
				<p class="mt-3 flex gap-2 text-sm text-amber-700 dark:text-amber-400"><CircleAlert class="mt-0.5 size-4 shrink-0" /> {data.hours.missing} jour{data.hours.missing > 1 ? 's' : ''} à compléter, pas encore compté{data.hours.missing > 1 ? 's' : ''}.</p>
			{/if}
		{:else}
			<p class="mt-3 text-sm text-slate-500 dark:text-slate-400">Indique ton temps de travail par jour plus bas pour suivre l’écart.</p>
		{/if}
	</section>
</div>

<div class="mt-6 grid items-start gap-4 lg:grid-cols-2">
	{#key data.offset}
		<form method="POST" action="?/conges&periode={data.offset}" class="card space-y-5 p-4 text-sm sm:p-6" {@attach keep()}>
			<h2 class="text-base font-semibold">Droits de la période</h2>
			{#each data.leave as l (l.kind)}
				<fieldset>
					<legend class="label">{LEAVE_LABELS[l.kind]}</legend>
					<div class="grid grid-cols-3 gap-3">
						<label class="flex flex-col justify-end text-slate-600 dark:text-slate-300">Droits (jours)<input name="{l.kind}Allowance" class="input mt-1" inputmode="decimal" value={number(l.rights?.allowance)} placeholder="non suivi" /></label>
						<label class="flex flex-col justify-end text-slate-600 dark:text-slate-300">Report (jours)<input name="{l.kind}Carry" class="input mt-1" inputmode="decimal" value={l.rights?.carry ? number(l.rights.carry) : ''} placeholder="0" /></label>
						<label class="flex flex-col justify-end text-slate-600 dark:text-slate-300">Début
							<select name="{l.kind}Start" class="input mt-1">{#each { length: 12 } as _, i (i)}<option value={i + 1} selected={b.startMonth[l.kind] === i + 1}>{formatMonthName(`2000-${String(i + 1).padStart(2, '0')}`)}</option>{/each}</select>
						</label>
					</div>
					<FieldError error={errorIn('conges')} field="{l.kind}Allowance" />
					<FieldError error={errorIn('conges')} field="{l.kind}Carry" />
				</fieldset>
			{/each}
			<label class="flex items-start gap-2"><input type="checkbox" name="saturdays" checked={b.saturdays} class="mt-0.5 rounded text-brand-600" /> <span>Congés en jours ouvrables<span class="block text-slate-500 dark:text-slate-400">Les samedis comptent : 30 jours par an au lieu de 25.</span></span></label>
			<p class="text-slate-500 dark:text-slate-400">Les droits sont repris d’une période à l’autre, pas le report.</p>
			{@render submit('conges')}
		</form>
	{/key}

	<form method="POST" action="?/heures&periode={data.offset}" class="card space-y-5 p-4 text-sm sm:p-6" {@attach keep()}>
		<h2 class="text-base font-semibold">Temps de travail d’une journée</h2>
		<div>
			<div class="space-y-3">
				{#each [...b.weekly, null] as w, i (w?.from ?? `nouvelle-${b.weekly.length}`)}
					<div class="grid grid-cols-2 gap-3">
						<label class="text-slate-600 dark:text-slate-300">{w || !i ? 'Par jour' : 'Nouvelle durée'}<input name="daily" class="input mt-1" value={w ? toTime(Math.round(w.minutes / 5)) : ''} placeholder="7:00" />{#if w}<span class="mt-1 block text-xs">soit {formatDuration(w.minutes)} par semaine</span>{/if}</label>
						<label class="text-slate-600 dark:text-slate-300">À partir du<input type="date" name="from" class="input mt-1" value={w?.from ?? ''} /></label>
					</div>
				{/each}
			</div>
			<FieldError error={errorIn('heures')} field="daily" />
			<p class="mt-2 text-slate-500 dark:text-slate-400">Le compteur démarre à la première date. Efface une durée pour la retirer.</p>
		</div>
		<div>
			<label class="label" for="opening">Compteur au départ</label>
			<input id="opening" name="opening" class="input w-32" value={b.opening ? `${b.opening < 0 ? '-' : ''}${toTime(Math.abs(b.opening))}` : ''} placeholder="0:00" />
			<p class="mt-1 text-slate-500 dark:text-slate-400">Heures déjà en plus à cette date, ou en moins avec un signe « - ».</p>
			<FieldError error={errorIn('heures')} field="opening" />
		</div>
		<p class="text-slate-500 dark:text-slate-400">Congés, RTT, maladie et fériés ne changent pas le compteur. Une « Récup d’heures » en retire le temps d’une journée, ou la moitié pour une demi-journée.</p>
		{@render submit('heures')}
	</form>
</div>

{#snippet submit(section: string)}
	<div class="flex items-center gap-3">
		<button class="btn-primary"><Check class="size-4" /> Enregistrer</button>
		{#if savedIn(section)}<span class="text-emerald-700 dark:text-emerald-400" role="status">Enregistré.</span>{/if}
	</div>
{/snippet}
