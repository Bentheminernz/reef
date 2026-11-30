import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getCoralApi, getCoralWebServices, getGameWebServiceToken } from '$lib/server/coral';
import { createGameWebviewSession } from '$lib/server/game-webview';
import { isNsoCountry, isNsoLanguage } from '$lib/utils/nsoLocales';
import { ERRORS, httpError } from '$lib/types/errors';
import type { GameService } from '$lib/types/game-services';

const SERVICE_ID = /^\d{1,16}$/;

export const POST: RequestHandler = async ({ locals, params, request, url }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	const origin = request.headers.get('origin');
	if (origin && origin !== url.origin) {
		throw httpError('gws_cross_origin');
	}

	if (!SERVICE_ID.test(params.id)) {
		throw httpError('gws_invalid_id');
	}

	const serviceId = Number(params.id);
	if (!Number.isSafeInteger(serviceId)) {
		throw httpError('gws_invalid_id');
	}

	const requestBody = (await request.json().catch(() => ({}))) as {
		forceFresh?: boolean;
		country?: string;
		language?: string;
	};

	let service: GameService | undefined;

	try {
		const coral = await getCoralApi(locals.nintendoAccount);
		const services = await getCoralWebServices(locals.nintendoAccount, coral);
		service = services.find((item) => item.id === serviceId);
	} catch (cause) {
		console.error('[GameServiceLaunch] Service lookup failed', {
			serviceId,
			error: cause instanceof Error ? cause.message : String(cause)
		});
		throw httpError('znca_error');
	}

	if (!service) {
		throw httpError('gws_unavailable_for_na');
	}

	try {
		await getGameWebServiceToken(
			locals.nintendoAccount,
			serviceId,
			requestBody.forceFresh === true
		);
		const user = locals.nintendoAccount.coralAuthData?.user;
		const language = isNsoLanguage(requestBody.language)
			? requestBody.language
			: isNsoLanguage(user?.language)
				? user.language
				: 'en-GB';
		const country = isNsoCountry(requestBody.country) ? requestBody.country : user?.country || 'GB';
		const response = await createGameWebviewSession(
			locals.nintendoAccount.id,
			service,
			language,
			country
		);

		return json(response, {
			headers: {
				'Cache-Control': 'private, no-store',
				'Referrer-Policy': 'no-referrer'
			}
		});
	} catch (cause) {
		const upstream = cause as {
			response?: {
				status?: number;
				statusText?: string;
				headers?: { get?: (name: string) => string | null };
			};
			data?: { error?: string; error_message?: string; error_description?: string };
		};
		const upstreamStatus = Number(upstream.response?.status || 0);
		const retryAfter = upstream.response?.headers?.get?.('retry-after');

		console.error('[GameServiceLaunch] Token generation failed', {
			serviceId,
			error: cause instanceof Error ? cause.message : String(cause),
			upstreamStatus: upstreamStatus || undefined,
			upstreamStatusText: upstream.response?.statusText,
			providerError:
				upstream.data?.error_message || upstream.data?.error_description || upstream.data?.error
		});

		const code = upstreamStatus === 429 ? 'gws_rate_limited' : 'gws_launch_failed';
		const headers: Record<string, string> = { 'Cache-Control': 'private, no-store' };
		if (retryAfter) headers['Retry-After'] = retryAfter;

		return json({ message: code }, { status: ERRORS[code], headers });
	}
};
