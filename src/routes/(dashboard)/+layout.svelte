<script lang="ts">
	import type { LayoutProps } from './$types';
	import ReefHomepage from '$lib/components/ReefHomepage.svelte';
	import DashboardPage from './DashboardPage.svelte';

	let { data, children }: LayoutProps = $props();
</script>

{#if data.signedIn}
	<DashboardPage {data} {children} />
{:else}
	<ReefHomepage />
{/if}
