<script lang="ts">
	import { ChevronLeft, ChevronRight, MapPin } from '@lucide/svelte';
	import DayForm from '#lib/components/DayForm.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { addDays, formatDate, formatLongDate } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const query = $derived(data.back === '/' ? '?retour=/' : '');
	const title = $derived(formatLongDate(data.day.date));
</script>

<PageHeader title={title[0].toUpperCase() + title.slice(1)} subtitle={data.day.holiday ? `Jour férié : ${data.day.holiday}` : undefined} back={data.back}>
	{#snippet actions()}
		<a href="/jour/{addDays(data.day.date, -1)}{query}" class="btn-ghost px-2.5" aria-label="Jour précédent, {formatDate(addDays(data.day.date, -1))}"><ChevronLeft class="size-5" /></a>
		<a href="/jour/{addDays(data.day.date, 1)}{query}" class="btn-ghost px-2.5" aria-label="Jour suivant, {formatDate(addDays(data.day.date, 1))}"><ChevronRight class="size-5" /></a>
	{/snippet}
</PageHeader>

<div class="card max-w-3xl p-4 sm:p-6">
	{#if data.places.length === 0}
		<p class="mb-4 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><MapPin class="size-4" /> Aucun lieu de travail : <a href="/reglages/lieux/nouveau" class="underline">en ajouter un</a></p>
	{/if}
	{#key data.day.date}
		<DayForm day={data.day} places={data.places} rules={data.rules} isToday={data.isToday} back={data.back} />
	{/key}
</div>
