// Constantes et types partagés entre le serveur et l'interface.

export const STATUSES = ['conges', 'anciennete', 'rtt', 'recup', 'maladie', 'ferie', 'absent', 'ferme'] as const;
export type Status = (typeof STATUSES)[number];

/** Absences possibles sur une demi-journée, l'autre étant travaillée */
export const HALF_STATUSES = ['conges', 'anciennete', 'rtt', 'recup', 'maladie', 'absent'] as const;
export type HalfStatus = (typeof HALF_STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
	conges: 'Congés',
	anciennete: 'Congés d’ancienneté',
	rtt: 'RTT',
	recup: 'Récup d’heures',
	maladie: 'Maladie',
	ferie: 'Férié',
	absent: 'Absent NR',
	ferme: 'Fermé'
};
export const STATUS_COLORS: Record<Status, string> = {
	conges: '#d97706',
	anciennete: '#92400e',
	rtt: '#0891b2',
	recup: '#65a30d',
	maladie: '#9333ea',
	ferie: '#db2777',
	absent: '#dc2626',
	ferme: '#64748b'
};

export const PLACE_COLORS = ['#0f766e', '#2563eb', '#7c3aed', '#c026d3', '#dc2626', '#ea580c', '#ca8a04', '#65a30d', '#0891b2', '#475569'];
