import '$lib/server/nxapi';
import { setDefaultResultOrder } from 'node:dns';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { nintendoAccount, presenceSessions, systemBotUser } from '$lib/server/db/schema';
import { getSystemBotCoralApi } from '$lib/server/coral';
import { pruneDataAccess } from '$lib/server/dataAccess';
import {
	presenceRows,
	stopStreamsWhere,
	syncSession,
	type PublishResult
} from '$lib/server/utils/presence/sync';
import { getBotMonitor } from '$lib/server/utils/presence/titles';

setDefaultResultOrder('ipv4first');
setDefaultAutoSelectFamilyAttemptTimeout(1000);

const INTERVAL_MS = 30_000;
const INTERVAL_JITTER_MS = 10_000;
const LAST_SYNCED_BATCH_SIZE = 500;

const SYNC_CONCURRENCY = Math.max(1, Number(process.env.PRESENCE_SYNC_CONCURRENCY ?? 8) || 8);
const BOT_CONCURRENCY = Math.max(1, Number(process.env.PRESENCE_BOT_CONCURRENCY ?? 4) || 4);

type SystemBot = typeof systemBotUser.$inferSelect;

type RunSummary = Record<PublishResult | 'bots' | 'failed', number>;

async function forEachWithConcurrency<T>(
	items: T[],
	concurrency: number,
	task: (item: T) => Promise<void>
): Promise<void> {
	let next = 0;

	const worker = async () => {
		while (next < items.length) {
			await task(items[next++]);
		}
	};

	await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
}

async function syncBot(bot: SystemBot, applicationId: string, summary: RunSummary) {
	const [friendList, monitor] = await Promise.all([
		getSystemBotCoralApi(bot.id).then((coral) => coral.getFriendList()),
		bot.splatnet3Enabled ? getBotMonitor(bot.id) : null
	]);

	const friends = new Map(friendList.friends.map((friend) => [friend.nsaId, friend]));

	await db
		.update(systemBotUser)
		.set({ friendCount: friends.size })
		.where(eq(systemBotUser.id, bot.id));

	const sessions = await presenceRows().where(
		and(
			inArray(presenceSessions.presenceMode, ['always', 'in_game']),
			eq(nintendoAccount.systemBotUserId, bot.id)
		)
	);

	const activeSessionIds = new Set<string>();
	const syncedIds: string[] = [];

	await forEachWithConcurrency(sessions, SYNC_CONCURRENCY, async (row) => {
		const { id } = row.session;
		const friend = row.nsaId && friends.get(row.nsaId);
		if (!friend) {
			summary.skipped++;
			return;
		}

		activeSessionIds.add(id);

		try {
			const result = await syncSession(row, friend, applicationId, monitor);
			summary[result]++;
			syncedIds.push(id);
		} catch (error) {
			summary.failed++;

			console.error(`[presence-sync] Failed to sync session ${id}:`, error);
		}
	});

	await stopStreamsWhere((id, owner) => owner === bot.id && !activeSessionIds.has(id));

	for (let i = 0; i < syncedIds.length; i += LAST_SYNCED_BATCH_SIZE) {
		await db
			.update(presenceSessions)
			.set({
				lastSyncedAt: new Date()
			})
			.where(inArray(presenceSessions.id, syncedIds.slice(i, i + LAST_SYNCED_BATCH_SIZE)));
	}
}

const applicationId = process.env.DISCORD_CLIENT_ID;

if (applicationId == null) {
	throw new Error('DISCORD_CLIENT_ID is not set');
}

const once = process.argv[2] === 'once';
const shutdown = new AbortController();

process.on('SIGINT', () => shutdown.abort());
process.on('SIGTERM', () => shutdown.abort());

const heartbeatUrl =
	process.env.NODE_ENV === 'production' ? process.env.HEALTHCHECK_PRESENCE_URL : undefined;

if (process.env.NODE_ENV === 'production') {
	console.log(
		heartbeatUrl
			? '[presence-sync] Healthcheck pings enabled'
			: '[presence-sync] Healthcheck pings disabled (HEALTHCHECK_PRESENCE_URL not set)'
	);
}

function pingHealthcheck(path = ''): void {
	if (!heartbeatUrl || once) return;

	void fetch(`${heartbeatUrl}${path}`, { signal: AbortSignal.timeout(10_000) }).catch((error) => {
		console.error('[presence-sync] Healthcheck ping failed:', error);
	});
}

let runIndex = 0;

try {
	while (!shutdown.signal.aborted) {
		const run = runIndex++;
		const startedAt = Date.now();
		const summary: RunSummary = {
			bots: 0,
			published: 0,
			refreshed: 0,
			unpublished: 0,
			offline: 0,
			skipped: 0,
			unchanged: 0,
			reauth: 0,
			failed: 0
		};

		try {
			const bots = await db.select().from(systemBotUser);
			const botIds = new Set(bots.map((bot) => bot.id));
			await stopStreamsWhere((_, owner) => owner == null || !botIds.has(owner));
			summary.bots = bots.length;

			await forEachWithConcurrency(bots, BOT_CONCURRENCY, async (bot) => {
				const botStartedAt = Date.now();

				try {
					await syncBot(bot, applicationId, summary);
					console.log(
						`[presence-sync] #${run} bot ${bot.naId} finished in ${Date.now() - botStartedAt}ms`
					);
				} catch (error) {
					summary.failed += 1;
					console.error(`[presence-sync] #${run} bot ${bot.naId} failed:`, error);
				}
			});

			console.log(`[presence-sync] #${run} finished in ${Date.now() - startedAt}ms`, summary);
			pingHealthcheck();
		} catch (error) {
			console.error(`[presence-sync] #${run} run failed:`, error);
			pingHealthcheck('/fail');
		}

		if (run % 60 === 0) {
			await pruneDataAccess().catch((error) =>
				console.error('[presence-sync] Data access prune failed:', error)
			);
		}

		if (once) break;

		const elapsed = Date.now() - startedAt;
		const jitter = Math.round((Math.random() * 2 - 1) * INTERVAL_JITTER_MS);
		const delay = Math.max(0, INTERVAL_MS - elapsed + jitter);

		try {
			await sleep(delay, undefined, { signal: shutdown.signal });
		} catch {
			break;
		}
	}
} finally {
	await stopStreamsWhere(() => true);
}
