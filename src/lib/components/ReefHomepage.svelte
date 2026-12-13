<script lang="ts">
	import { resolve } from '$app/paths';
	import ReefIcon from '$lib/assets/ReefIcon.svg';
	import ReefDevicesLight from '$lib/assets/ReefDevicesLight.avif';
	import ReefDevicesDark from '$lib/assets/ReefDevicesDark.avif';
	import SplatRPC from '$lib/assets/SplatRpc.avif';
	import MkwRPC from '$lib/assets/MkwRpc.avif';
	import { m } from '$lib/paraglide/messages';
</script>

<div class="mx-auto max-w-4xl py-6 text-center sm:py-8">
	<header class="flex flex-col items-center">
		<div
			data-nosnippet
			class="flex items-center gap-2 rounded-full bg-nintendo-home-light p-2 pr-3 font-semibold text-white shadow-md ring-1 ring-base-300"
		>
			<img src={ReefIcon} alt="" class="size-6" />
			Reef
		</div>

		<h1 class="mt-5 text-2xl font-bold text-balance sm:text-3xl">
			<span data-nosnippet>{m.homepage_heading()}</span>
		</h1>
		<p class="mt-2 max-w-lg text-pretty opacity-85">{m.homepage_intro()}</p>
		<a href={resolve('/signin')} class="btn mt-5 rounded-full px-8 btn-primary">
			<span data-nosnippet>{m.homepage_signin()}</span>
		</a>
	</header>

	<div class="mx-auto mt-6 grid max-w-md gap-3 sm:mt-8 sm:max-w-none sm:grid-cols-2 sm:gap-5">
		<img src={MkwRPC} alt={m.homepage_mkw_rpc_alt()} width="864" height="320" class="w-full" />
		<img src={SplatRPC} alt={m.homepage_splat_rpc_alt()} width="864" height="320" class="w-full" />
	</div>

	<picture>
	    <source srcset={ReefDevicesDark} media="(prefers-color-scheme: dark)" />

    	<img
    		src={ReefDevicesLight}
    		alt={m.homepage_preview()}
    		width="2354"
    		height="1430"
    		class="my-6 w-full transition duration-700 ease-out starting:translate-y-4 starting:opacity-0"
    	/>
	</picture>

	<footer>
		<div data-nosnippet class="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
			<a class="link" href={resolve('/privacy')}>{m.common_privacy_policy()}</a>
			<a class="link" href="https://github.com/Bentheminernz/reef">GitHub</a>
			<a class="link" href="https://discord.gg/bmCyVeF6Vw">Discord</a>
		</div>
	</footer>
</div>
