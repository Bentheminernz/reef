import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { env } from '$env/dynamic/private';
import { httpError } from '$lib/types/errors.js';

export async function GET({ params }) {
    if (!/^[0-9a-f-]{36}\.webp$/.test(params.file)) {
        throw httpError('invalid_request')
    };

    if (!env.UPLOAD_PATH) {
        throw httpError('invalid_request')
	};

	try {
		const data = await readFile(join(env.UPLOAD_PATH, params.file));
		return new Response(new Uint8Array(data), {
			headers: {
				'Content-Type': 'image/webp',
				'Cache-Control': 'public, max-age=31536000, immutable'
			}
		});
	} catch {
		throw httpError('unknown')
	}
}
