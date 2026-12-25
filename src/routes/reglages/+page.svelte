<script lang="ts">
	import { ChevronRight, CloudDownload, DatabaseBackup, FileUp, LockKeyhole, MapPin, Scale, SlidersHorizontal } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';

	const ITEMS = [
		{ href: '/reglages/lieux', icon: MapPin, title: 'Lieux de travail', text: 'Horaires et durée du télétravail, trajet, tickets restaurant' },
		{ href: '/reglages/regles', icon: SlidersHorizontal, title: 'Règles de calcul', text: 'Horaires habituels, pointages, ticket restaurant, week-ends' },
		{ href: '/annee/soldes', icon: Scale, title: 'Congés et heures', text: 'Congés, ancienneté, RTT, temps de travail d’une journée' },
		{ href: '/import', icon: FileUp, title: 'Importer un tableur', text: 'Reprendre un suivi LibreOffice (.ods)' },
		{ href: '/reglages/sauvegarde', icon: DatabaseBackup, title: 'Sauvegarde et export', text: 'Sauvegardes automatiques de la base, export CSV' },
		{ href: '/certificat', icon: LockKeyhole, title: 'Connexion sécurisée (HTTPS)', text: 'Certificat à installer sur le téléphone et le PC' },
		{ href: '/reglages/mises-a-jour', icon: CloudDownload, title: 'Mises à jour', text: 'Version installée, nouvelle version de Clockin' }
	];
</script>

<PageHeader title="Réglages" />

<div class="card divide-y divide-slate-200 dark:divide-slate-800">
	{#each ITEMS as item (item.title)}
		<svelte:element this={item.href ? 'a' : 'div'} href={item.href} class="flex items-center gap-4 p-4 {item.href ? 'hover:bg-slate-50 dark:hover:bg-slate-800/50' : 'opacity-50'} first:rounded-t-2xl last:rounded-b-2xl">
			<div class="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
				<item.icon class="size-5" />
			</div>
			<div class="min-w-0 flex-1">
				<p class="font-medium">{item.title}</p>
				<p class="truncate text-sm text-slate-500 dark:text-slate-400">{item.text}</p>
			</div>
			{#if item.href}<ChevronRight class="size-5 text-slate-400" />{/if}
		</svelte:element>
	{/each}
</div>
