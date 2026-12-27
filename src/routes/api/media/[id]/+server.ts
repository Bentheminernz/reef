import type { RequestHandler } from './$types';
import { getCoralApi, getCoralMedia } from '$lib/server/coral';
import { nintendoFetch, toResponseBody } from '$lib/server/utils/OutboundProxy';
import { httpError } from '$lib/types/errors';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	const coral = await getCoralApi(locals.nintendoAccount);
	const media = await getCoralMedia(locals.nintendoAccount, coral);
	const item = media.media.find((candidate) => candidate.id === params.id);

	if (!item) {
		throw httpError('media_not_found');
	}

	const upstream = await nintendoFetch(item.contentUri);

	if (!upstream.ok) {
		throw httpError('znca_error');
	}

	const extension = item.type === 'video' ? 'mp4' : 'jpg';
	const name = (item.appName || 'album-item').replace(/[^a-zA-Z0-9._-]+/g, '-');
	const filename = `${name}-${item.id}.${extension}`;
	const headers = new Headers({
		'Cache-Control': 'private, no-store',
		'Content-Disposition': `attachment; filename="${filename}"`,
		'Content-Type': upstream.headers.get('Content-Type') ?? 'application/octet-stream'
	});
	const contentLength = upstream.headers.get('Content-Length');

	if (contentLength) {
		headers.set('Content-Length', contentLength);
	}

	return new Response(toResponseBody(upstream), { headers });
};
