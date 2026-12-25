<script lang="ts">
	import { ChevronLeft, ChevronRight, Download, FileText, Scale } from '@lucide/svelte';
	import type { Summary } from '#lib/calc.ts';
	import ColumnChart from '#lib/components/ColumnChart.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Tiles from '#lib/components/Tiles.svelte';
	import { formatDecimal, formatDuration, formatGap, formatKm, formatMonth, formatMonthName, formatNumber, formatShortMonth } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const year = $derived(Number(data.year));
	// Ancienneté, RTT, maladie, récupération et écart : seulement s'ils servent
	type Row = Summary & { gap: number | null };
	const COLUMNS = $derived<{ label: string; value: (s: Row) => string }[]>([
		{ label: 'Théoriques', value: (s) => String(s.theoretical) },
		{ label: 'Travaillés', value: (s) => String(s.worked) },
		{ label: 'Télétravail', value: (s) => String(s.remote) },
		{ label: 'Congés', value: (s) => formatNumber(s.leave) },
		...(data.total.seniority ? [{ label: 'Ancienneté', value: (s: Summary) => formatNumber(s.seniority) }] : []),
		...(data.total.rtt ? [{ label: 'RTT', value: (s: Summary) => formatNumber(s.rtt) }] : []),
		...(data.total.recup ? [{ label: 'Récup.', value: (s: Summary) => formatNumber(s.recup) }] : []),
		...(data.total.sick ? [{ label: 'Maladie', value: (s: Summary) => formatNumber(s.sick) }] : []),
		{ label: 'Absent NR', value: (s) => formatNumber(s.absent) },
		{ label: 'Heures', value: (s) => formatDecimal(s.minutes) },
		...(data.total.gap !== null ? [{ label: 'Écart', value: (s: { gap: number | null }) => (s.gap === null ? '–' : formatGap(s.gap)) }] : []),
		{ label: 'Tickets', value: (s) => String(s.vouchers) },
		{ label: 'Trajets', value: (s) => formatNumber(s.trips) },
		{ label: 'Distance', value: (s) => formatKm(s.km) }
	]);
</script>

<PageHeader title="Année">
	{#snippet actions()}
		<a href="/annee/soldes" class="btn-ghost border border-slate-300 dark:border-slate-700"><Scale class="size-4" /> Congés et heures</a>
		<a href="/annee/frais-reels?annee={data.year}" class="btn-ghost border border-slate-300 dark:border-slate-700"><FileText class="size-4" /> Frais réels</a>
		<a href="/export?annee={data.year}" data-sveltekit-reload class="btn-ghost border border-slate-300 dark:border-slate-700"><Download class="size-4" /> CSV</a>
	{/snippet}
</PageHeader>

<div class="mb-4 flex items-center gap-2">
	<a href="/annee?annee={year - 1}" class="btn-ghost px-2.5" aria-label="Année précédente"><ChevronLeft class="size-5" /></a>
	<span class="min-w-16 text-center font-semibold">{data.year}</span>
	<a href="/annee?annee={year + 1}" class="btn-ghost px-2.5" aria-label="Année suivante"><ChevronRight class="size-5" /></a>
</div>

<Tiles total={data.total} />

<div class="mt-6 grid items-start gap-4 grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
	<section class="card p-4 sm:p-6">
		<h2 class="mb-4 font-semibold">Heures par mois</h2>
		<ColumnChart
			label="Heures travaillées par mois en {data.year}"
			labels={data.months.map((m) => formatShortMonth(m.month))}
			tooltipLabels={data.months.map((m) => formatMonth(m.month))}
			series={[{ name: 'Heures', color: 'var(--series-1)', values: data.months.map((m) => m.minutes / 60) }]}
			format={(h) => formatDuration(Math.round(h * 60))}
			formatAxis={(h) => `${h} h`}
		/>
	</section>
	<section class="card p-4 sm:p-6">
		<h2 class="mb-3 font-semibold">Par lieu</h2>
		{#each data.places as p (p.name)}
			<div class="flex items-center gap-3 py-2 text-sm">
				<span class="size-2.5 shrink-0 rounded-full" style="background:{p.color}"></span>
				<span class="min-w-0 flex-1 truncate">{p.name}</span>
				<span class="shrink-0 text-right">{p.days} j<span class="block text-xs text-slate-500 dark:text-slate-400">{formatDuration(p.minutes)}</span></span>
			</div>
		{:else}
			<p class="text-sm text-slate-500 dark:text-slate-400">Aucune journée saisie en {data.year}.</p>
		{/each}
	</section>
</div>

<div class="card mt-4 overflow-x-auto">
	<table class="w-full text-right text-sm whitespace-nowrap">
		<thead class="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
			<tr><th class="sticky left-0 bg-white px-4 py-3 text-left font-medium dark:bg-slate-900">Mois</th>{#each COLUMNS as c (c.label)}<th class="px-3 font-medium">{c.label}</th>{/each}</tr>
		</thead>
		<tbody class="divide-y divide-slate-100 dark:divide-slate-800">
			{#each data.months as m (m.month)}
				<tr>
					<th class="sticky left-0 bg-white px-4 py-2.5 text-left font-medium capitalize dark:bg-slate-900"><a href="/mois?mois={m.month}" class="hover:underline">{formatMonthName(m.month)}</a></th>
					{#each COLUMNS as c (c.label)}<td class="px-3">{c.value(m)}</td>{/each}
				</tr>
			{/each}
		</tbody>
		<tfoot class="border-t border-slate-300 font-semibold dark:border-slate-700">
			<tr><th class="sticky left-0 bg-white px-4 py-3 text-left dark:bg-slate-900">Total</th>{#each COLUMNS as c (c.label)}<td class="px-3">{c.value(data.total)}</td>{/each}</tr>
		</tfoot>
	</table>
</div>
