<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { Media } from '@benlawrencenz/nxapi/coral';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { errorMessage, ReefError } from '$lib/types/errors';

	let {
		item,
		open = $bindable(false)
	}: {
		item: Media | undefined;
		open?: boolean;
	} = $props();

	let dialog = $state<HTMLDialogElement>();
	let confirmDelete = $state(false);
	let deletePending = $state(false);
	let deleteError = $state('');

	$effect(() => {
		if (open && !dialog?.open) {
			dialog?.showModal();
		} else if (!open && dialog?.open) {
			dialog.close();
		}
	});

	$effect(() => {
		if (open) {
			confirmDelete = false;
			deleteError = '';
		}
	});

	async function deleteItem() {
		if (!item || deletePending) return;

		deletePending = true;
		deleteError = '';

		try {
			const response = await fetch(resolve(`/api/media/${encodeURIComponent(item.id)}/delete`), {
				method: 'DELETE'
			});

			if (!response.ok) {
				throw await ReefError.fromResponse(response);
			}

			open = false;
			await invalidate('app:media');
		} catch (error) {
			deleteError = errorMessage(error);
		} finally {
			deletePending = false;
		}
	}

	function formatDateTime(unixSeconds: number): string {
		return new Intl.DateTimeFormat(getLocale(), {
			dateStyle: 'short',
			timeStyle: 'short'
		}).format(new Date(unixSeconds * 1000));
	}
</script>

<dialog bind:this={dialog} class="modal" onclose={() => (open = false)}>
	<div class="modal-box max-w-5xl">
		{#if item}
			<h3 class="text-lg font-bold">{item.appName || m.media_modal_album_item()}</h3>
			{#key item.id}
				{#if item.type === 'image'}
					<img src={item.contentUri} class="w-full py-4" alt={item.appName} />
				{:else if item.type === 'video'}
					<!-- eslint-disable-next-line svelte/no-unused-svelte-ignore -->
					<!-- svelte-ignore a11y_media_has_caption Nintendo album clips do not provide caption tracks. -->
					<video
						src={item.contentUri}
						aria-label={item.appName || m.media_modal_album_video()}
						controls
					></video>
				{:else}
					<p>{m.media_modal_invalid_type()}</p>
				{/if}
			{/key}

			<div class="flex flex-row space-x-2">
				<div class="min-w-0 flex-1 rounded bg-base-200 p-4">
					<h2 class="font-semibold">{m.media_modal_hashtags()}</h2>
					<p class="truncate">{item.hashtags}</p>
				</div>

				<div class="w-fit rounded bg-base-200 p-4 whitespace-nowrap">
					<h2 class="font-semibold">{m.media_modal_captured_at()}</h2>
					<p>{formatDateTime(item.capturedAt)}</p>
				</div>

				<div class="w-fit rounded bg-base-200 p-4 whitespace-nowrap">
					<h2 class="font-semibold">{m.media_modal_uploaded_at()}</h2>
					<p>{formatDateTime(item.uploadedAt)}</p>
				</div>
			</div>
		{/if}
		{#if deleteError}
			<p class="mb-2 text-sm text-error" aria-live="polite">{deleteError}</p>
		{/if}
		<div class="modal-action">
			{#if item}
				{#if confirmDelete}
					<button type="button" class="btn btn-error" disabled={deletePending} onclick={deleteItem}>
						{deletePending ? m.media_modal_deleting() : m.media_modal_confirm_delete()}
					</button>
					<button
						type="button"
						class="btn"
						disabled={deletePending}
						onclick={() => (confirmDelete = false)}
					>
						{m.common_cancel()}
					</button>
				{:else}
					<button
						type="button"
						class="btn btn-outline btn-error"
						onclick={() => (confirmDelete = true)}
					>
						{m.common_delete()}
					</button>
				{/if}
			{/if}
			<form method="dialog">
				{#if item}
					<a class="btn" href={resolve(`/api/media/${encodeURIComponent(item.id)}`)}
						>{m.common_download()}</a
					>
				{/if}
				<button class="btn">{m.common_close()}</button>
			</form>
		</div>
	</div>
	<form method="dialog" class="modal-backdrop">
		<button>{m.common_close()}</button>
	</form>
</dialog>
