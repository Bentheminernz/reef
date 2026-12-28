<script lang="ts">
	import type { Game } from '@benlawrencenz/nxapi/coral';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import getTitleIdFromEcUrl from '$lib/utils/getTitleIdFromEcUrl';
	import { formatPlayTime } from '$lib/utils/playTime';

	let {
		game
	}: {
		game: Game;
	} = $props();

	let gameUri = $derived(
		`https://fancy.org.uk/api/nxapi/title/${getTitleIdFromEcUrl(game.shopUri)}/redirect?source=Reef`
	);
</script>

<a rel="external" target="_blank" href={gameUri}>
	<div class="flex gap-3 rounded-xl bg-base-200 p-3">
		<img src={game.imageUri} alt={game.name} class="size-16 rounded-xl object-cover" />
		<div class="min-w-0">
			<p class="truncate font-medium">{game.name}</p>
			<p class="text-sm opacity-70">{formatPlayTime(game.totalPlayTime)}</p>
			{#if game.firstPlayedAt}
				<p class="text-xs opacity-60">
					{m.play_log_first_played({
						date: new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' }).format(
							new Date(game.firstPlayedAt * 1000)
						)
					})}
				</p>
			{/if}
		</div>
	</div>
</a>
