import type { TotkPlayerLayer, MapSyncMessage } from "zelda-notes-types/types";
import { ZeldaNotesApi } from "nxapi/zelda-notes";
import { PresenceMonitor, setLargeImage, setSmallImage, type MonitorPresenceInterface, type PresenceMonitorContext } from "./monitor";
import type { DiscordActivity } from "$lib/types/discord-auth";
import {
	getBotwLocationImage,
	getBotwLocationName,
	getBotwStableRegion,
	getBotwTowerRegion,
	getBotwVillageRegion,
	getTotkAbandonedMineRegion,
	getTotkLocationImage,
	getTotkLocationName,
	getTotkPlayerLevel,
	getTotkSkyArchipelagoRegion,
	getTotkStableRegion,
	getTotkTowerRegion,
	getTotkVillageRegion
} from 'zelda-notes-types/utils';

type ZeldaNotesGame = 'botw' | 'totk';

type ZeldaNotesStream = ReturnType<
	ZeldaNotesApi['createMapSyncEventSource']
>['stream'];

interface ZeldaNotesLocation {
	region: string | null;
	layer: TotkPlayerLayer | null;
	name: string;
	image: string | null;
}

const GAME_IDS = {
	botw: '0',
	totk: '1'
} as const;

export class ZeldaNotesMonitor extends PresenceMonitor {
    readonly id = 'zeldaNotes';

   	private stream: ZeldaNotesStream | null = null;
	private location: ZeldaNotesLocation | null = null;

	private stopped = false;
	private connecting = false;
	private retryAt = 0;
    private failures = 0;

    constructor(
        presence: MonitorPresenceInterface,
        private readonly game: ZeldaNotesGame,
        private readonly getApi: () => Promise<ZeldaNotesApi>
    ) {
        super(presence);
    }

    async init(): Promise<void> {
        this.connect();
    }

    async update(): Promise<void> {
        if (!this.stopped && !this.stream && !this.connecting && Date.now() >= this.retryAt) {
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

                console.error('[zelda-notes] unable to start monitor:', error instanceof Error ? error.message : 'unknown');

                this.scheduleRetry();
            })
            .finally(() => {
                this.connecting = false;
            })
    }

    private async openStream(): Promise<void> {
        const api = await this.getApi();

        if (this.stopped) return;

        const { stream } = api.createMapSyncEventSource(
            GAME_IDS[this.game]
        );

        this.stream = stream;

        stream.addEventListener('open', () => {
            if (this.stream !== stream) return;

            this.failures = 0;
            this.retryAt = 0;
        })

        stream.addEventListener('message', (event) => {
			if (this.stopped || this.stream !== stream) return;

			this.handleMessage(event);
		});

		stream.addEventListener('error', (event) => {
			if (this.stopped || this.stream !== stream) return;

			this.setLocation(null);

			const error = event.error as Error & {
				response?: { status?: number };
			};

			const status = error.response?.status;

			// The SSE connection itself may have expired credentials.
			if (status === 401 || status === 403) {
				this.stream = null;
				stream.close();

				this.scheduleRetry();
			}

			// Ordinary connection failures are reconnected by nxapi.
		});
	}

	private scheduleRetry(): void {
		this.failures++;

		const delay = Math.min(
			30_000 * 2 ** Math.min(this.failures - 1, 5),
			15 * 60_000
		);

		this.retryAt = Date.now() + delay;
	}

	private handleMessage(event: MessageEvent<string>): void {
		let message: MapSyncMessage;

		try {
			message = JSON.parse(event.data) as MapSyncMessage;
		} catch {
			return;
		}

		if (
			!message ||
			message.messageType !== 'map_sync_player_info'
		) return;

		if (message.gameId !== GAME_IDS[this.game]) return;

		const pos = message.playerPos;

		if (
			!Array.isArray(pos) ||
			pos.length !== 3 ||
			!pos.every(Number.isFinite)
		) return;

		if (this.game === 'totk') {
			const layer =
				'playerLayer' in message
					? message.playerLayer
					: undefined;

			const region =
				getTotkVillageRegion(pos, layer) ??
				getTotkStableRegion(pos, layer) ??
				getTotkTowerRegion(pos, layer) ??
				getTotkAbandonedMineRegion(pos, layer) ??
				getTotkSkyArchipelagoRegion(pos, layer);

			const level =
				layer === 'Ground'
					? 'Surface'
					: layer === 'Underground'
						? 'Depths'
						: layer === 'Sky'
							? 'Sky'
							: getTotkPlayerLevel(pos);

			this.setLocation({
				region,
				layer: layer ?? null,
				name: region
					? getTotkLocationName(region)
					: `the ${level}`,
				image: region
					? getTotkLocationImage(region)
					: null
			});
		} else {
			const region =
				getBotwVillageRegion(pos) ??
				getBotwStableRegion(pos) ??
				getBotwTowerRegion(pos);

			this.setLocation({
				region,
				layer: null,
				name: region
					? getBotwLocationName(region)
					: 'Hyrule',
				image: region
					? getBotwLocationImage(region)
					: null
			});
		}
	}

	private setLocation(
		location: ZeldaNotesLocation | null
	): void {
		if (
			this.location?.region === location?.region &&
			this.location?.layer === location?.layer &&
			this.location?.name === location?.name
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

	callback(
		activity: DiscordActivity,
		context: PresenceMonitorContext
	): DiscordActivity | null {
		// Authentication failed; use Reef's standard activity.
		if (!this.stream && this.failures > 0) {
			return null;
		}

		return buildZeldaNotesDiscordActivity(
			activity,
			context,
			this.location
		);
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

    if (!location) {
        activity.details = 'Exploring Hyrule';

        return activity;
    }

    activity.details = `Exploring ${location.name}`;

    if (location.image) {
        setLargeImage(
            activity,
            location.image,
            location.name
        );

        setSmallImage(
            activity,
            game.imageUri,
            game.name
        );

        // The small icon now represents the game rather than the user.
        if (activity.assets) {
            delete activity.assets.small_url;
        }
    }

    return activity;
}
