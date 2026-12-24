<script lang="ts">
	import type { DayView } from '#lib/calc.ts';
	import { STATUS_COLORS, STATUS_LABELS } from '#lib/constants.ts';

	let { day, missing = false }: { day: DayView; missing?: boolean } = $props();
	const color = $derived(day.place?.color ?? (day.effectiveStatus ? STATUS_COLORS[day.effectiveStatus] : null));
	const label = $derived(day.place?.name ?? (day.effectiveStatus ? STATUS_LABELS[day.effectiveStatus] : ''));
</script>

{#if color}
	<span class="inline-flex max-w-full min-w-0 items-center gap-2">
		<span class="size-2.5 shrink-0 rounded-full" style="background:{color}"></span>
		<span class="truncate">{label}{#if day.effectiveStatus === 'ferie' && day.holiday}<span class="text-slate-500 dark:text-slate-400">&nbsp;· {day.holiday}</span>{/if}{#if day.half}<span class="text-slate-500 dark:text-slate-400">&nbsp;· ½ {STATUS_LABELS[day.half]}</span>{/if}</span>
	</span>
{/if}
{#if missing}
	<span class="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">{day.place ? 'heures à saisir' : 'à saisir'}</span>
{/if}
