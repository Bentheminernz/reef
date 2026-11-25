import { m } from '$lib/paraglide/messages';
import type { PageLoad } from './$types';

export const load: PageLoad = () => ({
	meta: {
		title: m.meta_album_title(),
		description: m.meta_album_description()
	}
});
