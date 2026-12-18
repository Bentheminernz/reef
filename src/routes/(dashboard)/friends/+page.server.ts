import { redirect } from "@sveltejs/kit";
import type { Actions } from "./$types";
import { invalidateCoralFriends } from "$lib/server/coral";

export const actions: Actions = {
    refresh: async ({ locals }) => {
        if (!locals.nintendoAccount) {
            redirect(303, '/signin');
        }

        invalidateCoralFriends(locals.nintendoAccount.id);
    }
}
