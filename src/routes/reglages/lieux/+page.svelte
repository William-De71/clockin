<script lang="ts">
	import { ChevronRight, MapPin, Plus } from '@lucide/svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { formatDuration, formatKm } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<PageHeader title="Lieux de travail" back="/reglages">
	{#snippet actions()}<a href="/reglages/lieux/nouveau" class="btn-primary"><Plus class="size-4" /> Ajouter</a>{/snippet}
</PageHeader>

{#if data.places.length === 0}
	<EmptyState icon={MapPin} title="Aucun lieu"><p>Ajoute par exemple ton bureau et le télétravail.</p></EmptyState>
{:else}
	<div class="card divide-y divide-slate-200 dark:divide-slate-800">
		{#each data.places as p (p.id)}
			<a href="/reglages/lieux/{p.id}" class="flex items-center gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 {p.archived ? 'opacity-60' : ''}">
				<span class="size-3 shrink-0 rounded-full" style="background:{p.color}"></span>
				<span class="min-w-0 flex-1">
					<span class="block font-medium">{p.name}{p.archived ? ' · archivé' : ''}</span>
					<span class="block text-sm text-slate-500 dark:text-slate-400">{[p.remote && 'télétravail', p.fixedMinutes !== null && `${formatDuration(p.fixedMinutes)} par défaut`, p.kmOneWay ? `${formatKm(p.kmOneWay)} aller` : 'sans trajet', p.voucher ? 'ticket restaurant' : 'sans ticket'].filter(Boolean).join(' · ')}</span>
				</span>
				<ChevronRight class="size-5 text-slate-400" />
			</a>
		{/each}
	</div>
{/if}
