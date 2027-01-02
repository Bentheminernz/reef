import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { userPlayLog, widgetSelectedGame } from '$lib/server/db/schema';
import { getCoralApi, getCoralShowPlayLog, syncPlayLog } from '$lib/server/coral';
import { httpError } from '$lib/types/errors';

interface WidgetGamePayload {
	slot?: unknown;
	titleId?: unknown;
	iconUrl?: unknown;
}

async function loadWidgetGames(accountId: string) {
	return db
		.select({
			slot: widgetSelectedGame.slot,
			titleId: widgetSelectedGame.titleId,
			iconUrl: widgetSelectedGame.iconUrl,
			name: userPlayLog.name,
			imageUrl: userPlayLog.imageUrl,
			totalPlayTime: userPlayLog.totalPlayTime
		})
		.from(widgetSelectedGame)
		.innerJoin(
			userPlayLog,
			and(
				eq(userPlayLog.nintendoAccountId, widgetSelectedGame.nintendoAccountId),
				eq(userPlayLog.titleId, widgetSelectedGame.titleId)
			)
		)
		.where(eq(widgetSelectedGame.nintendoAccountId, accountId))
		.orderBy(widgetSelectedGame.slot);
}

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	return json({ games: await loadWidgetGames(locals.nintendoAccount.id) });
};

export const PUT: RequestHandler = async ({ locals, request }) => {
	if (!locals.nintendoAccount) {
		throw httpError('authentication_required');
	}

	const account = locals.nintendoAccount;
	const body = (await request.json().catch(() => ({}))) as { games?: unknown };
	const games = Array.isArray(body.games) ? (body.games as WidgetGamePayload[]) : [];

	if (games.length > 4) {
		throw httpError('invalid_request');
	}

	const slots = new Set<number>();
	const valid: { slot: number; titleId: string; iconUrl: string | null }[] = [];

	for (const game of games) {
		const slot = game?.slot;
		const titleId = game?.titleId;

		if (typeof slot !== 'number' || !Number.isInteger(slot) || slot < 1 || slot > 4) {
			console.error('Invalid widget game slot (%s) for user %s', String(slot), account.id);
			throw httpError('invalid_request');
		}

		if (typeof titleId !== 'string' || !/^[0-9a-f]{16}$/.test(titleId)) {
			console.error('Invalid widget game title id (%s) for user %s', String(titleId), account.id);
			throw httpError('invalid_request');
		}

		if (slots.has(slot)) {
			console.error('Duplicate widget game slot (%s) for user %s', String(slot), account.id);
			throw httpError('invalid_request');
		}

		slots.add(slot);
		valid.push({
			slot,
			titleId,
			iconUrl: typeof game.iconUrl === 'string' ? game.iconUrl : null
		});
	}

	if (valid.length > 0) {
		try {
			const coral = await getCoralApi(account);
			const log = await getCoralShowPlayLog(account, coral);
			await syncPlayLog(account.id, log);
		} catch (cause) {
			console.error('Widget games save: play log sync failed for user %s', account.id, cause);
		}

		const existing = await db
			.select({ titleId: userPlayLog.titleId })
			.from(userPlayLog)
			.where(eq(userPlayLog.nintendoAccountId, account.id));
		const knownTitleIds = new Set(existing.map((row) => row.titleId));

		for (const game of valid) {
			if (!knownTitleIds.has(game.titleId)) {
				console.error(
					'Widget games save: title %s not in play log for user %s',
					game.titleId,
					account.id
				);
				throw httpError('invalid_request');
			}
		}
	}

	await db.transaction(async (tx) => {
		await tx.delete(widgetSelectedGame).where(eq(widgetSelectedGame.nintendoAccountId, account.id));

		if (valid.length > 0) {
			await tx.insert(widgetSelectedGame).values(
				valid.map((game) => ({
					nintendoAccountId: account.id,
					titleId: game.titleId,
					slot: game.slot,
					iconUrl: game.iconUrl
				}))
			);
		}
	});

	return json({ games: await loadWidgetGames(account.id) });
};
