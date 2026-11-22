import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getCoralApi, invalidateCoralMedia } from '$lib/server/coral';
import { httpError } from '$lib/types/errors';

const handle: RequestHandler = async ({ locals, params }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	const coral = await getCoralApi(locals.nintendoAccount);

	try {
		await coral.deleteMedia(params.id);
	} catch (error) {
		console.log('Failed to delete media', error);
		throw httpError('znca_error');
	}

	invalidateCoralMedia(locals.nintendoAccount.id);

	return json({ success: true });
};

export const DELETE = handle;
export const POST = handle;
