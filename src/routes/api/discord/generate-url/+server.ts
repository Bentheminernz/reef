import { dev } from '$app/environment';
import { hasSystemBotCapacity } from '$lib/server/utils/NintendoAuth.js';
import { generateDiscordAuthURL } from '$lib/server/utils/DiscordAuth.js';
import { json } from '@sveltejs/kit';
import { httpError } from '$lib/types/errors.js';

export async function GET({ cookies, locals }) {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	if (!(await hasSystemBotCapacity(locals.nintendoAccount))) {
		throw httpError('discord_error_no_capacity');
	}

	const { state, authoriseURL } = generateDiscordAuthURL();

	cookies.set('discord_auth_state', state, {
		httpOnly: true,
		secure: !dev,
		sameSite: 'lax',
		path: '/',
		maxAge: 300
	});

	return json({
		authoriseURL
	});
}
