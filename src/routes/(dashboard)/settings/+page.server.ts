import { error, fail, redirect } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import { eq } from 'drizzle-orm';
import type { Actions } from './$types';
import { db } from '$lib/server/db';
import { discordLinks, presenceSessions, sessions, siteSetting } from '$lib/server/db/schema';
import { verifySession } from '$lib/server/session';
import { endDiscordHeadlessSession } from '$lib/server/utils/DiscordAuth';
import { ActivityPlatform } from '$lib/types/discord-auth';
import { isAdmin } from '$lib/server/admin';

export const actions: Actions = {
	signOut: async ({ cookies }) => {
		const token = cookies.get('session');
		if (token) {
			const sessionId = await verifySession(token);
			if (sessionId) await db.delete(sessions).where(eq(sessions.id, sessionId));
		}

		cookies.delete('session', { path: '/' });
		redirect(303, '/signin');
	},
	setSync: async ({ request, locals }) => {
		if (!locals.nintendoAccount) {
			error(401, m.common_error_auth_required());
		}

		const user = locals.nintendoAccount;
		const formData = await request.formData();

		const presenceModeField = formData.get('presenceMode');
		const platformField = formData.get('platform');
		const splatnetEnabledField = formData.get('splatnetEnabled');
		const zeldaNotesEnabledField = formData.get('zeldaNotesEnabled');
		const eShopButtonField = formData.get('eShopButton');
		const friendButtonField = formData.get('friendButton');
		const showPlaytimeField = formData.get('showPlaytime');

		const presenceModes = ['disabled', 'in_game', 'always'] as const;
		const eShopButtonModes = ['disabled', 'game_icon', 'btn', 'both'] as const;
		const friendButtonModes = ['disabled', 'user_icon', 'btn', 'both'] as const;

		const presenceMode =
			presenceModeField == null
				? undefined
				: presenceModes.find((mode) => mode === presenceModeField);
		const eShopButton =
			eShopButtonField == null
				? undefined
				: eShopButtonModes.find((mode) => mode === eShopButtonField);
		const friendButton =
			friendButtonField == null
				? undefined
				: friendButtonModes.find((mode) => mode === friendButtonField);
		const splatnetEnabled =
			splatnetEnabledField == null ? undefined : splatnetEnabledField === 'true';
		const zeldaNotesEnabled =
			zeldaNotesEnabledField == null ? undefined : zeldaNotesEnabledField === 'true';
		const showPlaytime = showPlaytimeField == null ? undefined : showPlaytimeField === 'true';
		const platform =
			platformField == null
				? undefined
				: (Object.values(ActivityPlatform).find((p) => p === platformField) ??
					ActivityPlatform.DESKTOP);

		if (
			presenceMode === undefined &&
			platform === undefined &&
			splatnetEnabled === undefined &&
			zeldaNotesEnabled === undefined &&
			eShopButton === undefined &&
			friendButton === undefined &&
			showPlaytime === undefined
		) {
			return error(400, m.settings_sync_nothing_to_update());
		}

		const discordLink = await db
			.select()
			.from(discordLinks)
			.where(eq(discordLinks.nintendoAccountId, user.id))
			.get();

		if (discordLink == null) {
			return error(400, m.settings_sync_discord_not_linked());
		}

		const set: Partial<typeof presenceSessions.$inferInsert> = {};
		if (presenceMode !== undefined) set.presenceMode = presenceMode;
		if (platform !== undefined) set.platform = platform;
		if (splatnetEnabled !== undefined) set.splatnetEnabled = splatnetEnabled;
		if (zeldaNotesEnabled !== undefined) set.zeldaNotesEnabled = zeldaNotesEnabled;
		if (eShopButton !== undefined) set.eShopButton = eShopButton;
		if (friendButton !== undefined) set.friendButton = friendButton;
		if (showPlaytime !== undefined) set.showPlaytime = showPlaytime;

		const [presenceSession] = await db
			.insert(presenceSessions)
			.values({ discordLinkId: discordLink.id, ...set })
			.onConflictDoUpdate({
				target: presenceSessions.discordLinkId,
				set
			})
			.returning();

		if (presenceSession.presenceMode === 'disabled') {
			await endDiscordHeadlessSession(discordLink.id);
		} else if (presenceSession.needsReauth) {
			return fail(400, {
				message: m.settings_sync_reauth_required()
			});
		}

		return { success: true };
	},
	updateAdminSettings: async ({ request, locals }) => {
		if (!locals.nintendoAccount) {
			console.error('Unauthenticated user calling updateAdminSettings');
			throw error(400, m.settings_admin_unauthorised());
		}

		if (!isAdmin(locals.nintendoAccount.naId)) {
			console.error('Regular user calling Update Admin settings');
			throw error(400, m.settings_admin_unauthorised());
		}

		const formData = await request.formData();
		const signUpEnabled = formData.get('signUpEnabled') === 'true';
		const discordEnrolmentEnabled = formData.get('discordEnrolmentEnabled') === 'true';
		const discordEnrolmentLimitField = formData.get('discordEnrolmentLimit');
		const discordEnrolmentLimit =
			discordEnrolmentLimitField == null ? 100 : Number(discordEnrolmentLimitField);

		if (!Number.isInteger(discordEnrolmentLimit) || discordEnrolmentLimit < 0) {
			console.error('Invalid Request for Update Adming Setting');
			return fail(400, { message: m.settings_admin_invalid_limit() });
		}

		const discordInviteLinkField = formData.get('discordInviteLink');
		const discordInviteLink =
			typeof discordInviteLinkField === 'string' ? discordInviteLinkField.trim() : '';

		if (!/^https?:\/\//i.test(discordInviteLink)) {
			console.error('Invalid discord invite link in Update Admin Settings');
			return fail(400, { message: m.settings_admin_invalid_invite() });
		}

		const [updated] = await db
			.insert(siteSetting)
			.values({ signUpEnabled, discordEnrolmentEnabled, discordEnrolmentLimit, discordInviteLink })
			.onConflictDoUpdate({
				target: siteSetting.id,
				set: { signUpEnabled, discordEnrolmentEnabled, discordEnrolmentLimit, discordInviteLink }
			})
			.returning();

		return { success: true, adminSettings: updated };
	}
};
