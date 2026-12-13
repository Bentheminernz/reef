import { invalidateCoralFriends } from '$lib/server/coral.js';
import { db } from '$lib/server/db/index.js';
import { discordLinks, presenceSessions, siteSetting } from '$lib/server/db/schema.js';
import { exchangeCallbackCode, fetchDiscordUser } from '$lib/server/utils/DiscordAuth.js';
import { ensureBotFriendship, hasSystemBotCapacity } from '$lib/server/utils/NintendoAuth.js';
import { httpError } from '$lib/types/errors.js';
import { isHttpError, isRedirect, redirect } from '@sveltejs/kit';
import { count, eq } from 'drizzle-orm';

export async function GET({ locals, cookies, url }) {
	const siteSettings = await db
		.select()
		.from(siteSetting)
		.where(eq(siteSetting.id, 1))
		.limit(1)
		.get();

	if (!siteSettings || !siteSettings.discordEnrolmentEnabled) {
		throw httpError('discord_error_disabled');
	}

	const [{ count: totalLinks }] = await db.select({ count: count() }).from(discordLinks);

	if (totalLinks >= siteSettings.discordEnrolmentLimit) {
		throw httpError('discord_error_max_links');
	}

	const discordError = url.searchParams.get('error');

	if (discordError != null) {
		const description = url.searchParams.get('error_description');

		console.error('Discord OAuth Error:', {
			error: discordError,
			description
		});

		throw httpError('discord_error_generic');
	}

	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');

	if (code == null || state == null) {
		throw httpError('invalid_request');
	}

	const savedState = cookies.get('discord_auth_state');

	if (state !== savedState) {
		throw httpError('invalid_request');
	}

	cookies.delete('discord_auth_state', {
		path: '/'
	});

	if (!(await hasSystemBotCapacity(locals.nintendoAccount))) {
		redirect(303, '/settings?discordError=no-capacity');
	}

	let linkId: string | null = null;

	try {
		const existingLink = await db
			.select({ id: discordLinks.id })
			.from(discordLinks)
			.where(eq(discordLinks.nintendoAccountId, locals.nintendoAccount.id))
			.get();

		if (existingLink != null) {
			throw httpError('discord_already_linked');
		}

		const tokens = await exchangeCallbackCode(code);
		const user = await fetchDiscordUser(tokens.access_token);

		const linkedElsewhere = await db
			.select({ id: discordLinks.id })
			.from(discordLinks)
			.where(eq(discordLinks.discordUserId, user.id))
			.get();

		if (linkedElsewhere != null) {
			throw httpError('discord_linked_elsewhere');
		}

		const expiresAt = Math.floor(Date.now() / 1000) + tokens.expires_in;

		const [link] = await db
			.insert(discordLinks)
			.values({
				nintendoAccountId: locals.nintendoAccount.id,
				discordUserId: user.id,
				discordUsername: user.username,
				discordAvatar: user.avatar,
				discordAuth: {
					expires_time: expiresAt,
					...tokens
				}
			})
			.returning({ id: discordLinks.id });

		linkId = link.id;

		const botFriendship = await ensureBotFriendship(locals.nintendoAccount);

		if (botFriendship !== 'complete') {
			await rollbackDiscordLink(link.id);
			linkId = null;

			redirect(303, `/settings?discordError=${botFriendship}`);
        }

        await db
            .insert(presenceSessions)
            .values({
                discordLinkId: link.id
            })
            .onConflictDoNothing({
                target: presenceSessions.discordLinkId
            });

		invalidateCoralFriends(locals.nintendoAccount.id);

		redirect(303, '/settings');
	} catch (err) {
		if (isHttpError(err) || isRedirect(err)) throw err;

		if (linkId != null) {
			await rollbackDiscordLink(linkId).catch((error) =>
				console.error('Failed to roll back Discord link after error', error)
			);
		}

		console.error('Linking failed:', err);

		redirect(303, '/settings?discordError=unassigned');
	}
}

async function rollbackDiscordLink(linkId: string): Promise<void> {
	await db.transaction(async (tx) => {
		await tx.delete(presenceSessions).where(eq(presenceSessions.discordLinkId, linkId));
		await tx.delete(discordLinks).where(eq(discordLinks.id, linkId));
	});
}
