/**
 * ビルド時に emojibase-data から作る絵文字の表
 */
declare module "virtual:emoji-catalog" {
	export const emojiCatalog: readonly (readonly [
		emoji: string,
		group: number,
		ja: string,
		en: string,
		keywords: string,
	])[];
}
