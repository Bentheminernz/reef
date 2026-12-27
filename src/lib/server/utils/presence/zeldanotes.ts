import { type TotkPlayerLayer, type MapSyncMessage, GameId } from 'zelda-notes-types/types';
import type { ZeldaNotesApi } from '@benlawrencenz/nxapi/zelda-notes';
import {
	PresenceMonitor,
	setLargeImage,
	setSmallImage,
	type PresenceMonitorContext
} from './monitor';
import type { DiscordActivity } from '$lib/types/discord-auth';
import {
    getBotwLocationImage,
    getBotwLocationName,
	getBotwStableRegion,
	getBotwTowerRegion,
	getBotwVillageRegion,
	getOotLocation,
	getOotLocationImage,
	getOotLocationName,
	getTotkAbandonedMineRegion,
	getTotkLocationImage,
	getTotkLocationName,
	getTotkPlayerLevel,
	getTotkSkyArchipelagoRegion,
	getTotkStableRegion,
	getTotkTowerRegion,
	getTotkVillageRegion,
    type BotwLocationRegionName,
    type OotLocationId,
    type TotkLocationRegionName
} from 'zelda-notes-types/utils';

type ZeldaNotesGame = 'botw' | 'totk' | 'oot';

type ZeldaNotesStream = ReturnType<ZeldaNotesApi['createMapSyncEventSource']>['stream'];

type ZeldaNotesLocation =
    | { game: 'botw'; region: BotwLocationRegionName | null; coords: [number, number, number] }
    | { game: 'totk'; region: TotkLocationRegionName | null; coords: [number, number, number]; layer?: TotkPlayerLayer}
    | { game: 'oot'; region: OotLocationId | null; stageId: string; zoneId: string; isChild?: boolean };

const RESPONSE_TIMEOUT_MS = 30_000;
const MAX_FAILURES = 3;

const EXPLORATION_TERMS = ['Exploring', 'Navigating', 'Traversing', 'Wandering'];

export class ZeldaNotesMonitor extends PresenceMonitor {
	readonly id = 'zeldaNotes';

	private stream: ZeldaNotesStream | null = null;
	private location: ZeldaNotesLocation | null = null;

	private stopped = false;
	private connecting = false;
	private retryAt = 0;
	private failures = 0;
	private lastResponseAt = 0;

	constructor(
		refreshPresence: () => void,
		private readonly game: ZeldaNotesGame,
		private readonly getApi: () => Promise<ZeldaNotesApi>
	) {
		super(refreshPresence);
	}

	async init(): Promise<void> {
		this.connect();
	}

	async update(): Promise<void> {
		if (this.stopped || this.connecting) return;

		if (this.stream && Date.now() - this.lastResponseAt > RESPONSE_TIMEOUT_MS) {
			const stream = this.stream;
			this.stream = null;
			stream.close();
			this.scheduleRetry();
		}

		if (!this.stream && Date.now() >= this.retryAt) {
			this.connect();
		}
	}

	private connect(): void {
		if (this.stopped || this.connecting || this.stream) {
			return;
		}

		this.connecting = true;

		void this.openStream()
			.catch((error) => {
				if (this.stopped) return;

				console.error(
					'[zelda-notes] unable to start monitor:',
					error instanceof Error ? error.message : 'unknown'
				);

				this.scheduleRetry();
			})
			.finally(() => {
				this.connecting = false;
			});
	}

	private async openStream(): Promise<void> {
		const api = await this.getApi();

		if (this.stopped) return;

		const { stream } = api.createMapSyncEventSource(GameId[this.game]);

		this.stream = stream;
		this.lastResponseAt = Date.now();

		stream.addEventListener('open', () => {
			if (this.stream !== stream) return;

			this.lastResponseAt = Date.now();

			const recovered = this.failures > 0;
			this.failures = 0;
			this.retryAt = 0;
			if (recovered) this.refreshPresence();
		});

		stream.addEventListener('message', (event) => {
			if (this.stopped || this.stream !== stream) return;

			this.lastResponseAt = Date.now();
			this.handleMessage(event);
		});

		stream.addEventListener('error', (event) => {
			if (this.stopped || this.stream !== stream) return;

			const error = event.error as Error & {
				response?: { status?: number };
			};

			const status = error.response?.status;

			if (status === 401 || status === 403) {
				this.stream = null;
				stream.close();

				this.scheduleRetry();
				return;
			}

			this.setLocation(null);
		});
	}

	private scheduleRetry(): void {
		this.failures++;

		const delay = this.failures === 2 ? 10 * 60_000 : 30_000;

		this.retryAt = this.failures >= MAX_FAILURES ? Infinity : Date.now() + delay;
		this.location = null;
		this.refreshPresence();
	}

	private handleMessage(event: MessageEvent<string>): void {
		let message: MapSyncMessage;

		try {
			message = JSON.parse(event.data) as MapSyncMessage;
		} catch {
			return;
		}

		if (!message || message.messageType !== 'map_sync_player_info') return;

		if (message.gameId !== GameId[this.game]) return;

		const pos = message.playerPos;

		if (!Array.isArray(pos) || pos.length !== 3 || !pos.every(Number.isFinite)) return;

		if (this.game === 'totk' && message.gameId === GameId.totk) {
    		const region = getTotkVillageRegion(message.playerPos) ??
                getTotkStableRegion(message.playerPos) ??
                getTotkTowerRegion(message.playerPos) ??
                getTotkAbandonedMineRegion(message.playerPos) ??
                getTotkSkyArchipelagoRegion(message.playerPos);

            this.setLocation({
                game: 'totk',
                region,
                coords: message.playerPos,
				layer: message.playerLayer
			});
		} else if (this.game === 'botw' && message.gameId === GameId.botw) {
			const region =
				getBotwVillageRegion(pos) ?? getBotwStableRegion(pos) ?? getBotwTowerRegion(pos);

            this.setLocation({
                game: 'botw',
                region,
				coords: message.playerPos
			});
        } else if (this.game === 'oot' && message.gameId === GameId.oot) {
            const region = getOotLocation(message.stageId, message.zoneId)?.locationId ?? null;

            this.setLocation({
                game: 'oot',
                region,
                stageId: message.stageId,
                zoneId: message.zoneId,
                isChild: message.isChild
            })
		}
	}

	private setLocation(location: ZeldaNotesLocation | null): void {
    	const level = location?.game === 'totk'
                ? location.layer ?? getTotkPlayerLevel(location.coords)
                : null;
        const previous_level = this.location?.game === 'totk'
            ? this.location.layer ?? getTotkPlayerLevel(this.location.coords)
            : null;
        if (location?.game === this.location?.game &&
            location?.region === this.location?.region &&
            level === previous_level
        ) return;

		this.location = location;
		this.refreshPresence();
	}

	onStop(): void {
		this.stopped = true;

		const stream = this.stream;

		this.stream = null;
		this.location = null;

		stream?.close();
	}

	callback(activity: DiscordActivity, context: PresenceMonitorContext): DiscordActivity | null {
		if (!this.stream && this.failures > 0) {
			return null;
		}

		return buildZeldaNotesDiscordActivity(activity, context, this.location);
	}
}

export function buildZeldaNotesDiscordActivity(
	activity: DiscordActivity,
	context: PresenceMonitorContext,
	location: ZeldaNotesLocation | null
): DiscordActivity {
	const presence = context.coralFriend.presence;

	if (!('name' in presence.game)) return activity;

	const game = presence.game;

	if (game.sysDescription.trim() === '' && activity.details) {
		activity.state = activity.details;
    }

    const exploration_term =
		EXPLORATION_TERMS[Math.floor(Math.random() * EXPLORATION_TERMS.length)] ?? 'Exploring';

	if (!location) {
		activity.details = `${exploration_term} Hyrule`;

		return activity;
	}

	const location_name = location.region
		? location.game === 'oot'
			? getOotLocationName(location.region)
			: location.game === 'totk'
				? getTotkLocationName(location.region)
				: getBotwLocationName(location.region)
		: location.game === 'totk'
			? `the ${getTotkPlayerLevel(location.coords)}`
			: 'Hyrule';

	if (location.region) {
		setLargeImage(
			activity,
			location.game === 'oot'
				? getOotLocationImage(location.region)
				: location.game === 'totk'
					? getTotkLocationImage(location.region)
					: getBotwLocationImage(location.region),
			location_name + ' | RPC by Reef'
		);

		setSmallImage(activity, game.imageUri, game.name);
	}

	activity.details = `${exploration_term} ${location_name}`;

	if (location.game === 'oot' && location.isChild != null) {
		activity.details += ` as ${location.isChild ? 'Child Link' : 'Adult Link'}`;
    }

	return activity;
}
