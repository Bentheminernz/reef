import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { closeGameWebviewSession } from '$lib/server/game-webview';
import { httpError } from '$lib/types/errors';

export const DELETE: RequestHandler = async ({ locals, params, request, url }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	const origin = request.headers.get('origin');
	if (origin && origin !== url.origin) {
		throw httpError('gws_cross_origin');
	}

	try {
		await closeGameWebviewSession(locals.nintendoAccount.id, params.sessionId);
	} catch (cause) {
		console.error('[GameServiceSession] Failed to close session', {
			sessionId: params.sessionId,
			error: cause instanceof Error ? cause.message : String(cause)
		});
		throw httpError('unknown');
	}

	return json({ success: true }, { headers: { 'Cache-Control': 'private, no-store' } });
};
