<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { SiteSettingsSummary } from '$lib/types/settings';
	import { m } from '$lib/paraglide/messages';

	let { adminSettings }: { adminSettings: SiteSettingsSummary | null } = $props();

	let message = $state('');
	let saved = $state(false);
	let signUpEnabledHidden = $state<HTMLInputElement>();
	let discordEnrolmentEnabledHidden = $state<HTMLInputElement>();

	const submit: SubmitFunction =
		() =>
		async ({ result, update }) => {
			message = '';
			saved = false;

			if (result.type === 'error') {
				message = String(result.error?.message ?? m.common_error_generic());
				return;
			}

			if (result.type === 'failure') {
				message = String(result.data?.message ?? m.common_error_generic());
				return;
			}

			saved = true;
			await update({ invalidateAll: true });
		};

	function setHiddenFlag(input: HTMLInputElement | undefined, checked: boolean) {
		if (input) input.value = checked ? 'true' : 'false';
	}
</script>

<section aria-labelledby="admin-heading">
	<header class="mb-3">
		<h2 id="admin-heading" class="text-lg font-semibold">{m.settings_admin_title()}</h2>
	</header>

	<form method="POST" action="?/updateAdminSettings" use:enhance={submit}>
		<div class="overflow-hidden rounded-2xl border border-base-300 bg-base-200">
			<input
				type="hidden"
				name="signUpEnabled"
				value={adminSettings?.signUpEnabled ? 'true' : 'false'}
				bind:this={signUpEnabledHidden}
			/>

			<label class="flex items-center gap-4 p-5">
				<span class="min-w-0 flex-1">
					<span class="block font-semibold">{m.settings_admin_signup_label()}</span>
					<span class="mt-0.5 block text-sm opacity-65">
						{m.settings_admin_signup_description()}
					</span>
				</span>

				<input
					type="checkbox"
					class="toggle toggle-primary"
					checked={adminSettings?.signUpEnabled ?? false}
					onchange={(event) => setHiddenFlag(signUpEnabledHidden, event.currentTarget.checked)}
				/>
			</label>

			<div class="border-t border-base-300"></div>

			<input
				type="hidden"
				name="discordEnrolmentEnabled"
				value={adminSettings?.discordEnrolmentEnabled ? 'true' : 'false'}
				bind:this={discordEnrolmentEnabledHidden}
			/>

			<label class="flex items-center gap-4 p-5">
				<span class="min-w-0 flex-1">
					<span class="block font-semibold">{m.settings_admin_discord_label()}</span>
					<span class="mt-0.5 block text-sm opacity-65">
						{m.settings_admin_discord_description()}
					</span>
				</span>

				<input
					type="checkbox"
					class="toggle toggle-primary"
					checked={adminSettings?.discordEnrolmentEnabled ?? false}
					onchange={(event) =>
						setHiddenFlag(discordEnrolmentEnabledHidden, event.currentTarget.checked)}
				/>
			</label>

			<div class="border-t border-base-300"></div>

			<label class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
				<span class="min-w-0 flex-1">
					<span class="block font-semibold">{m.settings_admin_limit_label()}</span>
					<span class="mt-0.5 block text-sm opacity-65">
						{m.settings_admin_limit_description()}
					</span>
				</span>

				<input
					type="number"
					min="0"
					step="1"
					name="discordEnrolmentLimit"
					class="input w-full sm:w-40"
					value={adminSettings?.discordEnrolmentLimit ?? 100}
				/>
			</label>

			<div class="border-t border-base-300"></div>

			<label class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
				<span class="min-w-0 flex-1">
					<span class="block font-semibold">{m.settings_admin_invite_label()}</span>
					<span class="mt-0.5 block text-sm opacity-65">
						{m.settings_admin_invite_description()}
					</span>
				</span>

				<input
					type="url"
					name="discordInviteLink"
					class="input w-full sm:w-64"
					value={adminSettings?.discordInviteLink ?? 'https://discord.gg/bmCyVeF6Vw'}
				/>
			</label>
		</div>

		<div class="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
			<button class="btn w-full btn-primary sm:w-auto" type="submit"
				>{m.settings_admin_save()}</button
			>

			{#if message}
				<p aria-live="polite" class="text-sm text-error">{message}</p>
			{:else if saved}
				<p aria-live="polite" class="text-sm text-success">{m.settings_admin_saved()}</p>
			{/if}
		</div>
	</form>
</section>
