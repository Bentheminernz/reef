import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { endDiscordHeadlessSession, revokeDiscordAuth } from '$lib/server/utils/DiscordAuth';
import { removeBotFriendship } from '$lib/server/utils/NintendoAuth';
import { db } from '$lib/server/db';
import { discordLinks, presenceSessions } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { httpError } from '$lib/types/errors';

const handle: RequestHandler = async ({ locals }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	const user = locals.nintendoAccount;
	const discordLink = await db
		.select({
			id: discordLinks.id
		})
		.from(discordLinks)
		.where(eq(discordLinks.nintendoAccountId, user.id))
		.get();

	if (discordLink == null) {
		throw httpError('discord_not_linked');
	}

	try {
		await endDiscordHeadlessSession(discordLink.id);
	} catch (cause) {
		console.error('[discord/revoke] Failed to end Discord presence session', cause);
	}

	try {
		await revokeDiscordAuth(discordLink.id);
	} catch (cause) {
		console.error('[discord/revoke] Failed to revoke Discord authorisation', cause);
		throw httpError('discord_error_generic');
	}

	await db.transaction(async (tx) => {
		await tx.delete(presenceSessions).where(eq(presenceSessions.discordLinkId, discordLink.id));
		await tx.delete(discordLinks).where(eq(discordLinks.id, discordLink.id));
	});

	await removeBotFriendship(user);

	return json({ ok: true });
};

export const POST = handle;
export const DELETE = handle;
