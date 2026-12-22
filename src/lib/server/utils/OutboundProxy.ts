import 'dotenv/config';
import { Agent, Dispatcher, ProxyAgent, fetch as undiciFetch, setGlobalDispatcher } from 'undici';
import { TRUSTED_NINTENDO_DOMAINS } from '$lib/server/webviewDomains';

const proxyUrl = process.env.NINTENDO_PROXY_URL;

function isNintendoHost(hostname: string): boolean {
	return TRUSTED_NINTENDO_DOMAINS.some(
		(domain) => hostname === domain || hostname.endsWith(`.${domain}`)
	);
}

class NintendoScopedDispatcher extends Dispatcher {
	readonly #proxy: ProxyAgent;
	readonly #direct: Agent;

	constructor(proxyUrl: string) {
		super();
		this.#proxy = new ProxyAgent(proxyUrl);
		this.#direct = new Agent();
	}

	dispatch(opts: Dispatcher.DispatchOptions, handler: Dispatcher.DispatchHandlers): boolean {
		const { hostname } = new URL(opts.origin as string | URL);
		return isNintendoHost(hostname)
			? this.#proxy.dispatch(opts, handler)
			: this.#direct.dispatch(opts, handler);
	}

	close(): Promise<void>;
	close(callback: () => void): void;
	close(callback?: () => void): Promise<void> | void {
		const closing = Promise.all([this.#proxy.close(), this.#direct.close()]).then(() => undefined);
		if (callback) {
			closing.then(callback, callback);
			return;
		}
		return closing;
	}

	destroy(): Promise<void>;
	destroy(error: Error | null): Promise<void>;
	destroy(callback: () => void): void;
	destroy(error: Error | null, callback: () => void): void;
	destroy(error?: Error | null | (() => void), callback?: () => void): Promise<void> | void {
		const err = typeof error === 'function' ? null : (error ?? null);
		const done = typeof error === 'function' ? error : callback;
		const destroying = Promise.all([this.#proxy.destroy(err), this.#direct.destroy(err)]).then(
			() => undefined
		);
		if (done) {
			destroying.then(done, done);
			return;
		}
		return destroying;
	}
}

if (proxyUrl) {
	setGlobalDispatcher(new NintendoScopedDispatcher(proxyUrl));

	let safeHost = '(invalid URL)';
	try {
		safeHost = new URL(proxyUrl).host;
	} catch {
		//
	}

	console.log(`[OutboundProxy] Routing Nintendo-bound requests through ${safeHost}`);
}

export const nintendoFetch: typeof undiciFetch = undiciFetch;

export function toResponseBody(
	upstream: Awaited<ReturnType<typeof nintendoFetch>>
): BodyInit | null {
	return upstream.body as unknown as BodyInit | null;
}

export function toResponseHeaders(upstream: Awaited<ReturnType<typeof nintendoFetch>>): Headers {
	return upstream.headers as unknown as Headers;
}
