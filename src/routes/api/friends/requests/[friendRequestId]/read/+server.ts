import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { clearNotificationsCache, getCoralApi } from '$lib/server/coral';
import { httpError } from '$lib/types/errors';

const FRIEND_REQUEST_ID = /^[0-9a-f]{16}$/i;

export const PUT: RequestHandler = async ({ locals, params }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	if (!FRIEND_REQUEST_ID.test(params.friendRequestId)) {
		throw httpError('invalid_request');
	}

	const coral = await getCoralApi(locals.nintendoAccount);

	try {
		await coral.setReceivedFriendRequestRead(params.friendRequestId);
		clearNotificationsCache(locals.nintendoAccount.id);
	} catch (cause) {
		console.error('Friend request mark-read failed', cause);
		throw httpError('znca_error');
	}

	return json({ success: true });
};
