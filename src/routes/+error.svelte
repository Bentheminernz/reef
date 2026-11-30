<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import { errorMessage } from '$lib/types/errors';
</script>

<h1 class="text-2xl font-bold">{page.status}</h1>
{#if page.error}
	<p>{errorMessage(page.error.message)}</p>
{/if}

<button onclick={() => history.back()} class="btn btn-warning">{m.error_go_back()}</button>

<button onclick={() => goto(resolve('/'))} class="btn btn-success">{m.error_go_home()}</button>
