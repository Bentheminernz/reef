import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { clearNotificationsCache, getCoralApi } from '$lib/server/coral';
import { httpError } from '$lib/types/errors';

export const PUT: RequestHandler = async ({ locals, request }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	const body = await request.json();
	if (!body.id) {
		throw httpError('invalid_request');
	}

	const coral = await getCoralApi(locals.nintendoAccount);

	try {
		await coral.setAnnouncementRead(body.id);
		clearNotificationsCache(locals.nintendoAccount.id);
	} catch (cause) {
		console.error('Failed to read announcement', cause);
		throw httpError('znca_error');
	}

	return json({
		success: true
	});
};

export const DELETE = PUT;
