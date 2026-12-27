<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import type { Friend_4 } from '@benlawrencenz/nxapi/coral';
	import { timeAgo } from '$lib/utils/timeAgo';
	import type { SignupBlockedReason } from '$lib/types/signup';
	import { m } from '$lib/paraglide/messages';
	import { errorMessage, ReefError } from '$lib/types/errors';

	let { reason = null, linked = false }: { reason?: SignupBlockedReason | null; linked?: boolean } =
		$props();

	let friends = $state<Friend_4[] | null>(null);
	let loading = $state(true);
	let loadError = $state('');
	let unfriending = $state<string | null>(null);
	let actionError = $state('');
	let retrying = $state(false);
	let enabling = $state(false);

	$effect(() => {
		if (reason === 'friend-limit') {
			void loadFriends();
		}
	});

	async function loadFriends() {
		loading = true;
		loadError = '';
		actionError = '';

		try {
			const response = await fetch('/api/friends');

			if (!response.ok) {
				throw await ReefError.fromResponse(response);
			}

			const data = (await response.json()) as { friends: Friend_4[] };
			friends = data.friends;
		} catch (error) {
			loadError = errorMessage(error);
		} finally {
			loading = false;
		}
	}

	async function unfriend(friend: Friend_4) {
		if (unfriending != null) return;

		unfriending = friend.nsaId;
		actionError = '';

		try {
			const response = await fetch(`/api/friends/${friend.nsaId}`, { method: 'DELETE' });

			if (!response.ok) {
				throw await ReefError.fromResponse(response);
			}

			friends = friends?.filter((entry) => entry.nsaId !== friend.nsaId) ?? null;
		} catch (error) {
			actionError =
				error instanceof Error && !(error instanceof ReefError)
					? error.message
					: errorMessage(error);
		} finally {
			unfriending = null;
		}
	}

	async function continueSignup() {
		if (retrying) return;

		retrying = true;
		actionError = '';

		try {
			if (!linked) {
				const linkResponse = await fetch('/api/discord/generate-url');

				if (!linkResponse.ok) {
					throw await ReefError.fromResponse(linkResponse);
				}

				const { authoriseURL } = (await linkResponse.json()) as { authoriseURL?: string };

				if (typeof authoriseURL !== 'string') {
					throw new Error(m.signup_status_invalid_url());
				}

				window.location.href = authoriseURL;
				return;
			}

			const response = await fetch('/api/signup/retry', { method: 'POST' });
			const data = (await response.json().catch(() => null)) as { status?: string } | null;

			if (!response.ok || data?.status !== 'complete') {
				throw new Error(
					data?.status === 'friend-limit'
						? m.signup_status_friend_limit()
						: data?.status === 'requests-disabled'
							? m.signup_status_requests_disabled()
							: data?.status === 'no-capacity'
								? m.signup_status_no_capacity()
								: m.signup_status_failed()
				);
			}

			await invalidateAll();
		} catch (error) {
			actionError =
				error instanceof Error && !(error instanceof ReefError)
					? error.message
					: errorMessage(error);
		} finally {
			retrying = false;
		}
	}

	async function enableFriendRequestsAndRetry() {
		if (enabling || retrying) return;

		enabling = true;
		actionError = '';

		try {
			const response = await fetch('/api/nso/changePermissions', {
				method: 'PUT',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ type: 'friend-request', value: true })
			});

			if (!response.ok) {
				throw await ReefError.fromResponse(response);
			}

			await continueSignup();
		} catch (error) {
			actionError =
				error instanceof Error && !(error instanceof ReefError)
					? error.message
					: errorMessage(error);
		} finally {
			enabling = false;
		}
	}

	function statusLine(friend: Friend_4): string {
		const presence = friend.presence;

		if (presence.state === 'OFFLINE') {
			return m.signup_status_offline({ time: timeAgo(presence.logoutAt) });
		}
		if ('name' in presence.game) {
			return m.signup_status_online_game({ game: presence.game.name });
		}
		return m.common_online();
	}
</script>

<div
	class="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
	role="dialog"
	aria-modal="true"
	aria-labelledby={reason === 'requests-disabled'
		? 'requests-disabled-title'
		: reason === 'friend-limit'
			? 'friend-limit-title'
			: 'enrolment-failed-title'}
>
	<div
		class="flex max-h-full w-full max-w-md flex-col gap-4 overflow-hidden rounded-2xl border border-base-300 bg-base-100 shadow-xl"
	>
		{#if reason === 'requests-disabled'}
			<header class="flex flex-col gap-2 px-5 pt-5">
				<div class="flex items-center gap-3">
					<div
						class="grid size-11 shrink-0 place-items-center rounded-full bg-warning/15 text-warning"
					>
						<CircleAlert class="size-6" aria-hidden="true" />
					</div>
					<div>
						<h2 id="requests-disabled-title" class="text-lg font-bold">
							{m.signup_requests_title()}
						</h2>
						<p class="text-xs opacity-65">{m.signup_enrolment_heading()}</p>
					</div>
				</div>

				<p class="text-sm opacity-80">
					{m.signup_requests_body()}
				</p>
			</header>

			<div class="flex flex-col gap-2 px-5">
				<div class="alert rounded text-sm alert-info">
					<span>{m.signup_requests_disabled_alert()}</span>
				</div>
			</div>

			<footer class="flex flex-col gap-2 border-t border-base-300 px-5 py-4">
				{#if actionError}
					<p class="text-sm text-error" aria-live="polite">{actionError}</p>
				{/if}

				<button
					class="btn w-full btn-primary"
					type="button"
					onclick={enableFriendRequestsAndRetry}
					disabled={enabling || retrying}
				>
					{enabling
						? m.signup_enabling_requests()
						: retrying
							? m.signup_adding_system_user()
							: m.signup_enable_requests_button()}
				</button>

				<button
					class="btn w-full btn-outline"
					type="button"
					onclick={continueSignup}
					disabled={retrying}
				>
					{m.signup_enabled_on_switch_button()}
				</button>
			</footer>
		{:else if reason === 'friend-limit'}
			<header class="flex flex-col gap-2 px-5 pt-5">
				<div class="flex items-center gap-3">
					<div
						class="grid size-11 shrink-0 place-items-center rounded-full bg-warning/15 text-warning"
					>
						<CircleAlert class="size-6" aria-hidden="true" />
					</div>
					<div>
						<h2 id="friend-limit-title" class="text-lg font-bold">
							{m.signup_friend_limit_title()}
						</h2>
						<p class="text-xs opacity-65">{m.signup_enrolment_heading()}</p>
					</div>
				</div>

				<p class="text-sm opacity-80">
					{m.signup_friend_limit_body()}
				</p>
			</header>

			<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-5">
				{#if loading}
					<div class="grid place-items-center py-10">
						<span class="loading loading-lg loading-spinner text-primary" aria-hidden="true"></span>
					</div>
				{:else if loadError}
					<div class="alert rounded text-sm alert-error">
						<span>{loadError}</span>
						<button class="btn btn-sm" type="button" onclick={loadFriends}
							>{m.common_try_again()}</button
						>
					</div>
				{:else if friends}
					<p class="text-xs opacity-60">
						{m.signup_friend_count({ count: friends.length })}
					</p>

					{#each friends as friend (friend.nsaId)}
						<div class="flex items-center gap-3 rounded-xl border border-base-300 bg-base-200 p-3">
							<img
								src={friend.imageUri}
								alt=""
								class="size-11 shrink-0 rounded-full bg-base-300 object-cover"
							/>
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-semibold">{friend.name}</p>
								<p class="truncate text-xs opacity-60">{statusLine(friend)}</p>
							</div>

							{#if unfriending === friend.nsaId}
								<span class="loading loading-sm loading-spinner text-primary" aria-hidden="true"
								></span>
							{:else}
								<button
									class="btn shrink-0 btn-outline btn-error btn-sm"
									type="button"
									onclick={() => unfriend(friend)}
								>
									{m.signup_unfriend()}
								</button>
							{/if}
						</div>
					{/each}
				{/if}
			</div>

			<footer class="flex flex-col gap-2 border-t border-base-300 px-5 py-4">
				{#if actionError}
					<p class="text-sm text-error" aria-live="polite">{actionError}</p>
				{/if}

				<button
					class="btn w-full btn-primary"
					type="button"
					onclick={continueSignup}
					disabled={retrying}
				>
					{retrying ? m.signup_adding_system_user() : m.signup_made_room_button()}
				</button>
			</footer>
		{:else}
			<header class="flex flex-col gap-2 px-5 pt-5">
				<div class="flex items-center gap-3">
					<div
						class="grid size-11 shrink-0 place-items-center rounded-full bg-warning/15 text-warning"
					>
						<CircleAlert class="size-6" aria-hidden="true" />
					</div>
					<div>
						<h2 id="enrolment-failed-title" class="text-lg font-bold">
							{reason === 'no-capacity' ? m.signup_no_capacity_title() : m.signup_failed_title()}
						</h2>
						<p class="text-xs opacity-65">{m.signup_enrolment_heading()}</p>
					</div>
				</div>

				<p class="text-sm opacity-80">
					{reason === 'no-capacity' ? m.signup_no_capacity_body() : m.signup_failed_body()}
				</p>
			</header>

			<footer class="flex flex-col gap-2 border-t border-base-300 px-5 py-4">
				{#if actionError}
					<p class="text-sm text-error" aria-live="polite">{actionError}</p>
				{/if}

				<button
					class="btn w-full btn-primary"
					type="button"
					onclick={continueSignup}
					disabled={retrying}
				>
					{retrying ? m.signup_adding_system_user() : m.signup_try_again()}
				</button>
			</footer>
		{/if}
	</div>
</div>
