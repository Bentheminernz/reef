import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { CoralErrorResponse, CoralStatus } from '@benlawrencenz/nxapi/coral';
import { getCoralApi, getCoralFriends } from '$lib/server/coral';
import { httpError } from '$lib/types/errors';

const FRIEND_CODE = /^\d{4}-\d{4}-\d{4}$/;

export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	const friendCode = url.searchParams.get('code') ?? '';

	if (!FRIEND_CODE.test(friendCode)) {
		throw httpError('invalid_request');
	}

	const coral = await getCoralApi(locals.nintendoAccount);

	let user;
	try {
		user = await coral.getUserByFriendCode(friendCode);
	} catch (cause) {
		if (
			cause instanceof CoralErrorResponse &&
			(cause.status === CoralStatus.USER_NOT_FOUND ||
				cause.status === CoralStatus.RESOURCE_NOT_FOUND)
		) {
			throw httpError('friend_not_found');
		}

		console.error('Friend code lookup failed', cause);
		throw httpError('znca_error');
	}

	let isFriend = false;
	try {
		const friends = await getCoralFriends(locals.nintendoAccount, coral);
		isFriend = friends.friends.some((friend) => friend.nsaId === user.nsaId);
	} catch {
		// friend list only used to label
	}

	return json({
		user,
		isFriend,
		isSelf: user.nsaId === locals.nintendoAccount.nsaId
	});
};
