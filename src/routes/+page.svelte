<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { CircleAlert, FileUp, MapPin } from '@lucide/svelte';
	import DayBadge from '#lib/components/DayBadge.svelte';
	import DayForm from '#lib/components/DayForm.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import PunchCard from '#lib/components/PunchCard.svelte';
	import Tiles from '#lib/components/Tiles.svelte';
	import { LEAVE_LABELS } from '#lib/balance.ts';
	import { formatDuration, formatGap, formatLongDate, formatMonth, formatNumber, formatWeekday, todayISO } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const weekMinutes = $derived(data.week.reduce((s, d) => s + d.minutes, 0));
</script>

<!-- Application restée ouverte la nuit : passe au jour courant quand on y revient -->
<svelte:document onvisibilitychange={() => document.visibilityState === 'visible' && data.today !== todayISO() && invalidateAll()} />

<PageHeader title="Ma journée" subtitle={formatLongDate(data.today)} />

{#if !data.ready}
	<EmptyState icon={MapPin} title="Bienvenue !">
		<p>Reprends ton tableur de suivi (lieux et journées sont créés tout seuls), ou commence en ajoutant tes lieux de travail.</p>
		<div class="mt-5 flex flex-wrap justify-center gap-2">
			<a href="/import" class="btn-primary"><FileUp class="size-4" /> Importer mon tableur</a>
			<a href="/reglages/lieux/nouveau" class="btn-ghost border border-slate-300 dark:border-slate-700">Ajouter un lieu</a>
		</div>
	</EmptyState>
{:else}
	{#if data.missing.length}
		<div class="card mb-4 flex items-start gap-3 border-amber-200 bg-amber-50 p-4 text-sm dark:border-amber-500/30 dark:bg-amber-500/10">
			<CircleAlert class="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
			<div class="min-w-0">
				<p class="font-medium">{data.missing.length} jour{data.missing.length > 1 ? 's' : ''} à compléter</p>
				<p class="mt-1 flex flex-wrap gap-x-3 gap-y-1">
					{#each data.missing.slice(0, 8) as d (d)}<a class="underline underline-offset-2" href="/jour/{d}?retour=/">{formatWeekday(d)} {d.slice(8)}/{d.slice(5, 7)}</a>{/each}
					{#if data.missing.length > 8}<span>…</span>{/if}
				</p>
			</div>
		</div>
	{/if}

	{#if !data.day.status}
		<PunchCard day={data.day} places={data.places} punches={data.rules.punches} suggested={data.suggested} result={form} />
	{/if}

	<div class="grid items-start gap-4 grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
		<section class="card p-4 sm:p-6"><DayForm day={data.day} places={data.places} rules={data.rules} recup={data.recup} back="/" /></section>

		<section class="card p-4 sm:p-6">
			<div class="mb-2 flex items-baseline justify-between">
				<h2 class="font-semibold">Cette semaine</h2>
				<span class="font-semibold">{formatDuration(weekMinutes)}</span>
			</div>
			<ul class="divide-y divide-slate-100 text-sm dark:divide-slate-800">
				{#each data.week as d (d.date)}
					{#if !d.weekend || d.filled}
						<li>
							<a href="/jour/{d.date}?retour=/" class="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50">
								<span class="w-14 shrink-0 {d.date === data.today ? 'font-semibold text-brand-700 dark:text-brand-100' : 'text-slate-500 dark:text-slate-400'}">{formatWeekday(d.date)} {Number(d.date.slice(8))}</span>
								<span class="min-w-0 flex-1"><DayBadge day={d} /></span>
								<span class="shrink-0">{d.minutes ? formatDuration(d.minutes) : '—'}</span>
							</a>
						</li>
					{/if}
				{/each}
			</ul>
		</section>
	</div>

	{#if data.balances.hours || data.balances.leave.length}
		<a href="/annee/soldes" class="card mt-4 flex flex-wrap gap-x-10 gap-y-3 p-4 hover:bg-slate-50 sm:px-6 dark:hover:bg-slate-800/50">
			{#each data.balances.leave as l (l.kind)}
				<span><span class="block text-sm text-slate-500 dark:text-slate-400">{LEAVE_LABELS[l.kind]} restants</span><span class="font-semibold">{formatNumber(l.left ?? 0)} j</span></span>
			{/each}
			{#if data.balances.hours}
				<span><span class="block text-sm text-slate-500 dark:text-slate-400">Compteur d’heures</span><span class="font-semibold">{formatGap(data.balances.hours.minutes)}</span></span>
			{/if}
		</a>
	{/if}

	<h2 class="mt-8 mb-3 px-1 font-semibold capitalize"><a href="/mois" class="hover:underline">{formatMonth(data.today.slice(0, 7))}</a></h2>
	<Tiles total={data.month} />
{/if}
