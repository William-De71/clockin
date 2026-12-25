<script lang="ts">
	// Les huit indicateurs du tableur, pour un mois ou une année.
	import type { Summary } from '#lib/calc.ts';
	import { formatDecimal, formatDuration, formatKm, formatNumber } from '#lib/format.ts';

	let { total }: { total: Summary } = $props();

	const days = (n: number) => (n > 1 ? 'jours' : 'jour');
	const tiles = $derived([
		{ label: 'Jours travaillés', value: formatNumber(total.worked), hint: `sur ${total.theoretical} théoriques` },
		{ label: 'Télétravail', value: formatNumber(total.remote), hint: days(total.remote) },
		{ label: 'Congés', value: formatNumber(total.leave + total.seniority), hint: `${days(total.leave + total.seniority)}${total.seniority ? `, dont ${formatNumber(total.seniority)} d’ancienneté` : ''}` },
		{ label: 'Absent NR', value: formatNumber(total.absent), hint: days(total.absent) },
		{ label: 'Tickets restaurant', value: formatNumber(total.vouchers), hint: '' },
		{ label: 'Trajets', value: formatNumber(total.trips), hint: total.trips > 1 ? 'allers-retours' : 'aller-retour' },
		{ label: 'Distance', value: formatKm(total.km), hint: '' }
	]);
</script>

<div class="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
	<div class="card !border-transparent bg-gradient-to-br from-brand-600 to-cyan-800 p-4 text-white sm:p-5">
		<p class="text-sm text-white/85">Total heures</p>
		<p class="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{formatDuration(total.minutes)}</p>
		<p class="text-xs text-white/85">soit {formatDecimal(total.minutes)}</p>
	</div>
	{#each tiles as t (t.label)}
		<div class="card p-4 sm:p-5">
			<p class="text-sm text-slate-500 dark:text-slate-400">{t.label}</p>
			<p class="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{t.value}</p>
			<p class="text-xs text-slate-500 dark:text-slate-400">{t.hint}</p>
		</div>
	{/each}
</div>
