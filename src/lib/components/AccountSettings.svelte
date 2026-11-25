<script lang="ts">
	import type { FriendCodeSummary, VisibleSystemBotInfo } from '$lib/types/settings';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Bot from '@lucide/svelte/icons/bot';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import UserRoundPlus from '@lucide/svelte/icons/user-round-plus';
	import DeleteAccountModal from './DeleteAccountModal.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { UserPlayLog } from 'nxapi/coral';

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
                    <a class="mt-0.5 text-sm opacity-70" href="{friendCode.url}" target="_blank">SW-{friendCode.code}</a>
                </div>
    		</div>

    		<div class="border-t border-base-300"></div>
		{/if}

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
