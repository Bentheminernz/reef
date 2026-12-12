<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import { errorMessage, ReefError } from '$lib/types/errors';

	let {
		open = $bindable(false)
	}: {
		open?: boolean;
	} = $props();

	let dialog = $state<HTMLDialogElement>();
	let confirmed = $state(false);
	let started = $state(false);
	let busy = $state(false);
	let deleting = $state(false);
	let authoriseUrl = $state('');
	let challengeState = $state('');
	let verifier = $state('');
	let redirectUri = $state('');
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

		confirmed = false;
		started = false;
		busy = false;
		deleting = false;
		authoriseUrl = '';
		challengeState = '';
		verifier = '';
		redirectUri = '';
		message = '';
	});

	const deletionSteps = $derived([
		m.delete_account_step_1(),
		m.delete_account_step_2(),
		m.delete_account_step_3(),
		m.delete_account_step_4()
	]);

	async function startDeletion() {
		message = '';
		busy = true;

		try {
			const response = await fetch('/api/auth/deleteAccount');

			if (!response.ok) throw await ReefError.fromResponse(response);

			const challenge = (await response.json()) as {
				authoriseUrl: string;
				state: string;
				verifier: string;
			};

			authoriseUrl = challenge.authoriseUrl;
			challengeState = challenge.state;
			verifier = challenge.verifier;
			started = true;
		} catch (error) {
			message = errorMessage(error);
		} finally {
			busy = false;
		}
	}

	async function deleteAccount() {
		message = '';

		if (!redirectUri.trim() || !authoriseUrl || !challengeState || !verifier) return;

		deleting = true;

		try {
			const response = await fetch('/api/auth/deleteAccount', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					redirectURI: redirectUri,
					authoriseUrl,
					state: challengeState,
					verifier
				})
			});

			if (!response.ok) {
				throw await ReefError.fromResponse(response);
			}

			await goto(resolve('/signin'), { invalidateAll: true });
		} catch (error) {
			message = errorMessage(error);
		} finally {
			deleting = false;
		}
	}
</script>

<dialog bind:this={dialog} class="modal" onclose={() => (open = false)}>
	<div class="modal-box">
		<h2 class="text-xl font-bold text-error">{m.delete_account_title()}</h2>
		<p class="mt-2 text-sm whitespace-pre-line opacity-70">
			{m.delete_account_warning()}
		</p>

		<div class="mt-5">
			{#if !started}
				<label class="flex items-start gap-3">
					<input
						type="checkbox"
						class="checkbox mt-0.5 checkbox-sm checkbox-error"
						bind:checked={confirmed}
					/>
					<span class="text-sm opacity-80">
						{m.delete_account_confirm()}
					</span>
				</label>
			{:else}
				<p class="mb-1 text-sm font-semibold opacity-70">{m.delete_account_process_explainer()}</p>
				<ol class="flex flex-col gap-3">
					{#each deletionSteps as step, index (step)}
						<li class="flex items-start gap-3">
							<span
								class="grid size-6 shrink-0 place-items-center rounded-full bg-error/15 text-xs font-semibold text-error"
							>
								{index + 1}
							</span>
							<span class="text-sm opacity-80">{step}</span>
						</li>
					{/each}
				</ol>

				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					href={authoriseUrl}
					target="_blank"
					rel="noopener"
					class="btn mt-4 w-full btn-outline btn-error"
				>
					{m.delete_account_open_signin()}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->

				<label class="mt-4 block text-sm font-medium" for="delete-redirect-uri"
					>{m.delete_account_authorisation_link()}</label
				>
				<input
					id="delete-redirect-uri"
					class="input w-full"
					bind:value={redirectUri}
					placeholder={m.delete_account_placeholder()}
					autocomplete="off"
					autocapitalize="off"
					autocorrect="off"
					spellcheck="false"
				/>

				<button
					type="button"
					class="btn mt-4 w-full btn-error"
					onclick={deleteAccount}
					disabled={deleting || !redirectUri.trim()}
				>
					{deleting ? m.delete_account_deleting() : m.delete_account_submit()}
				</button>
			{/if}

			{#if message}
				<p class="mt-4 text-sm text-error" aria-live="polite">{message}</p>
			{/if}
		</div>

		<div class="modal-action">
			{#if !started}
				<button
					type="button"
					class="btn btn-error"
					onclick={startDeletion}
					disabled={!confirmed || busy}
				>
					{busy ? m.delete_account_starting() : m.common_continue()}
				</button>
			{/if}

			<form method="dialog">
				<button class="btn">{m.common_close()}</button>
			</form>
		</div>
	</div>

	<form method="dialog" class="modal-backdrop">
		<button>{m.common_close()}</button>
	</form>
</dialog>
