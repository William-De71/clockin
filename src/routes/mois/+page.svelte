<script lang="ts">
	import { CalendarRange, Download, Ticket } from '@lucide/svelte';
	import DayBadge from '#lib/components/DayBadge.svelte';
	import MonthNav from '#lib/components/MonthNav.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Tiles from '#lib/components/Tiles.svelte';
	import { formatDuration, formatDecimal, formatGap, formatKm, formatMonthName, formatNumber, formatWeekday, toTime } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type Week = (typeof data.weeks)[number];

	const range = (a: number | null, b: number | null) => (a === null ? '' : `${toTime(a)} – ${b === null ? '…' : toTime(b)}`);
	/** « du 7 au 13 décembre » : seulement les jours du mois affiché */
	const dates = (w: Week) => {
		const [first, last] = [w.days[0], w.days.at(-1)!].map((d) => Number(d.date.slice(8)));
		return `${first === last ? `le ${first}` : `du ${first} au ${last}`} ${formatMonthName(data.month)}`;
	};
</script>

<PageHeader title="Mois">
	{#snippet actions()}
		<a href="/periode" class="btn-ghost border border-slate-300 dark:border-slate-700"><CalendarRange class="size-4" /> Remplir une période</a>
		<a href="/export?mois={data.month}" data-sveltekit-reload class="btn-ghost border border-slate-300 dark:border-slate-700"><Download class="size-4" /> CSV</a>
	{/snippet}
</PageHeader>

<MonthNav month={data.month} href={(m) => `/mois?mois=${m}`} />
<Tiles total={data.total} />

<!-- Un bloc par semaine : l'en-tête (numéro, dates, totaux) est au-dessus de ses jours -->
<div class="mt-6 space-y-5">
	{#each data.weeks as w (w.days[0].date)}
		{@render week(w, w.days.some((d) => d.date === data.today), w.days.filter((d) => !d.weekend || d.filled), w.days.filter((d) => d.weekend && !d.filled))}
	{/each}
</div>

{#snippet week(w: Week, current: boolean, shown: Week['days'], free: Week['days'])}
	<section class="card overflow-hidden {current ? '!border-brand-500' : ''}" aria-label="Semaine {w.number}">
		<header class="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-slate-200 bg-slate-100 px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
			<div>
				<h2 class="font-semibold">Semaine {w.number}{#if current}<span class="ml-2 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-medium text-white">en cours</span>{/if}</h2>
				<p class="text-xs text-slate-600 dark:text-slate-400">{dates(w)}</p>
			</div>
			<div class="ml-auto text-right">
				<p><span class="text-lg font-semibold">{formatDuration(w.total.minutes)}</span>{#if w.total.minutes}<span class="text-sm text-slate-600 dark:text-slate-400">&nbsp;soit {formatDecimal(w.total.minutes)}</span>{/if}</p>
				{#if w.total.minutes || w.total.km}<p class="text-xs text-slate-600 dark:text-slate-400">
					{w.total.vouchers} ticket{w.total.vouchers > 1 ? 's' : ''} · {formatNumber(w.total.trips)} AR · {formatKm(w.total.km)}
				</p>{/if}
				{#if w.gap !== null}<p class="text-xs font-medium {w.gap < 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}">écart de la semaine : {formatGap(w.gap)}</p>{/if}
				{#if w.fullMinutes !== null && w.fullMinutes !== w.total.minutes}
					<p class="text-xs text-slate-600 dark:text-slate-400">semaine entière : {formatDuration(w.fullMinutes)}</p>
				{/if}
			</div>
		</header>

		<ul class="divide-y divide-slate-100 text-sm dark:divide-slate-800">
			{#each shown as d (d.date)}
				<li>
					<a href="/jour/{d.date}" class="flex items-center gap-2 px-4 py-3 hover:bg-slate-50 lg:gap-3 lg:py-2.5 dark:hover:bg-slate-800/50 {d.date === data.today ? 'bg-brand-50/70 dark:bg-brand-500/10' : ''}">
						<span class="w-13 shrink-0 whitespace-nowrap {d.date === data.today ? 'font-semibold' : 'text-slate-600 dark:text-slate-400'}">{formatWeekday(d.date)} {Number(d.date.slice(8))}</span>
						<span class="min-w-0 flex-1">
							<span class="flex min-w-0 flex-wrap items-center gap-2"><DayBadge day={d} missing={d.missing} /></span>
							{#if d.amStart !== null || d.pmStart !== null}<span class="mt-0.5 flex flex-wrap gap-x-3 text-xs whitespace-nowrap text-slate-500 lg:hidden dark:text-slate-400"><span>{range(d.amStart, d.amEnd)}</span><span>{range(d.pmStart, d.pmEnd)}</span></span>{/if}
							{#if d.note}<span class="mt-0.5 block truncate text-xs text-slate-500 italic dark:text-slate-400">{d.note}</span>{/if}
						</span>
						<span class="hidden w-28 shrink-0 lg:block">{range(d.amStart, d.amEnd)}</span>
						<span class="hidden w-28 shrink-0 lg:block">{range(d.pmStart, d.pmEnd)}</span>
						<span class="hidden w-16 shrink-0 text-right text-slate-500 lg:block dark:text-slate-400">{d.trips ? formatKm(d.kmOut + d.kmBack) : ''}</span>
						<span class="flex w-5 shrink-0 justify-center lg:w-12">{#if d.voucher}<Ticket class="size-4 text-brand-600 dark:text-brand-500" aria-label="Ticket restaurant" />{/if}</span>
						<span class="w-13 shrink-0 text-right font-medium whitespace-nowrap lg:w-16">{d.minutes ? formatDuration(d.minutes) : ''}</span>
					</a>
				</li>
			{/each}
			{#if free.length}
				<li class="flex items-center gap-3 px-4 py-2 text-xs text-slate-500 dark:text-slate-400">
					<span>Week-end</span>
					{#each free as d (d.date)}<a href="/jour/{d.date}" class="py-1 hover:underline">{formatWeekday(d.date)} {Number(d.date.slice(8))}{d.holiday ? ` (${d.holiday})` : ''}</a>{/each}
				</li>
			{/if}
		</ul>
	</section>
{/snippet}
