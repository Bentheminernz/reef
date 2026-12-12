import { m } from '$lib/paraglide/messages';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ data }) => ({
	meta: {
		title: m.meta_login_title(),
		description: m.meta_login_description()
	},
	...data
});
