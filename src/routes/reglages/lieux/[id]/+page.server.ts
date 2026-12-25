import { error, fail, redirect } from '@sveltejs/kit';
import { PLACE_COLORS } from '#lib/constants.ts';
import { todayISO } from '#lib/format.ts';
import { bool, color, date, FormError, intId, required, str, time, usualDay } from '#lib/server/forms.ts';
import { createPlace, deletePlace, getPlace, listPlaces, placeUsage, setArchived, updatePlace, type PlaceInput } from '#lib/server/places.ts';
import type { Actions, PageServerLoad } from './$types';

function find(param: string) {
	if (param === 'nouveau') return null;
	const id = intId(param);
	return (id && getPlace(id)) || error(404, 'Lieu introuvable');
}

export const load: PageServerLoad = ({ params }) => {
	const place = find(params.id);
	return { place, usage: place ? placeUsage(place.id) : 0, today: todayISO(), color: place?.color ?? PLACE_COLORS[listPlaces().length % PLACE_COLORS.length] };
};

function read(data: FormData): PlaceInput {
	const km = str(data, 'km').replace(',', '.');
	if (km && !/^\d{1,4}(\.\d{1,2})?$/.test(km)) throw new FormError('km', 'Distance invalide (ex. 20 ou 12,5).');
	return {
		name: required(data, 'name', 'Le nom').slice(0, 80),
		color: color(data, 'color', PLACE_COLORS[0]),
		remote: bool(data, 'remote'),
		fixedMinutes: time(data, 'fixed', 'Durée'),
		kmOneWay: Number(km || 0),
		stayOnSite: bool(data, 'stayOnSite'),
		voucher: bool(data, 'voucher'),
		...(usualDay(data) ?? { amStart: null, amEnd: null, pmStart: null, pmEnd: null })
	};
}

export const actions: Actions = {
	enregistrer: async ({ params, request }) => {
		const place = find(params.id);
		const data = await request.formData();
		try {
			const input = read(data);
			if (listPlaces().some((p) => p.name === input.name && p.id !== place?.id)) throw new FormError('name', 'Un lieu porte déjà ce nom.');
			if (place) updatePlace(place.id, input, str(data, 'scope') === 'date' ? date(data, 'from', 'Date d’effet', { required: true }) : null);
			else createPlace(input);
		} catch (e) {
			if (e instanceof FormError) return fail(400, { error: { field: e.field, message: e.message } });
			throw e;
		}
		redirect(303, '/reglages/lieux');
	},
	archiver: ({ params }) => {
		const place = find(params.id);
		if (place) setArchived(place.id, !place.archived);
		redirect(303, '/reglages/lieux');
	},
	supprimer: ({ params }) => {
		const place = find(params.id);
		if (place && !deletePlace(place.id)) return fail(400, { error: { field: 'delete', message: 'Ce lieu est utilisé : archive-le plutôt.' } });
		redirect(303, '/reglages/lieux');
	}
};
