<script lang="ts">
	// Prix des repas de l'année, jour par jour, avec le montant déductible en direct.
	import { Check } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { mealExpense } from '#lib/fiscal.ts';
	import { enhanced } from '#lib/forms.ts';
	import { formatDate, formatMonthName, formatWeekday } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const error = $derived(form && 'error' in form ? form.error : null);
	const euros = (n: number) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

	// $state à l'intérieur : chaque prix tapé met à jour les montants
	const prices = $derived.by(() => {
		const typed: Record<string, string> = $state(Object.fromEntries(data.days.map((d) => [d.date, d.price?.toLocaleString('fr-FR', { useGrouping: false, minimumFractionDigits: 2 }) ?? ''])));
		return typed;
	});
	let dirty = $state(false);
	let saving = $state(false);

	const months = $derived([...new Set(data.days.map((d) => d.date.slice(0, 7)))].map((month) => ({ month, days: data.days.filter((d) => d.date.startsWith(month)) })));
	const expense = (d: (typeof data.days)[number]) => {
		const price = Number((prices[d.date] ?? '').replace(/[\s€]/g, '').replace(',', '.'));
		return price > 0 ? mealExpense(price, data.meal, d.employer) : null;
	};
	const total = $derived(data.days.reduce((s, d) => s + (expense(d) ?? 0), 0));
	const count = $derived(data.days.filter((d) => expense(d) !== null).length);
</script>

<PageHeader title="Prix des repas" subtitle="Jours sur place en {data.year}" back="/annee/frais-reels?annee={data.year}" />

<div class="mb-4 max-w-3xl space-y-2 text-sm text-slate-600 dark:text-slate-300">
	<p>Indique le prix total du repas, ticket restaurant compris, pour les jours où tu as un justificatif. Montant déduit : prix payé − {euros(data.meal)} − part de l’employeur dans le ticket.</p>
	{#if data.mode === 'none' || data.mode === 'flat'}
		<p class="text-amber-700 dark:text-amber-400">Ces prix ne sont pas comptés pour l’instant : choisis un calcul « avec justificatifs » dans les frais réels.</p>
	{/if}
</div>

{#if data.days.length === 0}
	<p class="card max-w-3xl p-4 text-sm">Aucun jour sur place en {data.year}.</p>
{:else}
	{#key data.year}
		<form
			method="POST"
			class="max-w-3xl space-y-3"
			oninput={() => (dirty = true)}
			{@attach enhanced(() => {
				saving = true;
				return async ({ result, update }) => {
					await update({ reset: false });
					saving = false;
					if (result.type === 'success') dirty = false;
				};
			})}
		>
			{#each months as m (m.month)}
				<section class="card p-4 sm:p-5">
					<h2 class="mb-2 font-semibold capitalize">{formatMonthName(m.month)}</h2>
					<ul class="divide-y divide-slate-100 text-sm dark:divide-slate-800">
						{#each m.days as d (d.date)}
							{const e = $derived(expense(d))}
							<li class="flex items-center gap-3 py-1.5">
								<label for="repas-{d.date}" class="min-w-0 flex-1"><span class="capitalize">{formatWeekday(d.date)}</span> {Number(d.date.slice(8))}<span class="block truncate text-xs text-slate-500 dark:text-slate-400">{d.place}{d.voucher ? ' · ticket' : ''}</span></label>
								<input id="repas-{d.date}" name={d.date} class="input w-24 text-right {error?.field === d.date ? 'border-red-500' : ''}" inputmode="decimal" bind:value={prices[d.date]} placeholder="0,00" aria-label="Prix du repas du {formatDate(d.date)}" aria-invalid={error?.field === d.date} />
								<output class="w-20 text-right {e ? 'font-medium' : 'text-slate-400'}">{e === null ? '–' : euros(e)}</output>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
			<div class="card sticky bottom-20 flex flex-wrap items-center gap-3 p-4 lg:bottom-4">
				<p class="mr-auto text-sm"><strong class="text-base">{euros(total)}</strong> à déduire pour {count} repas</p>
				{#if error}<span class="text-sm text-red-600 dark:text-red-400" role="alert">{error.message}</span>
				{:else if form && 'saved' in form && !dirty}<span class="text-sm text-emerald-700 dark:text-emerald-400" role="status">Enregistré.</span>{/if}
				<button class="btn-primary" disabled={saving}><Check class="size-4" /> Enregistrer</button>
			</div>
		</form>
	{/key}
{/if}
