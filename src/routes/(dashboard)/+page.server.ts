import { redirect } from "@sveltejs/kit";
import type { Actions } from "./$types";
import { httpError } from "$lib/types/errors";
import { invalidateCoralFriends, invalidateCoralMedia } from "$lib/server/coral";

export const actions: Actions = {
    refresh: async ({ locals, request }) => {
        if (!locals.nintendoAccount) {
            redirect(303, '/signin');
        }

        const formData = await request.formData();

        const refreshType = formData.get('refreshType') as string;

        if (!['friends', 'media'].includes(refreshType)) {
            throw httpError('invalid_request');
        }

        switch (refreshType) {
            case "friends":
                invalidateCoralFriends(locals.nintendoAccount.id);
                break;
            case "media":
                invalidateCoralMedia(locals.nintendoAccount.id);
                break;
            default:
                throw httpError('invalid_request');
                break;
        }
    }
}
