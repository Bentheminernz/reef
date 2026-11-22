<script lang="ts">
	import { invalidateAll } from '$app/navigation';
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
		<h2 class="text-xl font-bold text-error">Unlink Discord account</h2>
		<p class="mt-2 text-sm opacity-70">
			{discordUsername
				? `This unlinks ${discordUsername}. Discord Rich Presence will stop and Reef's access to your Discord account will be revoked.`
				: `Discord Rich Presence will stop and Reef's access to your Discord account will be revoked.`}
			You can link an account again at any time.
		</p>

		{#if message}
			<p class="mt-4 text-sm text-error" aria-live="polite">{message}</p>
		{/if}

		<div class="modal-action">
			<form method="dialog">
				<button class="btn">Cancel</button>
			</form>

			<button type="button" class="btn btn-error" onclick={unlink} disabled={unlinking}>
				{unlinking ? 'Unlinking…' : 'Unlink Discord account'}
			</button>
		</div>
	</div>

	<form method="dialog" class="modal-backdrop">
		<button>close</button>
	</form>
</dialog>
