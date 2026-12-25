// Schéma de la base. Heures et durées en minutes entières, dates en texte ISO.
// Seule la saisie est stockée : totaux, tickets et trajets sont recalculés (calc.ts).
import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { HALF_STATUSES, STATUSES } from '../../constants';

export const places = sqliteTable('places', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	color: text('color').notNull(),
	/** Compté comme jour de télétravail */
	remote: integer('remote', { mode: 'boolean' }).notNull().default(false),
	/** Durée comptée quand aucun horaire n'est saisi (télétravail) */
	fixedMinutes: integer('fixed_minutes'),
	/** Distance domicile → lieu, aller simple */
	kmOneWay: real('km_one_way').notNull().default(0),
	/** On reste sur place entre deux jours consécutifs (hôtel) */
	stayOnSite: integer('stay_on_site', { mode: 'boolean' }).notNull().default(false),
	voucher: integer('voucher', { mode: 'boolean' }).notNull().default(false),
	archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
	/** Horaires habituels du lieu ; vides : ceux des règles de calcul */
	amStart: integer('am_start'),
	amEnd: integer('am_end'),
	pmStart: integer('pm_start'),
	pmEnd: integer('pm_end')
});

export const days = sqliteTable(
	'days',
	{
		date: text('date').primaryKey(),
		placeId: integer('place_id').references(() => places.id),
		status: text('status', { enum: STATUSES }),
		amStart: integer('am_start'),
		amEnd: integer('am_end'),
		pmStart: integer('pm_start'),
		pmEnd: integer('pm_end'),
		/** Durée saisie à la main : remplace le calcul */
		overrideMinutes: integer('override_minutes'),
		note: text('note').notNull().default(''),
		/** Repas payé ce jour-là, d'après le ticket de caisse (frais réels) */
		mealPrice: real('meal_price'),
		/** Absence d'une demi-journée, le reste étant travaillé au lieu indiqué */
		half: text('half', { enum: HALF_STATUSES })
	},
	(t) => [index('days_place').on(t.placeId)]
);

/** Réglages internes (secret de session, règles de calcul, état de la copie externe). */
export const settings = sqliteTable('settings', {
	key: text('key').primaryKey(),
	value: text('value').notNull()
});
