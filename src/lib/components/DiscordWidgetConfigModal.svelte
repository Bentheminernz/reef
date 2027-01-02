<script lang="ts">
    import { formatPlayTime } from "$lib/utils/playTime";
    import getTitleIdFromEcUrl from "$lib/utils/getTitleIdFromEcUrl";
    import type { CurrentUser, Game } from "@benlawrencenz/nxapi/coral";
    import type { FriendCodeSummary } from "$lib/types/settings";

    interface WidgetGameResponse {
        slot: number;
        titleId: string;
        iconUrl: string | null;
        name: string;
        imageUrl: string;
        totalPlayTime: number;
    }

    interface WidgetTile {
        name: string;
        imageUri: string;
        totalPlayTime: number;
    }

    let {
        userPlayLogs,
        user = null,
        friendCode = null,
        open = $bindable(false)
    }: {
        userPlayLogs: Game[];
        user?: CurrentUser<boolean> | null;
        friendCode?: FriendCodeSummary | null;
        open?: boolean;
    } = $props();

    let dialog = $state<HTMLDialogElement>();

    let selectedTitleIds = $state<(string | null)[]>([null, null, null, null]);
    let savedTiles = $state<Record<string, WidgetTile>>({});

    let loading = $state(false);
    let saving = $state(false);
    let result = $state<string | null>(null);

    const titleById = $derived.by(() => {
        const map = new Map<string, Game>();

        for (const game of userPlayLogs) {
            const id = getTitleIdFromEcUrl(game.shopUri);
            if (id != null) map.set(id, game);
        }

        return map;
    });

    const tiles = $derived.by<(WidgetTile | null)[]>(() =>
        selectedTitleIds.map((titleId) => {
            if (titleId == null) return null;

            return titleById.get(titleId) ?? savedTiles[titleId] ?? null;
        })
    );

    $effect(() => {
        if (open && !dialog?.open) {
            dialog?.showModal();
        } else if (!open && dialog?.open) {
            dialog.close();
        }
    });

    $effect(() => {
        if (open) void loadSelectedGames();
    });

    async function loadSelectedGames() {
        loading = true;
        result = null;

        try {
            const response = await fetch("/api/discord/widget/games");
            if (!response.ok) throw new Error("request failed");

            const data = (await response.json()) as { games?: WidgetGameResponse[] };
            const next: (string | null)[] = [null, null, null, null];
            const tiles: Record<string, WidgetTile> = {};

            for (const game of data.games ?? []) {
                if (!Number.isInteger(game.slot) || game.slot < 1 || game.slot > 4) continue;
                if (typeof game.titleId !== "string") continue;

                next[game.slot - 1] = game.titleId;
                tiles[game.titleId] = {
                    name: game.name,
                    imageUri: game.imageUrl,
                    totalPlayTime: game.totalPlayTime
                };
            }

            selectedTitleIds = next;
            savedTiles = tiles;
        } catch {
            result = "Failed to load your current widget games";
        } finally {
            loading = false;
        }
    }

    async function saveSelectedGames() {
        saving = true;
        result = null;

        const games = selectedTitleIds.flatMap((titleId, index) =>
            titleId == null ? [] : [{ slot: index + 1, titleId }]
        );

        try {
            const response = await fetch("/api/discord/widget/games", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ games })
            });

            if (!response.ok) throw new Error("request failed");

            result = "Saved";
        } catch {
            result = "Save failed";
        } finally {
            saving = false;
        }
    }
</script>

<dialog bind:this={dialog} class="modal" onclose={() => (open = false)}>
    <div class="modal-box max-w-3xl">
        <h3 class="mb-4 text-lg font-semibold">Discord widget</h3>

        <div class="mx-auto w-full max-w-2xl rounded-box border border-base-300 bg-base-200 p-5 sm:p-7">
            <div class="flex items-center justify-between gap-6">
                <div class="min-w-0">
                    <p class="text-2xl font-semibold sm:text-4xl">
                        {user?.name ?? "—"}
                    </p>
                    <p class="mt-1 text-base font-semibold opacity-60 sm:text-xl">
                        {friendCode ? `SW-${friendCode.code}` : ""}
                    </p>
                </div>

                {#if user}
                    <img
                        src={user.imageUri}
                        alt={user.name}
                        class="size-28 shrink-0 rounded-box object-cover sm:size-40"
                    />
                {/if}
            </div>

            <div class="my-5 h-px bg-base-300 sm:my-6"></div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {#each tiles as tile, i (i)}
                    {#if tile}
                        <div class="flex items-center gap-3.5 rounded-xl bg-base-300 p-3">
                            <img
                                src={tile.imageUri}
                                alt={tile.name}
                                class="size-14 shrink-0 rounded-xl object-cover"
                            />

                            <div class="min-w-0">
                                <p class="truncate text-sm font-bold sm:text-base">{tile.name}</p>
                                <p class="mt-1 text-xs font-semibold text-base-content/60 sm:text-sm">
                                    {tile.totalPlayTime > 0
                                        ? formatPlayTime(tile.totalPlayTime)
                                        : "No play time"}
                                </p>
                            </div>
                        </div>
                    {:else}
                        <div class="flex items-center gap-3.5 rounded-xl bg-base-300/50 p-3">
                            <div class="skeleton bg-none size-14 shrink-0 rounded-xl"></div>

                            <div class="flex w-full flex-col gap-2">
                                <div class="skeleton bg-none h-3.5 w-4/5 rounded"></div>
                                <div class="skeleton bg-none h-3 w-3/5 rounded"></div>
                            </div>
                        </div>
                    {/if}
                {/each}
            </div>
        </div>

        <div class="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {#each Array.from({ length: 4 }, (_, index) => index) as index (index)}
                <div class="flex flex-col gap-1">
                    <label for="widget-slot-{index}" class="text-sm font-medium">
                        Slot {index + 1}
                    </label>
                    <select
                        class="select w-full"
                        id="widget-slot-{index}"
                        bind:value={selectedTitleIds[index]}
                        disabled={loading}
                    >
                        <option value={null}>None</option>
                        {#each userPlayLogs as log (log.shopUri)}
                            {@const id = getTitleIdFromEcUrl(log.shopUri)}
                            {#if id != null}
                                <option value={id}>{log.name}</option>
                            {/if}
                        {/each}
                    </select>
                </div>
            {/each}
        </div>

        <div class="modal-action">
            <form method="dialog">
                <button class="btn" type="button">Close</button>
            </form>

            <button
                class="btn btn-primary"
                type="button"
                onclick={saveSelectedGames}
                disabled={saving || loading}
            >
                {saving ? "Saving…" : "Save Widget Games"}
            </button>
        </div>

        {#if result}
            <p class="mt-2 text-center text-sm opacity-70" aria-live="polite">{result}</p>
        {/if}
    </div>
</dialog>
