import type { Friend_4 } from 'nxapi/coral';
import type { DiscordActivity } from '$lib/types/discord-auth';

export enum MonitorScope {
    /** presence monitor is data that the bot can fetch */
    SYSTEM_BOT = 'system_bot',

    /** presence monitor is data that the user can fetch */
    USER = 'user'
}

export interface PresenceMonitorContext {
	coralFriend: Friend_4;
	enabledWebServices: {
        splatnet3: boolean;
        zeldaNotes: boolean;
	};
}

export type PresenceService = keyof PresenceMonitorContext['enabledWebServices'];

export interface MonitorPresenceInterface {
    refreshPresence(): void;
}

/**
 * A presence monitor has its own data source that it can fetch per sync
 * and then it modifies a Discord activity through its callback.
 * This implementation is inspired by nxapi (ellie is a genius)
 */
export abstract class PresenceMonitor {
    abstract readonly id: PresenceService;

    constructor(
        protected readonly presence: MonitorPresenceInterface
    ) { }

    async init(): Promise<void> { }

    async update(): Promise<void> { }

    onStop(): void { }

    protected refreshPresence(): void {
        this.presence.refreshPresence();
    }

	abstract callback(
		activity: DiscordActivity,
		context: PresenceMonitorContext
	): Promise<DiscordActivity | null> | DiscordActivity | null;
}

export async function applyActivityCallbacks(
	monitors: PresenceMonitor[],
	activity: DiscordActivity,
	context: PresenceMonitorContext
): Promise<DiscordActivity> {
	let current = activity;

	for (const monitor of monitors) {
		if (!context.enabledWebServices[monitor.id]) continue;

		const result = await monitor.callback(current, context);

		if (result != null) {
			current = result;
		}
	}

	return current;
}

export function setLargeImage(activity: DiscordActivity, large_image: string, large_text: string) {
	activity.assets = { ...activity.assets, large_image, large_text };
}

export function setSmallImage(activity: DiscordActivity, small_image: string, small_text: string) {
	activity.assets = { ...activity.assets, small_image, small_text };
}
