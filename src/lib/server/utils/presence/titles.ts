import { PresencePlatform, PresenceState, type Friend_4 } from '@benlawrencenz/nxapi/coral';
import { getSystemBotSplatnetApi, getZeldaNotesApi } from '$lib/server/coral';
import getTitleIdFromEcUrl from '$lib/utils/getTitleIdFromEcUrl';
import { MonitorScope } from './monitor';
import { SplatNet3Monitor } from './splatnet3';
import { ZeldaNotesMonitor } from './zeldanotes';

function zelda(
    game: 'botw' | 'totk' | 'oot',
    match: { platform?: PresencePlatform; nameIncludes?: string } = {}
) {
    return {
        scope: MonitorScope.USER,
        service: 'zeldaNotes',
        create: (refresh: () => void, accountId: string, nsaId: string) =>
            new ZeldaNotesMonitor(refresh, game, () => getZeldaNotesApi(accountId, nsaId)),
        ...match
    } as const;
}


const titles = {
	'0100c2500fc20000': { scope: MonitorScope.SYSTEM_BOT, service: 'splatnet3' },
	'01007ef00011e000': zelda('botw', {
		platform: PresencePlatform.OUNCE,
		nameIncludes: 'Nintendo Switch 2 Edition'
	}),
	'0100f2c0115b6000': zelda('totk', {
		platform: PresencePlatform.OUNCE,
		nameIncludes: 'Nintendo Switch 2 Edition'
	}),
	'0400486024dec000': zelda('oot', { platform: PresencePlatform.OUNCE })
} as const;

export function getPresenceTitleConfig({ presence }: Friend_4) {
	if (presence.state !== PresenceState.PLAYING && presence.state !== PresenceState.ONLINE) return;
	const id = getTitleIdFromEcUrl(presence.game.shopUri);
	if (!id || !(id in titles)) return;
	const title = titles[id as keyof typeof titles];
	if ('platform' in title && presence.platform !== title.platform) return;
	if ('nameIncludes' in title && !presence.game.name.includes(title.nameIncludes)) return;
	return title;
}

export async function getBotMonitor(botId: string) {
	try {
		const monitor = new SplatNet3Monitor(await getSystemBotSplatnetApi(botId));
		await monitor.update();
		return monitor;
	} catch (error) {
		console.error(`[presence-sync] SplatNet 3 unavailable for bot ${botId}:`, error);
		return null;
	}
}
