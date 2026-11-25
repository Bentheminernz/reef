import { getCurrentPrivacyPolicy, renderPolicyMarkdown } from '$lib/server/policy';
import { httpError } from '$lib/types/errors';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const policy = await getCurrentPrivacyPolicy();

	if (policy == null) throw httpError('privacy_policy_not_found');

	return {
		version: policy.version,
		enforcementDate: policy.enforcementDate,
		content: await renderPolicyMarkdown(policy.content)
	};
};
