<script lang="ts">
	import FriendItem from '$lib/components/FriendItem.svelte';
	import FriendModal from '$lib/components/FriendModal.svelte';
	import GameServices from '$lib/components/GameServices.svelte';
	import MediaItem from '$lib/components/MediaItem.svelte';
	import MediaModal from '$lib/components/MediaModal.svelte';
	import FriendItemSkeleton from '$lib/components/Skeletons/FriendItemSkeleton.svelte';
	import GWSSkeleton from '$lib/components/Skeletons/GWSSkeleton.svelte';
	import MediaSkeleton from '$lib/components/Skeletons/MediaSkeleton.svelte';
	import { fade } from 'svelte/transition';
	import type { NotificationOperation } from '$lib/types/notifications';
	import type { DashboardData } from './dashboard-data';
	import { resolve } from '$app/paths';
	import { ParaglideMessage } from '@inlang/paraglide-js-svelte';
	import { m } from '$lib/paraglide/messages';
	import { baseLocale, getLocale } from '$lib/paraglide/runtime.js';
	import { enhance } from '$app/forms';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';

	let { data }: { data: DashboardData } = $props();

	let selectedFriendId = $state('');
	let friendModalOpen = $state(false);
	let selectedMediaId = $state('');
	let mediaModalOpen = $state(false);

	function selectFriend(nsaId: string) {
		selectedFriendId = nsaId;
		friendModalOpen = true;
	}

	function selectMedia(id: string) {
		selectedMediaId = id;
		mediaModalOpen = true;
	}
</script>

{#await data.notifications then notifications}
	{@const featured = notifications.find(
		(n): n is NotificationOperation => n.type === 'OPERATION' && n.operation.isFeatured === true
	)}

	{#if featured}
		{#if featured.operation.featuredImageUri?.medium}
			<a href={resolve(`/notifications?pop=${featured.id}`)}>
				<picture>
					<source media="(min-width: 1024px)" srcset={featured.operation.featuredImageUri.xlarge} />
					<source media="(min-width: 768px)" srcset={featured.operation.featuredImageUri.large} />
					<img
						src={featured.operation.featuredImageUri.medium}
						class="mb-4 rounded-xl"
						alt={featured.title}
					/>
				</picture>
			</a>
		{/if}
	{/if}
{:catch}
	<p>{m.home_load_notifications_failed()}</p>
{/await}

<div class="flex items-center justify-between gap-2">
    <h1 class="text-xl font-bold">{m.home_header_friends()}</h1>

    <form method="POST" action="?/refresh" use:enhance>
        <input value="friends" name="refreshType" hidden />
        <button type="submit" class="btn btn-sm btn-circle"><RefreshCw size=16 /></button>
    </form>
</div>

<div class="grid">
	{#await data.friends}
		<div
			class="col-start-1 row-start-1 flex snap-x snap-mandatory flex-row overflow-x-scroll"
			aria-hidden="true"
			out:fade={{ duration: 200 }}
		>
			{#each Array.from({ length: 8 }, (_, index) => index) as index (index)}
				<FriendItemSkeleton />
			{/each}
		</div>
	{:then friends}
		{@const selectedFriend = friends.friends.find((friend) => friend.nsaId === selectedFriendId)}
		<div
			class="col-start-1 row-start-1 flex snap-x snap-mandatory flex-row overflow-x-scroll"
			in:fade={{ duration: 200 }}
		>
			<FriendModal friend={selectedFriend} bind:open={friendModalOpen} />
			{#each friends.friends as friend (friend.nsaId)}
				<FriendItem {friend} {selectFriend} />
			{/each}
		</div>
	{:catch}
		<p class="col-start-1 row-start-1">{m.home_load_friends_failed()}</p>
	{/await}
</div>

<hr class="border-0.5 my-4 border-gray-400/40" />

<h1 class="mb-2 text-xl font-bold">{m.home_header_gws()}</h1>
<div class="grid grid-cols-[minmax(0,1fr)]">
	{#await data.webServices}
		<div
			class="col-start-1 row-start-1 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2"
			aria-hidden="true"
			out:fade={{ duration: 200 }}
		>
			{#each Array.from({ length: 5 }, (_, index) => index) as index (index)}
				<GWSSkeleton />
			{/each}
		</div>
	{:then webServices}
		<div class="col-start-1 row-start-1" in:fade={{ duration: 200 }}>
			<GameServices services={webServices} />
		</div>
	{:catch}
		<p class="col-start-1 row-start-1">{m.home_load_game_services_failed()}</p>
	{/await}
</div>

<hr class="border-0.5 my-4 border-gray-400/40" />

<div class="flex items-center justify-between gap-2 mb-2">
    <h1 class="text-xl font-bold">{m.home_header_media()}</h1>

    <form method="POST" action="?/refresh" use:enhance>
        <input value="media" name="refreshType" hidden />
        <button type="submit" class="btn btn-sm btn-circle"><RefreshCw size=16 /></button>
    </form>
</div>

<div class="grid">
	{#await data.media}
		<div
			class="col-start-1 row-start-1 flex snap-x snap-mandatory scrollbar-none flex-row space-x-4 overflow-x-scroll"
			aria-hidden="true"
			out:fade={{ duration: 200 }}
		>
			{#each Array.from({ length: 8 }, (_, index) => index) as index (index)}
				<div class="w-80 shrink-0 snap-start">
					<MediaSkeleton />
				</div>
			{/each}
		</div>
	{:then media}
		{@const selectedMedia = media.media.find((item) => item.id === selectedMediaId)}
		<div
			class="col-start-1 row-start-1 flex snap-x snap-mandatory scrollbar-none flex-row space-x-4 overflow-x-scroll"
			in:fade={{ duration: 200 }}
		>
			<MediaModal item={selectedMedia} bind:open={mediaModalOpen} />
			{#each media.media.slice(0, 10) as item (item.id)}
				<div class="w-80 shrink-0 snap-start">
					<MediaItem media={item} selectItem={selectMedia} />
				</div>
			{/each}
		</div>
	{:catch}
		<p class="col-start-1 row-start-1">{m.home_load_media_failed()}</p>
	{/await}
</div>

{#if getLocale() !== baseLocale}
<p class="text-xs text-base-content/40 mt-4">
	<ParaglideMessage message={m.home_translation_notice} inputs={{}}>
		{#snippet report({ children })}
			<a class="link" href="https://github.com/Bentheminernz/reef-translations/issues/new">
				{@render children?.()}
			</a>
		{/snippet}
		{#snippet discord({ children })}
			<a class="link" href={data.discordInviteLink}>{@render children?.()}</a>
		{/snippet}
	</ParaglideMessage>
</p>
{/if}
