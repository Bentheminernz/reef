import { PresenceState, type Friend_4, type PresencePlatform } from "nxapi/coral";
import { MonitorScope, type MonitorPresenceInterface, type PresenceMonitor, type PresenceService } from "./monitor"
import { SplatNet3Monitor } from "./splatnet3";
import { getSystemBotSplatnetApi } from "$lib/server/coral";
import { getTitleIdFromEcUrl } from "nxapi";

type BotMonitorConfiguration = {
    service: PresenceService;
    scope: MonitorScope.SYSTEM_BOT;
    platform?: PresencePlatform;

    create(
        presence: MonitorPresenceInterface,
        botId: string
    ): PresenceMonitor;
}

type UserMonitorConfiguration = {
	service: PresenceService;
	scope: MonitorScope.USER;
	platform?: PresencePlatform;

	create(
		presence: MonitorPresenceInterface,
		accountId: string,
		nsaId: string
	): PresenceMonitor;
};

export type PresenceTitleConfig =
	| BotMonitorConfiguration
    | UserMonitorConfiguration;

const splatnet3: BotMonitorConfiguration = {
    service: 'splatnet3',
    scope: MonitorScope.SYSTEM_BOT,

    create: (presence, botId) => new SplatNet3Monitor(
        presence,
        () => getSystemBotSplatnetApi(botId)
    )
}

export const titles = new Map<string, PresenceTitleConfig>([
	// splatoon 3
	['0100c2500fc20000', splatnet3],
]);

export const botMonitors = [
	...new Set(
		[...titles.values()].filter(
			(config): config is BotMonitorConfiguration =>
				config.scope === MonitorScope.SYSTEM_BOT
		)
	)
];

export function getPresenceTitleConfig(friend: Friend_4) {
	const presence = friend.presence;

	if (
		presence.state !== PresenceState.PLAYING &&
		presence.state !== PresenceState.ONLINE
	) {
		return null;
	}

	const titleId = getTitleIdFromEcUrl(
		presence.game.shopUri
	);

	if (!titleId) return null;

	const config = titles.get(titleId);

	if (!config) return null;

	if (
		config.platform != null &&
		config.platform !== presence.platform
	) {
		return null;
	}

	return {
		titleId,
		config
	};
}
