import { m } from '$lib/paraglide/messages';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ data }) => ({
	meta: {
		title: m.meta_accept_privacy_title(),
		description: m.meta_accept_privacy_description()
	},
	...data
});
