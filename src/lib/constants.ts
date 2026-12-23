// Constantes et types partagés entre le serveur et l'interface.

export const STATUSES = ['conges', 'ferie', 'absent', 'ferme'] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
	conges: 'Congés',
	ferie: 'Férié',
	absent: 'Absent NR',
	ferme: 'Fermé'
};
export const STATUS_COLORS: Record<Status, string> = {
	conges: '#d97706',
	ferie: '#db2777',
	absent: '#dc2626',
	ferme: '#64748b'
};

export const PLACE_COLORS = ['#0f766e', '#2563eb', '#7c3aed', '#c026d3', '#dc2626', '#ea580c', '#ca8a04', '#65a30d', '#0891b2', '#475569'];
