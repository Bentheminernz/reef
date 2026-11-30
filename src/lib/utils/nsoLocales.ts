export const NSO_LANGUAGES = [
	'de-DE',
	'en-GB',
	'en-US',
	'es-ES',
	'es-MX',
	'fr-CA',
	'fr-FR',
	'it-IT',
	'ja-JP',
	'ko-KR',
	'nl-NL',
	'ru-RU',
	'zh-CN',
	'zh-TW'
] as const;

export type NsoLanguage = (typeof NSO_LANGUAGES)[number];

export const NSO_COUNTRY_GROUPS = [
	{
		id: 'americas',
		countries: [
			'US',
			'CA',
			'MX',
			'AR',
			'BR',
			'CL',
			'CO',
			'PE',
			'CR',
			'SV',
			'GT',
			'PA',
			'EC',
			'DO',
			'UY'
		]
	},
	{
		id: 'europe',
		countries: [
			'AT',
			'BE',
			'BG',
			'HR',
			'CY',
			'CZ',
			'DK',
			'EE',
			'FI',
			'FR',
			'DE',
			'GR',
			'HU',
			'IE',
			'IT',
			'LV',
			'LT',
			'LU',
			'MT',
			'NL',
			'NO',
			'PL',
			'PT',
			'RO',
			'SK',
			'SI',
			'ZA',
			'ES',
			'SE',
			'CH',
			'GB'
		]
	},
	{ id: 'oceania', countries: ['AU', 'NZ'] },
	{ id: 'asia', countries: ['JP', 'KR', 'TW', 'HK', 'SG'] }
] as const;

export type NsoCountryGroupId = (typeof NSO_COUNTRY_GROUPS)[number]['id'];

const NSO_LANGUAGE_CODES = new Set<string>(NSO_LANGUAGES);
const NSO_COUNTRY_CODES = new Set<string>(
	NSO_COUNTRY_GROUPS.flatMap((group) => [...group.countries])
);

export function isNsoLanguage(value: unknown): value is NsoLanguage {
	return typeof value === 'string' && NSO_LANGUAGE_CODES.has(value);
}

export function isNsoCountry(value: unknown): value is string {
	return typeof value === 'string' && NSO_COUNTRY_CODES.has(value);
}
