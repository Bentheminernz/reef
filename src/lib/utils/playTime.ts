import { m } from '$lib/paraglide/messages';
import { getLocale } from '$lib/paraglide/runtime';

export function formatPlayTime(totalMinutes: number, firstPlay?: number): string {
	const locale = getLocale();
	const hours = Math.floor(totalMinutes / 60);
	const minutes = totalMinutes % 60;
	const parts: string[] = [];

	if (hours > 0) {
		parts.push(
			new Intl.NumberFormat(locale, {
				style: 'unit',
				unit: 'hour',
				unitDisplay: 'short'
			}).format(hours)
		);
	}

	if (minutes > 0) {
		parts.push(
			new Intl.NumberFormat(locale, {
				style: 'unit',
				unit: 'minute',
				unitDisplay: 'short'
			}).format(minutes)
		);
	}

	const duration =
		parts.length > 0
			? parts.join(' ')
			: new Intl.NumberFormat(locale, {
					style: 'unit',
					unit: 'minute',
					unitDisplay: 'short'
				}).format(0);

	if (!firstPlay) return m.time_played_for({ duration });

	const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
		new Date(firstPlay * 1000)
	);

	return m.time_played_for_since({ duration, date });
}

export { timeAgo } from './timeAgo';
