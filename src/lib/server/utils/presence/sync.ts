import { eq } from 'drizzle-orm';
import type { Friend_4 } from '@benlawrencenz/nxapi/coral';
import { db } from '$lib/server/db';
import {
	discordLinks,
	friendCodeData,
	nintendoAccount,
	presenceSessions
} from '$lib/server/db/schema';
import type { DiscordActivity } from '$lib/types/discord-auth';
import {
	applyActivityStart,
	buildDiscordActivity,
	getGameKey,
	mergePresenceSnapshot
} from '../DiscordActivity';
import {
	createDiscordHeadlessSession,
	DiscordApiError,
	endDiscordHeadlessSession,
	updateDiscordHeadlessSession
} from '../DiscordAuth';
import {
	applyActivityCallbacks,
	MonitorScope,
	type PresenceMonitor,
	type PresenceService
} from './monitor';
import { getPresenceTitleConfig } from './titles';
import { syncPlayLog } from '$lib/server/coral';

export function presenceRows() {
	return db
		.select({
			session: presenceSessions,
			accountId: nintendoAccount.id,
			nsaId: nintendoAccount.nsaId,
			botId: nintendoAccount.systemBotUserId,
			friendCodeURL: friendCodeData.friendCodeURL
		})
		.from(presenceSessions)
		.innerJoin(discordLinks, eq(presenceSessions.discordLinkId, discordLinks.id))
		.innerJoin(nintendoAccount, eq(discordLinks.nintendoAccountId, nintendoAccount.id))
		.leftJoin(friendCodeData, eq(friendCodeData.nintendoAccountId, nintendoAccount.id));
}

type Row = Awaited<ReturnType<typeof presenceRows>>[number];
export type PublishResult =
	'published' | 'refreshed' | 'unpublished' | 'offline' | 'skipped' | 'unchanged' | 'reauth';
type Stream = {
	botId: string | null;
	accountId: string;
	friend: Friend_4;
	monitor: PresenceMonitor;
	tail: Promise<void>;
	pending: boolean;
	retryAt: number;
};

const streams = new Map<string, Stream>();

function enqueue<T>(stream: Stream, task: () => Promise<T>) {
	const result = stream.tail.then(task);

	stream.tail = result.then(
		() => {},
		() => {}
	);
	return result;
}

function stopStream(id: string) {
	const stream = streams.get(id);
	streams.delete(id);
	stream?.monitor.onStop();
	return stream?.tail;
}

export async function stopStreamsWhere(matches: (id: string, botId: string | null) => boolean) {
	const stopping = [];
	for (const [id, stream] of streams) {
		if (matches(id, stream.botId)) stopping.push(stopStream(id));
	}
	await Promise.all(stopping);
}

function ownsStream(row: Row, stream: Stream) {
	return (
		row.botId === stream.botId &&
		row.accountId === stream.accountId &&
		row.nsaId === stream.friend.nsaId
	);
}

function requestRefresh(id: string, stream: Stream, applicationId: string) {
	if (streams.get(id) !== stream || stream.pending) return;
	stream.pending = true;
	void enqueue(stream, async () => {
		stream.pending = false;

		const row = await presenceRows().where(eq(presenceSessions.id, id)).get();
		if (streams.get(id) !== stream) return;
		if (!row || !ownsStream(row, stream) || !canMonitor(row.session, stream.monitor.id)) {
			stopStream(id);
			return;
		}
		await refreshPresence(row, stream.friend, applicationId, stream.monitor, false);
	}).catch((error) => console.error(`[presence-sync] Refresh failed for ${id}:`, error));
}

function services(session: Row['session']) {
	return { splatnet3: session.splatnetEnabled, zeldaNotes: session.zeldaNotesEnabled };
}

function canMonitor(session: Row['session'], service: PresenceService) {
	return session.presenceMode !== 'disabled' && !session.needsReauth && services(session)[service];
}

export async function syncSession(
	row: Row,
	friend: Friend_4,
	applicationId: string,
	botMonitor: PresenceMonitor | null
): Promise<PublishResult> {
	const { session, accountId, botId } = row;
	const { id } = session;
	const title = getPresenceTitleConfig(friend);
	const enabled = title && canMonitor(session, title.service);
	let stream = streams.get(id);
	if (
		stream &&
		(!enabled || !ownsStream(row, stream) || getPresenceTitleConfig(stream.friend) !== title)
	) {
		await stopStream(id);
		stream = undefined;
	}

	if (session.presenceMode === 'disabled') return 'skipped';
	if (!enabled || title.scope === MonitorScope.SYSTEM_BOT) {
		const monitor = enabled && botMonitor?.id === title.service ? botMonitor : null;
		return refreshPresence(row, friend, applicationId, monitor, true);
	}

	const isNew = !stream;
	if (!stream) {
		const monitor = title.create(
			() => requestRefresh(id, entry, applicationId),
			accountId,
			friend.nsaId
		);
		const entry: Stream = {
			botId,
			accountId,
			friend,
			monitor,
			tail: Promise.resolve(),
			pending: false,
			retryAt: 0
		};
		streams.set(id, entry);
		stream = entry;
	}
	return enqueue(stream, async () => {
		if (streams.get(id) !== stream) return 'skipped';
		stream.friend = friend;
		if (isNew) await stream.monitor.init();
		else await stream.monitor.update();
		return refreshPresence(row, friend, applicationId, stream.monitor, true);
	});
}

async function refreshPresence(
	{ session, accountId, friendCodeURL }: Row,
	friend: Friend_4,
	applicationId: string,
	monitor: PresenceMonitor | null,
	fromPoll: boolean
): Promise<PublishResult> {
	let activity = buildDiscordActivity(
		friend,
		applicationId,
		session.platform,
		friendCodeURL ?? undefined,
		{
			showWhenInactive: session.presenceMode === 'always',
			eShopButton: session.eShopButton,
			friendCodeButton: session.friendButton,
			showPlaytime: session.showPlaytime
		}
	);
	let startedAt = session.startedAt;
	if (fromPoll) {
		const presence = mergePresenceSnapshot(session.presence, friend);
		if (activity) {
			const previous = session.discordToken ? getGameKey(session.presence?.game) : null;
			const start = applyActivityStart(activity, previous, getGameKey(presence.game), startedAt);
			startedAt = new Date(Math.floor(start.getTime() / 1000) * 1000);
		}
		if (
			startedAt.getTime() !== session.startedAt.getTime() ||
			JSON.stringify(presence) !== JSON.stringify(session.presence)
		) {
			await db
				.update(presenceSessions)
				.set({ presence, startedAt })
                .where(eq(presenceSessions.id, session.id));

            if (presence.game != null) {
                try {
                    await syncPlayLog(accountId, presence.game);
                } catch (err) {
                    console.error(`presence sync, failed to sync log for ${session.id}, cause: `, err)
                }
			}
		}
	}
	if (session.needsReauth) return 'reauth';
	if (activity) {
		activity.timestamps = { start: startedAt.getTime() };
		if (monitor) {
			activity = await applyActivityCallbacks([monitor], activity, {
				coralFriend: friend,
				enabledWebServices: services(session)
			});
		}
	}
	return publishActivity(session, activity);
}

function retryDelay(body: string) {
	try {
		const seconds = JSON.parse(body)?.retry_after;
		if (typeof seconds === 'number' && seconds > 0) return Math.ceil(seconds * 1000);
	} catch {
		//
	}
	return 30_000;
}

async function publishActivity(
	session: Row['session'],
	activity: DiscordActivity | null
): Promise<PublishResult> {
	const { id, discordLinkId, discordToken, publishedAt } = session;
	if (!activity) {
		if (!discordToken) return 'offline';
		await endDiscordHeadlessSession(discordLinkId);
		return 'unpublished';
	}
	const stream = streams.get(id);
	if (stream && stream.retryAt > Date.now()) return 'skipped';
	const expired = publishedAt && Date.now() - publishedAt.getTime() >= 15 * 60_000;
	const replace = discordToken && (expired || session.publishFailures >= 3);
	if (!replace && discordToken && JSON.stringify(session.activity) === JSON.stringify(activity))
		return 'unchanged';

	const readState = () =>
		db
			.select({ mode: presenceSessions.presenceMode, token: presenceSessions.discordToken })
			.from(presenceSessions)
			.where(eq(presenceSessions.id, id))
			.get();

	try {
		let create = !discordToken || replace;
		if (replace) await endDiscordHeadlessSession(discordLinkId);
		if (!create) {
			try {
				await updateDiscordHeadlessSession(discordLinkId, activity);
			} catch (error) {
				if (!(error instanceof DiscordApiError && error.kind === 'session')) throw error;
				create = true;
			}
		}
		if (create) {
			const current = await readState();
			if (!current || current.mode === 'disabled' || current.token) return 'skipped';
			await createDiscordHeadlessSession(discordLinkId, activity);
		}

		if ((await readState())?.mode === 'disabled') {
			stopStream(id);
			await endDiscordHeadlessSession(discordLinkId);
			return 'unpublished';
		}
		return replace ? 'refreshed' : 'published';
	} catch (error) {
		if (error instanceof DiscordApiError && error.kind === 'auth') stopStream(id);
		if (stream && error instanceof DiscordApiError && error.kind === 'rate_limit') {
			stream.retryAt = Date.now() + retryDelay(error.body);
		}
		throw error;
	}
}
