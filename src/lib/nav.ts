import { CalendarDays, ChartColumn, LayoutDashboard, Settings } from '@lucide/svelte';

export const NAV = [
	{ href: '/', label: 'Accueil', icon: LayoutDashboard },
	{ href: '/mois', label: 'Mois', icon: CalendarDays },
	{ href: '/annee', label: 'Année', icon: ChartColumn },
	{ href: '/reglages', label: 'Réglages', icon: Settings }
];

export const isActive = (pathname: string, href: string) =>
	href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
