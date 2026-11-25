import { m } from '$lib/paraglide/messages';
import { getLocale } from '$lib/paraglide/runtime';

export function timeAgo(unixSeconds: number): string {
	const seconds = Math.floor(Date.now() / 1000) - unixSeconds;

	if (seconds < 60) return m.time_just_now();

	const formatter = new Intl.RelativeTimeFormat(getLocale(), { numeric: 'auto' });
	const intervals: [Intl.RelativeTimeFormatUnit, number][] = [
		['year', 31536000],
		['month', 2592000],
		['week', 604800],
		['day', 86400],
		['hour', 3600],
		['minute', 60]
	];

	for (const [unit, interval] of intervals) {
		const count = Math.floor(seconds / interval);
		if (count >= 1) return formatter.format(-count, unit);
	}

	return m.time_just_now();
}
