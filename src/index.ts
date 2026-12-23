import type { Context } from "@deepseek-ai/cordis";
import z from "@deepseek-ai/schemastery";

declare module "@deepseek-ai/cordis" {
	interface Context {
		settings: {
			configure(policy: { auto: boolean }, fiber: unknown): () => void;
		};
	}
}

/**
 * プラグイン名
 */
export const name = "workspace-folders";

/**
 * ホストの設定の形
 */
export const Config = z.object({
	state: z.string().volatile(),
});

/**
 * 設定画面へ自動で項目を出さないよう DSH の設定サービスへ伝える
 *
 * @param ctx - ホスト側 cordis コンテキスト
 */
export function apply(ctx: Context): void {
	ctx.inject(["settings"], (child) => {
		child.effect(() => child.settings.configure({ auto: false }, ctx.fiber));
	});
}
