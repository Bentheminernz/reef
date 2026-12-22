import { dev } from '$app/environment';
import { resolve } from '$app/paths';
import { m } from '$lib/paraglide/messages';
import { nintendoFetch } from '$lib/server/utils/OutboundProxy';
import sanitizeHtml from 'sanitize-html';
import type { RequestHandler } from './$types';
import { httpError } from '$lib/types/errors';

const ALLOWED_HOST = 'web-lp1.znc.srv.nintendo.net';
const FETCH_TIMEOUT_MS = 10_000;

export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	const target = url.searchParams.get('url');
	if (!target) {
		throw httpError('invalid_request');
	}

	let parsed: URL;
	try {
		parsed = new URL(target);
	} catch {
		throw httpError('invalid_request');
	}

	if (parsed.protocol !== 'https:' || parsed.hostname !== ALLOWED_HOST) {
		throw httpError('invalid_request');
	}

	const appVersion = locals.nintendoAccount.coralAuthData?.znca_version;
	if (!appVersion) {
		throw httpError('znca_error');
	}

	const upstream = await nintendoFetch(parsed, {
		headers: {
			'User-Agent': `com.nintendo.znca/${appVersion}(iOS/27.2) WebView`,
			Accept: 'text/html,application/xhtml+xml'
		},
		signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
	});

	if (!upstream.ok) {
		throw httpError('znca_error');
	}

	const text = await upstream.text();

	if (!upstream.ok) {
		throw httpError('znca_error');
	}

	return new Response(stripTracking(text, parsed.href), {
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'cache-control': dev ? 'no-store' : 'private, max-age=3600',
			'content-security-policy': "script-src 'none'; object-src 'none'; frame-ancestors 'self'",
			'x-content-type-options': 'nosniff',
			'X-Hello': 'Hello there snooper. This HTML was stripped by ben :)'
		}
	});
};

function stripTracking(html: string, baseUrl: string): string {
	return sanitizeHtml(html, {
		allowedTags: false,
		allowedAttributes: false,
		allowVulnerableTags: true,
		exclusiveFilter: (frame) => frame.tag === 'script',
		transformTags: {
			a: (tagName, attribs) => {
				let isGameService = false;
				if (attribs.href) {
					try {
						const link = new URL(attribs.href, baseUrl);
						const game = link.pathname.match(/^\/game\/(\d{1,16})\/?$/);
						if (
							link.protocol === 'com.nintendo.znca:' &&
							link.host === 'znca' &&
							!link.username &&
							!link.password &&
							game !== null &&
							Number.isSafeInteger(Number(game[1]))
						) {
							attribs.href = `${resolve('/')}?gameService=${game[1]}`;
							isGameService = true;
						} else {
							attribs.href = link.href;
						}
					} catch {
						delete attribs.href;
					}
				}

				return {
					tagName,
					attribs: {
						...attribs,
						target: isGameService ? '_top' : '_blank',
						rel: 'noopener noreferrer'
					},
					...(isGameService ? { text: m.announcement_open_in_reef() } : {})
				};
			}
		}
	});
}
