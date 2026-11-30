import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getGameWebServiceToken } from '$lib/server/coral';
import { getGameWebviewSession } from '$lib/server/game-webview';
import { httpError } from '$lib/types/errors';

export const POST: RequestHandler = async ({ locals, params, request, url }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	const origin = request.headers.get('origin');
	if (origin && origin !== url.origin) {
		throw httpError('gws_cross_origin');
	}

	let session;
	try {
		session = await getGameWebviewSession(locals.nintendoAccount.id, params.sessionId);
	} catch (cause) {
		console.error('[GameServiceSession] Failed to load session', {
			sessionId: params.sessionId,
			error: cause instanceof Error ? cause.message : String(cause)
		});
		throw httpError('unknown');
	}

	if (!session) {
		throw httpError('gws_session_expired');
	}

	let token;
	try {
		token = await getGameWebServiceToken(locals.nintendoAccount, session.serviceId, true);
	} catch (cause) {
		console.error('[GameServiceSession] Failed to renew token', {
			sessionId: params.sessionId,
			serviceId: session.serviceId,
			error: cause instanceof Error ? cause.message : String(cause)
		});
		throw httpError('znca_error');
	}

	return json(
		{ token: token.token, expiresAt: token.expiresAt },
		{ headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' } }
	);
};
