<script lang="ts">
	import { Check, ChevronLeft, ChevronRight, CircleAlert, FileText, Receipt } from '@lucide/svelte';
	import FieldError from '#lib/components/FieldError.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { MAX_KM, MEAL_MODE_LABELS, MEAL_MODES, POWER_LABELS, POWERS, ticketSteps, type FiscalMonth, type Tier } from '#lib/fiscal.ts';
	import { enhanced } from '#lib/forms.ts';
	import { formatKm, formatMonthName, formatNumber } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const year = $derived(Number(data.year));
	const p = $derived(data.params);
	const r = $derived(data.report);
	const error = $derived(form && 'error' in form ? form.error : null);

	const euros = (n: number, digits = 2) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })} €`;
	const input = (n: number) => (n ? n.toLocaleString('fr-FR', { useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 3 }) : '');
	const monthName = (m: number) => formatMonthName(`${data.year}-${String(m).padStart(2, '0')}`);

	// Champs dépendants : suivent la case cochée, avant même l'enregistrement
	let over40 = $derived(p.over40);
	let mealMode = $derived(p.mealMode);
	const flat = $derived(mealMode === 'flat' || mealMode === 'mixed');
	const receipts = $derived(mealMode === 'receipts' || mealMode === 'mixed');
	const mealHint = $derived(
		p.mealMode === 'none' ? 'non demandés' : p.mealMode === 'flat' ? 'sans justificatif' : `${r.total.receipts} avec justificatif${p.mealMode === 'mixed' ? ', forfait les autres jours' : ''}`
	);
	let dirty = $state(false);
	let saving = $state(false);

	const COLUMNS: { label: string; value: (m: Omit<FiscalMonth, 'month'>) => string }[] = [
		{ label: 'Travaillés', value: (m) => String(m.worked) },
		{ label: 'Sur place', value: (m) => String(m.onSite) },
		{ label: 'Télétravail', value: (m) => String(m.remote) },
		{ label: 'Allers-retours', value: (m) => formatNumber(m.trips) },
		{ label: 'Distance retenue', value: (m) => formatKm(m.km) },
		{ label: 'Part. transport', value: (m) => euros(m.transport) },
		{ label: 'Forfait télétravail', value: (m) => euros(m.telework) },
		{ label: 'Repas', value: (m) => euros(m.meals) },
		{ label: 'Tickets', value: (m) => String(m.vouchers) },
		{ label: 'Tickets, employeur', value: (m) => euros(m.ticket) },
		{ label: 'Tickets, salarié', value: (m) => euros(m.ticketOwn) }
	];
</script>

<PageHeader title="Frais réels" subtitle="Déclaration {year + 1} des revenus {data.year}" back="/annee?annee={data.year}">
	{#snippet actions()}
		{#if dirty}
			<span class="btn-primary pointer-events-none opacity-50" title="Enregistre d’abord les changements"><FileText class="size-4" /> Rapport PDF</span>
		{:else}
			<a href="/annee/frais-reels/pdf?annee={data.year}" data-sveltekit-reload class="btn-primary"><FileText class="size-4" /> Rapport PDF</a>
		{/if}
	{/snippet}
</PageHeader>

<div class="mb-4 flex items-center gap-2">
	<a href="/annee/frais-reels?annee={year - 1}" class="btn-ghost px-2.5" aria-label="Année précédente"><ChevronLeft class="size-5" /></a>
	<span class="min-w-16 text-center font-semibold">{data.year}</span>
	<a href="/annee/frais-reels?annee={year + 1}" class="btn-ghost px-2.5" aria-label="Année suivante"><ChevronRight class="size-5" /></a>
</div>

<div class="mb-4 space-y-2 text-sm">
	{#if data.days === 0}
		{@render warning(`Aucune journée travaillée en ${data.year} : saisis ou importe tes journées pour obtenir le calcul.`)}
	{:else if data.unfinished}
		{@render warning(`L’année ${data.year} n’est pas terminée : le résultat est provisoire.`)}
	{/if}
	{#if !r.rates.official}
		{@render warning(`Clockin ne connaît pas encore les barèmes ${data.year} : il utilise ceux de ${r.rates.from}. Vérifie-les sur impots.gouv.fr avant de déclarer.`)}
	{/if}
	{#if r.kmLost > 0}
		{@render warning(`${formatKm(r.kmLost)} ne sont pas retenus : l’administration limite chaque trajet à ${MAX_KM} km, sauf circonstances particulières (voir « Trajets »).`)}
	{/if}
</div>

<div class="grid grid-cols-2 gap-3 lg:grid-cols-5">
	{@render tile(`À déclarer, case ${r.expensesBox}`, euros(r.expenses, 0), 'frais réels', true)}
	{@render tile('Trajets', euros(r.mileage), r.formula)}
	{@render tile('Télétravail', euros(r.total.telework), p.teleworkPaid ? 'allocation de l’employeur' : `${r.total.remote} jours`)}
	{@render tile('Repas', euros(r.total.meals), mealHint)}
	{@render tile(`À ajouter aux salaires, case ${r.incomeBox}`, euros(r.income, 0), 'participation transport')}
</div>

{#key data.year}
	<form
		method="POST"
		class="mt-6 grid items-start gap-4 lg:grid-cols-2"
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
		<fieldset class="card space-y-4 p-4 text-sm sm:p-5">
			<legend class="float-left mb-3 w-full text-base font-semibold">Trajets</legend>
			<div class="clear-both grid gap-3 sm:grid-cols-2">
				<label><span class="label">Puissance fiscale</span>
					<select name="power" class="input">{#each POWERS as v (v)}<option value={v} selected={v === p.power}>{POWER_LABELS[v]}</option>{/each}</select>
				</label>
				<label><span class="label">Véhicule (facultatif)</span><input name="vehicle" class="input" maxlength="80" value={p.vehicle} placeholder="Modèle, immatriculation" /></label>
			</div>
			<label class="flex items-center gap-2"><input type="checkbox" name="electric" checked={p.electric} class="rounded text-brand-600" /> Voiture 100 % électrique (barème majoré de 20 %)</label>
			{#if data.places.length}
				<div>
					<p class="label">Trajets à déduire</p>
					{#each data.places as place (place.id)}
						<input type="hidden" name="listed" value={place.id} />
						<label class="flex items-center gap-2 py-1"><input type="checkbox" name="place" value={place.id} checked={!p.excluded.includes(place.id)} class="rounded text-brand-600" /> {place.name} <span class="text-slate-500 dark:text-slate-400">({formatKm(place.kmOneWay)} l’aller)</span></label>
					{/each}
					<p class="mt-1 text-slate-500 dark:text-slate-400">Décoche les déplacements remboursés par ton employeur.</p>
				</div>
			{/if}
			<label class="flex items-start gap-2"><input type="checkbox" name="over40" bind:checked={over40} class="mt-0.5 rounded text-brand-600" /> <span>Compter la distance au-delà de {MAX_KM} km par trajet<span class="block text-slate-500 dark:text-slate-400">Seulement si des circonstances particulières l’expliquent (emploi, famille…) : l’administration demande de les justifier.</span></span></label>
			<label class={over40 ? 'block' : 'hidden'}><span class="label">Justification, reprise dans le rapport</span><textarea name="justification" rows="4" maxlength="2000" class="input">{p.justification}</textarea></label>
			{@render tier('transport', 'Participation de l’employeur par aller-retour', p.transport)}
		</fieldset>

		<div class="space-y-4">
			<fieldset class="card space-y-4 p-4 text-sm sm:p-5">
				<legend class="float-left mb-3 w-full text-base font-semibold">Télétravail</legend>
				<label class="clear-both flex items-start gap-2"><input type="checkbox" name="teleworkPaid" checked={p.teleworkPaid} class="mt-0.5 rounded text-brand-600" /> <span>Mon employeur me verse une allocation de télétravail<span class="block text-slate-500 dark:text-slate-400">Elle n’est pas imposable, mais il n’y a alors rien à déduire.</span></span></label>
				<label class="block"><span class="label">Forfait par jour (€)</span><input name="teleworkDay" class="input w-32" inputmode="decimal" value={input(r.teleworkDay)} /></label>
				<FieldError {error} field="teleworkDay" />
			</fieldset>
			<fieldset class="card space-y-4 p-4 text-sm sm:p-5">
				<legend class="float-left mb-3 w-full text-base font-semibold">Repas</legend>
				<label class="clear-both block"><span class="label">Repas à déduire</span>
					<select name="mealMode" class="input" bind:value={mealMode}>{#each MEAL_MODES as v (v)}<option value={v}>{MEAL_MODE_LABELS[v]}</option>{/each}</select>
				</label>
				{#if mealMode !== 'none'}
					<div class="space-y-2 text-slate-500 dark:text-slate-400">
						{#if receipts}<p>Avec justificatif : prix payé − {euros(r.meal)} − part de l’employeur dans le ticket. Garde les tickets de caisse.</p>{/if}
						{#if flat}<p>Sans justificatif : {euros(r.meal)} − part de l’employeur dans le ticket, par jour sur place. Seulement s’il n’y a pas de cantine sur place ou à proximité.</p>{/if}
						<p>Ta part du ticket ne change pas le calcul.</p>
					</div>
				{/if}
				{#if receipts}
					{#if dirty}<p class="text-slate-500 dark:text-slate-400">Enregistre pour saisir le prix des repas.</p>
					{:else}<a href="/annee/frais-reels/repas?annee={data.year}" class="btn-ghost border border-slate-300 dark:border-slate-700"><Receipt class="size-4" /> Saisir le prix des repas</a>{/if}
				{/if}
				<label class={mealMode !== 'none' ? 'block' : 'hidden'}><span class="label">Valeur d’un repas au foyer (€)</span><input name="meal" class="input w-32" inputmode="decimal" value={input(r.meal)} /></label>
				<FieldError {error} field="meal" />
				{@render tier('ticket', 'Ticket restaurant : part de l’employeur', p.ticket)}
				{@render tier('ticketOwn', 'Ticket restaurant : ta part', p.ticketOwn)}
				{#if p.ticket.amount || p.ticket.later || p.ticketOwn.amount || p.ticketOwn.later}
					<ul class="space-y-1 text-slate-500 dark:text-slate-400">
						{#each ticketSteps(p, r.meal) as s (s.month)}
							<li>{s.month > 1 ? `Dès ${monthName(s.month)}, ticket` : 'Ticket'} de <strong>{euros(s.price)}</strong>{#if p.mealMode === 'flat' || p.mealMode === 'mixed'}{' '}: {euros(s.deductible)} à déduire par repas sans justificatif ({euros(r.meal)} − {euros(s.employer)}){/if}</li>
						{/each}
						{#if p.mealMode === 'flat' || p.mealMode === 'mixed'}<li>Jour sur place sans ticket ni justificatif : {euros(r.meal)} à déduire.</li>{/if}
					</ul>
				{/if}
			</fieldset>
			<fieldset class="card space-y-4 p-4 text-sm sm:p-5">
				<legend class="float-left mb-3 w-full text-base font-semibold">Rapport</legend>
				<div class="clear-both grid gap-3 sm:grid-cols-2">
					<label><span class="label">Nom (facultatif)</span><input name="name" class="input" maxlength="80" value={p.name} autocomplete="name" /></label>
					<label><span class="label">Déclarant</span>
						<select name="declarant" class="input"><option value="1" selected={p.declarant === 1}>Déclarant 1 (1AJ, 1AK)</option><option value="2" selected={p.declarant === 2}>Déclarant 2 (1BJ, 1BK)</option></select>
					</label>
				</div>
				<label class="flex items-center gap-2"><input type="checkbox" name="annex" checked={p.annex} class="rounded text-brand-600" /> Joindre la liste des jours travaillés</label>
			</fieldset>
		</div>
		<div class="flex items-center gap-3 lg:col-span-2">
			<button class="btn-primary" disabled={saving}><Check class="size-4" /> Enregistrer et recalculer</button>
			{#if error}<span class="text-sm text-red-600 dark:text-red-400" role="alert">{error.message}</span>
			{:else if form && 'saved' in form && !dirty}<span class="text-sm text-emerald-700 dark:text-emerald-400" role="status">Enregistré.</span>{/if}
		</div>
	</form>
{/key}

<div class="card mt-6 overflow-x-auto">
	<table class="w-full text-right text-sm whitespace-nowrap">
		<thead class="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
			<tr><th class="sticky left-0 bg-white px-4 py-3 text-left font-medium dark:bg-slate-900">Mois</th>{#each COLUMNS as c (c.label)}<th class="px-3 font-medium">{c.label}</th>{/each}</tr>
		</thead>
		<tbody class="divide-y divide-slate-100 dark:divide-slate-800">
			{#each r.months as m (m.month)}
				<tr><th class="sticky left-0 bg-white px-4 py-2.5 text-left font-medium capitalize dark:bg-slate-900">{monthName(m.month)}</th>{#each COLUMNS as c (c.label)}<td class="px-3">{c.value(m)}</td>{/each}</tr>
			{/each}
		</tbody>
		<tfoot class="border-t border-slate-300 font-semibold dark:border-slate-700">
			<tr><th class="sticky left-0 bg-white px-4 py-3 text-left dark:bg-slate-900">Total</th>{#each COLUMNS as c (c.label)}<td class="px-3">{c.value(r.total)}</td>{/each}</tr>
		</tfoot>
	</table>
</div>

{#snippet warning(text: string)}
	<p class="flex gap-2 text-amber-700 dark:text-amber-400"><CircleAlert class="mt-0.5 size-4 shrink-0" /> <span>{text}</span></p>
{/snippet}

{#snippet tile(label: string, value: string, sub: string, strong = false)}
	<div class="card p-4 {strong ? 'col-span-2 lg:col-span-1' : ''}">
		<p class="text-xs text-slate-500 dark:text-slate-400">{label}</p>
		<p class="mt-1 text-xl font-semibold tracking-tight {strong ? 'text-brand-700 dark:text-brand-100' : ''}">{value}</p>
		<p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{sub}</p>
	</div>
{/snippet}

{#snippet tier(key: string, label: string, value: Tier)}
	<div>
		<label class="label" for={key}>{label} (€)</label>
		<div class="flex flex-wrap items-center gap-2">
			<input id={key} name={key} class="input w-24" inputmode="decimal" value={input(value.amount)} placeholder="0,00" />
			<span class="text-slate-500 dark:text-slate-400">puis</span>
			<input name="{key}Later" class="input w-24" inputmode="decimal" value={value.later ? input(value.later.amount) : ''} placeholder="inchangé" aria-label="{label} : nouveau montant" />
			<span class="text-slate-500 dark:text-slate-400">dès</span>
			<select name="{key}Month" class="input w-32" aria-label="{label} : mois du changement">
				<option value="">—</option>
				{#each { length: 11 } as _, i (i)}<option value={i + 2} selected={value.later?.month === i + 2}>{monthName(i + 2)}</option>{/each}
			</select>
		</div>
		<FieldError {error} field={key} />
	</div>
{/snippet}
