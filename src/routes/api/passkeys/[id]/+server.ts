import { and, eq } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { passkeys } from '$lib/server/db/schema';
import { httpError } from '$lib/types/errors';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = async ({ locals, params, request, url }) => {
	const account = locals.nintendoAccount;
	if (!account) throw httpError('authentication_required');
	if (request.headers.get('origin') !== url.origin) error(403, 'invalid_request');

	await db
		.delete(passkeys)
		.where(and(eq(passkeys.id, params.id), eq(passkeys.nintendoAccountId, account.id)));

	return new Response(null, { status: 204 });
};
