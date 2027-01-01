<script lang="ts">
	import { formatPlayTime } from "$lib/utils/playTime";
    import type { CurrentUser, Game } from "@benlawrencenz/nxapi/coral";
    import type { FriendCodeSummary } from "$lib/types/settings";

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
    let selectedGames = $state<(Game | null)[]>([userPlayLogs[0], userPlayLogs[1], userPlayLogs[2], userPlayLogs[3]]);

    $effect(() => {
        if (open && !dialog?.open) {
            dialog?.showModal();
        } else if (!open && dialog?.open) {
            dialog.close();
        }
    });

    function truncate(text: string, max = 32) {
      return text.length > max ? `${text.slice(0, max)}…` : text;
    }
</script>

<dialog bind:this={dialog} class="modal" onclose={() => (open = false)}>
    <div class="modal-box max-w-5xl">
        <div class="bg-base-200 p-4 rounded-2xl w-4/6">
            {#if user}
                <div class="mb-4 flex items-center justify-between gap-3">
                    <div class="min-w-0">
                        <p class="truncate font-semibold">{user.name}</p>
                        {#if friendCode}
                            <p class="text-sm opacity-60">SW-{friendCode.code}</p>
                        {/if}
                    </div>

                    <img
                        src={user.imageUri}
                        alt={user.name}
                        class="size-32 shrink-0 rounded-2xl object-cover"
                    />
                </div>
            {/if}

            <div class="grid grid-cols-2 gap-2">
                {#each selectedGames as game, i (i)}
                    {#if game === null}
                        <div class="flex items-center gap-4">
                            <div class="skeleton bg-none w-16 h-16 shrink-0 rounded"></div>

                            <div class="flex flex-col gap-3">
                                <div class="skeleton bg-none h-4 w-40"></div>
                                <div class="skeleton bg-none h-3 w-28"></div>
                            </div>
                        </div>
                    {:else}
                        <div class="flex items-center gap-4">
                            <img src={game.imageUri} alt={game.name} class="h-16 w-16 rounded" />

                            <div class="flex flex-col gap-1">
                                <p class="font-semibold">{truncate(game.name)}</p>
                                <p class="text-sm opacity-60">{formatPlayTime(game.totalPlayTime)}</p>
                            </div>
                        </div>
                    {/if}
                {/each}
            </div>
        </div>

        <div class="mt-4">
        {#each Array.from({ length: 4 }, (_, index) => index) as index (index)}
            <label for="widget-slot-{index}">Slot {index + 1}</label>
            <select class="select" id="widget-slot-{index}" bind:value={selectedGames[index]}>
                <option value={null}>None</option>
                {#each userPlayLogs as log, i (i)}
                    <option value={log}>{log.name}</option>
                {/each}
            </select>
        {/each}
        </div>
    </div>
</dialog>
