import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { Friend_4 } from 'nxapi/coral';
import { getCoralApi, getCoralFriends } from '$lib/server/coral';
import { httpError } from '$lib/types/errors';

function lastOnline(friend: Friend_4): number {
	return friend.presence.state === 'OFFLINE' ? friend.presence.logoutAt : friend.presence.updatedAt;
}

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

    try {
        const coral = await getCoralApi(locals.nintendoAccount);
        const friendList = await getCoralFriends(locals.nintendoAccount, coral);

        const friends = [...friendList.friends].sort((a, b) => lastOnline(a) - lastOnline(b));

        return json({ friends });
    } catch {
        console.error('an error occured when fetching friends at /api/friends')
        throw httpError('znca_error');
    }
};
