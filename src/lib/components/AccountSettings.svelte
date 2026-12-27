<script lang="ts">
	import type { FriendCodeSummary, VisibleSystemBotInfo } from '$lib/types/settings';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Bot from '@lucide/svelte/icons/bot';
	import Gamepad2 from '@lucide/svelte/icons/gamepad-2';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import UserRoundPlus from '@lucide/svelte/icons/user-round-plus';
	import DeleteAccountModal from './DeleteAccountModal.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { UserPlayLog } from '@benlawrencenz/nxapi/coral';
	import { formatPlayTime } from '$lib/utils/playTime';
	import getTitleIdFromEcUrl from '$lib/utils/getTitleIdFromEcUrl';

	let {
		visibleSystemBotInfo,
		friendCode,
		userPlayLog
	}: {
		visibleSystemBotInfo?: VisibleSystemBotInfo | null;
		friendCode?: FriendCodeSummary | null;
		userPlayLog: UserPlayLog | Promise<UserPlayLog>;
	} = $props();

	let deleteModalOpen = $state(false);

	const webServiceLabels: Record<string, string> = {
		splatnet3: m.coral_gws_splatnet3()
	};
</script>

<section aria-labelledby="account-heading">
	<h2 id="account-heading" class="mb-3 text-lg font-semibold">{m.settings_account_title()}</h2>

	<div class="overflow-hidden rounded-2xl border border-base-300 bg-base-200">
		<div class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
			{#if visibleSystemBotInfo}
				<img
					src={visibleSystemBotInfo.imageUri}
					class="size-11 shrink-0 rounded-full"
					alt={m.settings_account_bot_avatar_alt({ name: visibleSystemBotInfo.name })}
				/>
			{:else}
				<div class="grid size-11 shrink-0 place-items-center rounded-full bg-base-300">
					<Bot />
				</div>
			{/if}

			<div class="min-w-0 flex-1">
				<p class="font-semibold">
					{visibleSystemBotInfo?.name ?? m.settings_account_no_bot()}
				</p>
				<p class="text-sm opacity-65">{m.settings_account_bot_description()}</p>

				{#if visibleSystemBotInfo}
					<ul class="mt-1 space-y-0.5 text-sm opacity-50">
						{#each Object.entries(visibleSystemBotInfo.webServices) as [service, enabled] (service)}
							<li>
								{webServiceLabels[service] ?? service}: {enabled
									? m.common_available()
									: m.common_unavailable()}
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>

		<div class="border-t border-base-300"></div>

		{#if friendCode != null}
			<div class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
				<div class="grid size-11 shrink-0 place-items-center rounded-full bg-error/15 text-error">
					<UserRoundPlus />
				</div>

				<div class="min-w-0 flex-1">
					<p class="font-semibold">{m.settings_account_friend_code_title()}</p>
					<a class="mt-0.5 text-sm opacity-70" href={friendCode.url} target="_blank" rel="external"
						>SW-{friendCode.code}</a
					>
				</div>
			</div>

			<div class="border-t border-base-300"></div>
		{/if}

		{#await userPlayLog then playLog}
			<div class="flex items-center gap-4 p-5">
				<div class="grid size-11 shrink-0 place-items-center rounded-full bg-error/15 text-error">
					<Gamepad2 />
				</div>

				<div class="min-w-0 flex-1">
					<p class="font-semibold">{m.settings_account_play_log_title()}</p>
					<p class="mt-0.5 text-sm opacity-65">{m.settings_account_play_log_description()}</p>
				</div>

				<span class="shrink-0 text-sm opacity-60">
					{m.settings_account_play_log_total({ length: playLog.length })}
				</span>
			</div>

			<div class="px-5 pb-5">
				{#if playLog.length}
					<div class="overflow-hidden rounded-xl border border-base-300 bg-base-content/5">
						<ul class="max-h-96 divide-y divide-base-300 overflow-y-auto">
							{#each playLog as game (game.shopUri)}
								{@const gameUri = `https://fancy.org.uk/api/nxapi/title/${getTitleIdFromEcUrl(game.shopUri)}/redirect?source=Reef`}
								<li>
									<a
										href={gameUri}
										target="_blank"
										rel="external"
										class="flex items-center gap-3 px-4 py-3 transition hover:bg-base-content/10"
									>
										<img
											src={game.imageUri}
											alt={game.name}
											class="size-11 shrink-0 rounded-lg object-cover"
											loading="lazy"
										/>
										<div class="min-w-0 flex-1">
											<p class="truncate text-sm font-medium">{game.name}</p>
											<p class="text-xs opacity-60">
												{formatPlayTime(game.totalPlayTime, game.firstPlayedAt)}
											</p>
										</div>
									</a>
								</li>
							{/each}
						</ul>
					</div>
				{:else}
					<p
						class="rounded-xl border border-base-300 bg-base-content/5 px-4 py-3 text-sm opacity-65"
					>
						{m.settings_account_play_log_none()}
					</p>
				{/if}
			</div>

			<div class="border-t border-base-300"></div>
		{/await}

		<div class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
			<div class="grid size-11 shrink-0 place-items-center rounded-full bg-error/15 text-error">
				<LogOut />
			</div>

			<div class="min-w-0 flex-1">
				<p class="font-semibold">{m.common_sign_out()}</p>
				<p class="mt-0.5 text-sm opacity-65">{m.settings_account_sign_out_blurb()}</p>
			</div>

			<form method="POST" action="?/signOut">
				<button class="btn w-full btn-outline btn-error sm:w-auto" type="submit"
					>{m.common_sign_out()}</button
				>
			</form>
		</div>

		<div class="border-t border-base-300"></div>

		<div class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
			<div class="grid size-11 shrink-0 place-items-center rounded-full bg-error/15 text-error">
				<Trash2 />
			</div>

			<div class="min-w-0 flex-1">
				<p class="font-semibold">{m.settings_account_delete_title()}</p>
				<p class="mt-0.5 text-sm opacity-65">
					{m.settings_account_delete_description()}
				</p>
			</div>

			<button
				class="btn w-full btn-outline btn-error sm:w-auto"
				type="button"
				onclick={() => (deleteModalOpen = true)}
			>
				{m.settings_account_delete_action()}
			</button>
		</div>
	</div>

	<DeleteAccountModal bind:open={deleteModalOpen} />
</section>
