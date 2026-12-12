import { m } from '$lib/paraglide/messages';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent }) => {
	const { signedIn } = await parent();
	return {
		meta: signedIn
			? { title: m.meta_home_title(), description: m.meta_home_description() }
			: { title: 'Reef', description: m.meta_default_description() }
	};
};
