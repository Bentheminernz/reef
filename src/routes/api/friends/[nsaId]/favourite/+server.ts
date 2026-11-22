import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getCoralApi } from '$lib/server/coral';
import { httpError } from '$lib/types/errors';

const NSA_ID = /^[0-9a-f]{16}$/i;

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	if (!NSA_ID.test(params.nsaId)) {
		throw httpError('invalid_request');
	}

	const body = (await request.json().catch(() => ({}))) as { favourite?: unknown };

	if (typeof body.favourite !== 'boolean') {
		throw httpError('invalid_request');
	}

	const coral = await getCoralApi(locals.nintendoAccount);

	try {
		if (body.favourite) {
			await coral.addFavouriteFriend(params.nsaId);
		} else {
			await coral.removeFavouriteFriend(params.nsaId);
		}
	} catch (cause) {
		console.error('Friend favourite update failed', cause);
		throw httpError('znca_error');
	}

    try {
        const friend = await coral.getFriend(params.nsaId);

        return json({ success: true, friend });
    } catch {
        console.error('an error occured fetching a friend /api/friends/[nsaId]/favorite')
        throw httpError('znca_error')
    }
};
