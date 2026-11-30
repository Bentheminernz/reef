import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getCoralApi } from '$lib/server/coral';
import { httpError } from '$lib/types/errors';

const NSA_ID = /^[0-9a-f]{16}$/i;

export const POST: RequestHandler = async ({ locals, params }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	if (!NSA_ID.test(params.nsaId)) {
		throw httpError('invalid_request');
	}

	const coral = await getCoralApi(locals.nintendoAccount);

	try {
		await coral.sendFriendRequest(params.nsaId);
	} catch (cause) {
		console.error('Friend request failed', cause);
		throw httpError('znca_error');
	}

	return json({ sent: true });
};
