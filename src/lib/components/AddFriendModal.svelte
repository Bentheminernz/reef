<script lang="ts">
	import type { FriendCodeUser } from '@benlawrencenz/nxapi/coral';
	import formatFriendCode from '$lib/utils/formatFriendCode';
	import { m } from '$lib/paraglide/messages';
	import { errorMessage, ReefError } from '$lib/types/errors';

	let {
		open = $bindable(false)
	}: {
		open: boolean;
	} = $props();

	const FRIEND_CODE = /^\d{4}-\d{4}-\d{4}$/;

	let friendLookupOption = $state<'discord' | 'coral'>('coral');
	let discordUsername = $state<string>('');

	let dialog = $state<HTMLDialogElement>();
	let friendCode = $state<string>('');
	let lookupState = $state<'idle' | 'loading' | 'found' | 'error'>('idle');
	let lookupUser = $state<FriendCodeUser>();
	let lookupError = $state('');
	let isFriend = $state(false);
	let isSelf = $state(false);
	let sendState = $state<'idle' | 'sending' | 'sent' | 'error'>('idle');
	let sendError = $state('');

	let lookupController: AbortController | undefined;
	let lastLookedUp = '';

	$effect(() => {
		if (open && !dialog?.open) {
			dialog?.showModal();
		} else if (!open && dialog?.open) {
			dialog.close();
		}
	});

	$effect(() => {
		if (!open) reset();
	});

	$effect(() => {
		const code = friendCode;

		if (friendLookupOption !== 'coral') return;

		if (!FRIEND_CODE.test(code)) {
			clearLookup();
			return;
		}

		if (code === lastLookedUp) return;

		const timer = setTimeout(() => {
			lastLookedUp = code;
			void lookup(code, 'coral');
		}, 350);

		return () => clearTimeout(timer);
	});

	$effect(() => {
		const username = discordUsername;

		if (friendLookupOption !== 'discord') return;

		if (!username.trim()) {
			clearLookup();
			return;
		}

		if (username === lastLookedUp) return;

		const timer = setTimeout(() => {
			lastLookedUp = username;
			void lookup(username, 'discord');
		}, 350);

		return () => clearTimeout(timer);
	});

	$effect(() => {
		// Switching tabs aborts any in-flight lookup and resets the result.
		// eslint-disable-next-line @typescript-eslint/no-unused-expressions
		friendLookupOption;
		lookupController?.abort();
		lookupController = undefined;
		lastLookedUp = '';
		clearResult();
	});

	function reset() {
		lookupController?.abort();
		lookupController = undefined;
		lastLookedUp = '';
		friendCode = '';
		discordUsername = '';
		clearResult();
	}

	function clearLookup() {
		lookupController?.abort();
		lookupController = undefined;
		lastLookedUp = '';
		clearResult();
	}

	function clearResult() {
		lookupState = 'idle';
		lookupUser = undefined;
		lookupError = '';
		isFriend = false;
		isSelf = false;
		sendState = 'idle';
		sendError = '';
	}

	async function lookup(query: string, option: 'coral' | 'discord') {
		lookupController?.abort();

		const controller = new AbortController();
		lookupController = controller;

		lookupState = 'loading';
		lookupUser = undefined;
		lookupError = '';
		isFriend = false;
		isSelf = false;
		sendState = 'idle';
		sendError = '';

		try {
			const [endpoint, param] =
				option === 'discord'
					? ['/api/friends/lookup/discordUsername', 'username']
					: ['/api/friends/lookup/code', 'code'];

			const response = await fetch(`${endpoint}?${param}=${encodeURIComponent(query)}`, {
				signal: controller.signal
			});

			if (!response.ok) {
				throw await ReefError.fromResponse(response);
			}

			const data = (await response.json()) as {
				user: FriendCodeUser;
				isFriend: boolean;
				isSelf: boolean;
			};

			lookupUser = data.user;
			isFriend = data.isFriend;
			isSelf = data.isSelf;
			lookupState = 'found';
		} catch (error) {
			if (controller.signal.aborted) return;

			lookupState = 'error';
			lookupError = errorMessage(error);
		}
	}

	async function sendFriendRequest() {
		if (!lookupUser || sendState === 'sending' || sendState === 'sent') return;

		sendState = 'sending';
		sendError = '';

		try {
			const response = await fetch(`/api/friends/${lookupUser.nsaId}/request`, { method: 'POST' });

			if (!response.ok) {
				throw await ReefError.fromResponse(response);
			}

			sendState = 'sent';
		} catch (error) {
			sendState = 'error';
			sendError = errorMessage(error);
		}
	}

	function onFriendCodeInput(event: Event & { currentTarget: HTMLInputElement }) {
		const formatted = formatFriendCode(event.currentTarget.value);

		if (event.currentTarget.value !== formatted) {
			event.currentTarget.value = formatted;
		}

		friendCode = formatted;
	}
</script>

<dialog bind:this={dialog} class="modal" onclose={() => (open = false)}>
	<div class="modal-box max-w-lg">
		<h2 class="mb-2 text-xl font-bold">{m.add_friend_title()}</h2>

		<div role="tablist" class="tabs tabs-box">
			<button
				type="button"
				role="tab"
				tabindex="0"
				onclick={() => {
					friendLookupOption = 'coral';
				}}
				class="tab w-1/2 {friendLookupOption === 'coral' ? 'tab-active' : ''}"
				>{m.add_friend_tab_friend_code()}</button
			>
			<button
				type="button"
				role="tab"
				tabindex="0"
				onclick={() => {
					friendLookupOption = 'discord';
				}}
				class="tab w-1/2 {friendLookupOption === 'discord' ? 'tab-active' : ''}"
				>{m.add_friend_tab_discord()}</button
			>
		</div>

		<p class="mt-1 text-sm opacity-65">
			{#if friendLookupOption == 'coral'}
				{m.add_friend_help_code()}
			{:else}
				{m.add_friend_help_discord()}
			{/if}
		</p>

		<div class="relative mt-5">
			{#if friendLookupOption == 'coral'}
				<input
					bind:value={friendCode}
					oninput={onFriendCodeInput}
					class="input w-full pr-12 text-center font-mono text-xl tracking-widest input-lg"
					inputmode="numeric"
					placeholder="0000-0000-0000"
					aria-label={m.add_friend_friend_code_label()}
				/>
			{:else}
				<input
					bind:value={discordUsername}
					class="input w-full"
					placeholder={m.add_friend_discord_username_placeholder()}
					aria-label={m.add_friend_discord_username_label()}
				/>
			{/if}

			{#if lookupState === 'loading'}
				<span
					class="loading absolute top-1/2 right-4 -translate-y-1/2 loading-spinner"
					aria-hidden="true"
				></span>
			{/if}
		</div>

		<div class="mt-4" aria-live="polite">
			{#if lookupState === 'found' && lookupUser}
				<div class="flex items-center gap-4 rounded-2xl border border-base-300 bg-base-200 p-4">
					<img
						src={lookupUser.image2Uri}
						alt=""
						class="size-14 shrink-0 rounded-full bg-base-300 object-cover"
					/>

					<div class="min-w-0 flex-1">
						<p class="truncate font-semibold">{lookupUser.name}</p>
						<p class="truncate font-mono text-xs opacity-55">{lookupUser.nsaId}</p>

						{#if isSelf}
							<p class="mt-1 text-xs opacity-65">{m.add_friend_this_is_you()}</p>
						{:else if isFriend}
							<p class="mt-1 text-xs text-success">{m.add_friend_already_friend()}</p>
						{/if}
					</div>

					<div class="shrink-0">
						{#if isSelf}
							<span class="badge badge-ghost">{m.add_friend_badge_you()}</span>
						{:else if isFriend}
							<span class="badge badge-soft badge-success">{m.add_friend_badge_friends()}</span>
						{:else if sendState === 'sent'}
							<span class="badge badge-success">{m.add_friend_request_sent()}</span>
						{:else if sendState === 'sending'}
							<span class="loading loading-md loading-spinner text-primary"></span>
						{:else}
							<button class="btn btn-primary btn-sm" type="button" onclick={sendFriendRequest}>
								{m.add_friend_send_request()}
							</button>
						{/if}
					</div>
				</div>

				{#if sendState === 'error'}
					<p class="mt-2 text-sm text-error">{sendError}</p>
				{/if}
			{:else if lookupState === 'error'}
				<div class="alert rounded text-sm alert-error">
					<span>{lookupError}</span>
					{#if friendLookupOption === 'coral'}
						<button
							class="btn btn-sm"
							type="button"
							onclick={() => {
								lastLookedUp = '';
								if (friendLookupOption === 'discord') {
									void lookup(discordUsername, 'discord');
								} else {
									void lookup(friendCode, 'coral');
								}
							}}
						>
							{m.common_try_again()}
						</button>
					{/if}
				</div>
			{:else if lookupState === 'idle'}
				<div
					class="flex items-center justify-center rounded-2xl border border-dashed border-base-300 py-6"
				>
					<p class="text-sm opacity-50">{m.add_friend_no_player()}</p>
				</div>
			{/if}
		</div>

		<div class="modal-action">
			<form method="dialog">
				<button class="btn">{m.common_close()}</button>
			</form>
		</div>
	</div>

	<form method="dialog" class="modal-backdrop">
		<button>{m.common_close()}</button>
	</form>
</dialog>
