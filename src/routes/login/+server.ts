import { redirect, type RequestHandler } from '@sveltejs/kit';

export const fallback: RequestHandler = ({ url }) => {
	redirect(308, `/signin${url.search}`);
};
