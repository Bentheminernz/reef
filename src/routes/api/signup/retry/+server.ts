import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { retryBotFriendship } from '$lib/server/utils/NintendoAuth';
import { httpError } from '$lib/types/errors';

export const POST: RequestHandler = async ({ locals }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	const status = await retryBotFriendship(locals.nintendoAccount.id);

	return json({ status });
};
