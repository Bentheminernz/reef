import { m } from '$lib/paraglide/messages';
import type { PageLoad } from './$types';

export const load: PageLoad = () => ({
	meta: {
		title: m.meta_notifications_title(),
		description: m.meta_notifications_description()
	}
});
