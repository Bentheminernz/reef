<script lang="ts">
	import MediaItem from '$lib/components/MediaItem.svelte';
	import MediaModal from '$lib/components/MediaModal.svelte';
	import MediaSkeleton from '$lib/components/Skeletons/MediaSkeleton.svelte';
	import { fade } from 'svelte/transition';
	import { m } from '$lib/paraglide/messages';
	import type { DashboardData } from '../dashboard-data';
	import { enhance } from '$app/forms';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';

	let { data }: { data: DashboardData } = $props();

	let selectedItem = $state<string>('');
	let modalOpen = $state(false);

	function selectItem(id: string) {
		selectedItem = id;
		modalOpen = true;
	}
</script>

<form method="POST" action="?/refresh" use:enhance>
    <button class="btn"><RotateCw /></button>
</form>

<div class="mt-4 grid">
	{#await data.media}
		<div
			class="col-start-1 row-start-1 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4"
			aria-hidden="true"
			out:fade={{ duration: 200 }}
		>
			{#each Array.from({ length: 8 }, (_, index) => index) as index (index)}
				<MediaSkeleton />
			{/each}
		</div>
	{:then media}
		{@const item = media.media.find((item) => item.id === selectedItem)}

		<MediaModal {item} bind:open={modalOpen} />

		<div
			class="col-start-1 row-start-1 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4"
			in:fade={{ duration: 200 }}
		>
			{#each media.media as item (item.id)}
				<MediaItem media={item} {selectItem} />
			{/each}
		</div>
	{:catch}
		<p class="col-start-1 row-start-1">{m.media_load_failed()}</p>
	{/await}
</div>
