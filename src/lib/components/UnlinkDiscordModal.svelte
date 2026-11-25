<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { m } from '$lib/paraglide/messages';
	import { errorMessage, ReefError } from '$lib/types/errors';

	let {
		open = $bindable(false),
		discordUsername = ''
	}: {
		open?: boolean;
		discordUsername?: string;
	} = $props();

	let dialog = $state<HTMLDialogElement>();
	let unlinking = $state(false);
	let message = $state('');

	$effect(() => {
		if (open && !dialog?.open) {
			dialog?.showModal();
		} else if (!open && dialog?.open) {
			dialog.close();
		}
	});

	$effect(() => {
		if (!open) return;

		unlinking = false;
		message = '';
	});

	async function unlink() {
		message = '';
		unlinking = true;

		try {
			const response = await fetch('/api/discord/revoke', { method: 'DELETE' });

			if (!response.ok) {
				throw await ReefError.fromResponse(response);
			}

			open = false;
			await invalidateAll();
		} catch (error) {
			message = errorMessage(error);
		} finally {
			unlinking = false;
		}
	}
</script>

<dialog bind:this={dialog} class="modal" onclose={() => (open = false)}>
	<div class="modal-box">
		<h2 class="text-xl font-bold text-error">{m.unlink_discord_title()}</h2>
		<p class="mt-2 text-sm opacity-70">
			{discordUsername
				? m.unlink_discord_description({ username: discordUsername })
				: m.unlink_discord_description_no_username()}
			{m.unlink_discord_relink()}
		</p>

		{#if message}
			<p class="mt-4 text-sm text-error" aria-live="polite">{message}</p>
		{/if}

		<div class="modal-action">
			<form method="dialog">
				<button class="btn">{m.common_cancel()}</button>
			</form>

			<button type="button" class="btn btn-error" onclick={unlink} disabled={unlinking}>
				{unlinking ? m.unlink_discord_unlinking() : m.unlink_discord_button()}
			</button>
		</div>
	</div>

	<form method="dialog" class="modal-backdrop">
		<button>{m.common_close()}</button>
	</form>
</dialog>
