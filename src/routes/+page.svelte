<script lang="ts">
	import { CircleAlert, FileUp, MapPin } from '@lucide/svelte';
	import DayBadge from '#lib/components/DayBadge.svelte';
	import DayForm from '#lib/components/DayForm.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Tiles from '#lib/components/Tiles.svelte';
	import { formatDuration, formatLongDate, formatMonth, formatWeekday } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const weekMinutes = $derived(data.week.reduce((s, d) => s + d.minutes, 0));
</script>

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

	<div class="grid items-start gap-4 grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
		<section class="card p-4 sm:p-6"><DayForm day={data.day} places={data.places} rules={data.rules} isToday back="/" /></section>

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

	<h2 class="mt-8 mb-3 px-1 font-semibold capitalize"><a href="/mois" class="hover:underline">{formatMonth(data.today.slice(0, 7))}</a></h2>
	<Tiles total={data.month} />
{/if}
