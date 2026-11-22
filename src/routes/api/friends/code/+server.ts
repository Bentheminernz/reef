import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getCoralApi, getCoralFriendCode } from '$lib/server/coral';
import { httpError } from '$lib/types/errors';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

    try {
        const coral = await getCoralApi(locals.nintendoAccount);
        const { friendCode, friendCodeURL } = await getCoralFriendCode(locals.nintendoAccount, coral);

        return json({ friendCode, friendCodeURL });
    } catch {
        console.error('an error occured when looking up friend code /api/friends/code')
        throw httpError('znca_error')
    }
};
