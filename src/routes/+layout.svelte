<script lang="ts">
	import './layout.css';
	import { page } from '$app/state';
	import { Clock, CloudDownload, LogOut, Pencil } from '@lucide/svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import { isActive, NAV } from '#lib/nav.ts';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	const bare = $derived(page.url.pathname === '/login' || page.url.pathname === '/certificat');
</script>

<svelte:head>
	<link rel="icon" href="/favicon.svg" />
</svelte:head>

{#if bare}
	{@render children()}
{:else}
	<div class="min-h-dvh lg:flex">
		<!-- Barre latérale (tablette et PC) -->
		<aside class="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-slate-200 bg-white/80 px-4 py-6 backdrop-blur lg:flex dark:border-slate-800 dark:bg-slate-900/60">
			<a href="/" class="mb-8 flex items-center gap-3 px-2">
				<span class="flex size-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-md shadow-brand-600/30">
					<Clock class="size-5" />
				</span>
				<span class="text-lg font-semibold tracking-tight">Clockin</span>
			</a>

			<a href="/jour/aujourdhui" class="btn-primary mb-6 w-full">
				<Pencil class="size-4" /> Saisir ma journée
			</a>

			<nav class="flex flex-1 flex-col gap-1">
				{#each NAV as item (item.href)}
					<a
						href={item.href}
						class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition
							{isActive(page.url.pathname, item.href)
							? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-100'
							: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'}"
						aria-current={isActive(page.url.pathname, item.href) ? 'page' : undefined}
					>
						<item.icon class="size-5" />
						{item.label}
					</a>
				{/each}
			</nav>

			{#if data.newVersion}
				<a href="/reglages/mises-a-jour" class="mb-3 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50 dark:text-brand-100 dark:hover:bg-brand-500/15">
					<CloudDownload class="size-4" /> Version {data.newVersion} disponible
				</a>
			{/if}
			<div class="flex items-center gap-1 border-t border-slate-200 pt-4 dark:border-slate-800">
				<ThemeToggle />
				{@render versionLink()}
				{#if data.authEnabled}
					<form method="POST" action="/logout" class="ml-auto">
						<button class="btn-ghost px-2.5" title="Se déconnecter" aria-label="Se déconnecter">
							<LogOut class="size-5" />
						</button>
					</form>
				{/if}
			</div>
		</aside>

		<!-- Bandeau du haut (téléphone) -->
		<header class="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/90" style="padding-top: calc(0.75rem + env(safe-area-inset-top))">
			<div class="flex items-center gap-1">
				<a href="/" class="flex items-center gap-2.5">
					<span class="flex size-8 items-center justify-center rounded-lg bg-brand-600 text-white"><Clock class="size-4" /></span>
					<span class="font-semibold tracking-tight">Clockin</span>
				</a>
				{@render versionLink()}
			</div>
			<div class="flex items-center">
				{#if data.newVersion}
					<a href="/reglages/mises-a-jour" class="btn-ghost px-2.5 text-brand-700 dark:text-brand-100" title="Version {data.newVersion} disponible" aria-label="Version {data.newVersion} disponible"><CloudDownload class="size-5" /></a>
				{/if}
				<ThemeToggle />
				{#if data.authEnabled}
					<form method="POST" action="/logout">
						<button class="btn-ghost px-2.5" title="Se déconnecter" aria-label="Se déconnecter"><LogOut class="size-5" /></button>
					</form>
				{/if}
			</div>
		</header>

		<!-- Contenu -->
		<main class="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pt-5 pb-28 sm:px-6 lg:pb-10 lg:px-10 lg:pt-10">
			{@render children()}
		</main>

		<!-- Barre du bas (téléphone) -->
		<nav
			class="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/90 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/90"
			style="padding-bottom: env(safe-area-inset-bottom)"
		>
			<div class="grid grid-cols-5 items-end">
				{#each NAV.slice(0, 2) as item (item.href)}
					{@render tab(item.href, item.label, item.icon, isActive(page.url.pathname, item.href))}
				{/each}
				<div class="flex justify-center">
					<a href="/jour/aujourdhui" class="-mt-5 flex size-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/40" aria-label="Saisir ma journée">
						<Pencil class="size-6" />
					</a>
				</div>
				{#each NAV.slice(2) as item (item.href)}
					{@render tab(item.href, item.label, item.icon, isActive(page.url.pathname, item.href))}
				{/each}
			</div>
		</nav>
	</div>
{/if}

{#snippet versionLink()}
	{#if data.version}
		<a href="/reglages/mises-a-jour" class="rounded-lg px-2 py-1 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100" title="Version installée" aria-label="Version {data.version} installée, voir les mises à jour">v{data.version}</a>
	{/if}
{/snippet}

{#snippet tab(href: string, label: string, Icon: typeof NAV[number]['icon'], active: boolean)}
	<a {href} class="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium {active ? 'text-brand-600 dark:text-brand-100' : 'text-slate-500 dark:text-slate-400'}" aria-current={active ? 'page' : undefined}>
		<Icon class="size-6" />
		{label}
	</a>
{/snippet}
