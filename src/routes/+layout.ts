import { m } from '$lib/paraglide/messages';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = () => ({
	meta: {
		title: 'Reef',
		description: m.meta_default_description()
	}
});
