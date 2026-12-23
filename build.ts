/**
 * lib/ をビルドする
 */

import { readFile, rm, writeFile } from "node:fs/promises";
import type { BunPlugin } from "bun";
import { buildEmojiCatalog, MAX_EMOJI_VERSION } from "./src/icons/icon-catalog";

/**
 * 配信側がモジュール名として使う値
 */
const MODULE_ID = "dsh-workspace-folders";

/**
 * 出力先 DSH のプラグイン慣例に合わせる
 */
const OUT_DIR = "lib";

/**
 */
const HOST_EXTERNALS = ["@deepseek-ai/schemastery"];

/**
 * ブラウザ側が実行時に要求してよい specifier
 */
const CLIENT_EXTERNALS = [
	"react",
	"react/jsx-runtime",
	"react-dom",
	"@deepseek-ai/dsh-client-ui-primitives",
];

/**
 * 配信されるバンドルは読み込み時に自分自身をローダーへ登録する
 */
const LOADER_HEAD = `window.__ModuleLoader__.load({
\tid: ${JSON.stringify(MODULE_ID)},
\tfactory: (require) => {
\t\tvar module = { exports: {} };
\t\tvar exports = module.exports;
`;

/**
 * ローダーの factory から プラグイン面を返して閉じる
 */
const LOADER_TAIL = `
\t\treturn module.exports;
\t}
});
`;

/**
 * プラグイン面として外へ出す名前
 */
const EXPORTS = ["apply", "inject"];

/**
 * 失敗したビルドのログを出して中断する
 *
 * @param label - どちらのビルドか
 * @param result - Bun.build の結果
 */
function assertBuilt(
	label: string,
	result: { success: boolean; logs: readonly unknown[] },
): void {
	if (result.success) {
		return;
	}
	for (const log of result.logs) {
		console.error(log);
	}
	throw new Error(`${label} のビルドに失敗した`);
}

/**
 * 束ねたバンドルが満たすべき条件を確かめる
 *
 * @param body - 包む前の CJS バンドル
 */
function assertClientBundle(body: string): void {
	const required = new Set(
		[...body.matchAll(/\brequire\(\s*["']([^"']+)["']\s*\)/g)].map(
			(match) => match[1] ?? "",
		),
	);
	for (const specifier of required) {
		if (!CLIENT_EXTERNALS.includes(specifier)) {
			throw new Error(
				`client バンドルが許可していないモジュールを要求している: ${specifier}`,
			);
		}
	}
	if (!/\bmodule\.exports\s*=/.test(body)) {
		throw new Error("client バンドルが読み出し面を公開していない");
	}
	for (const name of EXPORTS) {
		if (!new RegExp(`\\b${name}\\s*:`).test(body)) {
			throw new Error(`client バンドルが ${name} を公開していない`);
		}
	}
}

/**
 * `virtual:emoji-catalog` を emojibase-data から作った表へ解決する
 */
const emojiCatalogPlugin: BunPlugin = {
	name: "emoji-catalog",
	setup(build) {
		build.onResolve({ filter: /^virtual:emoji-catalog$/ }, (args) => ({
			path: args.path,
			namespace: "emoji-catalog",
		}));
		build.onLoad({ filter: /.*/, namespace: "emoji-catalog" }, async () => {
			const read = async (path: string) =>
				JSON.parse(
					await readFile(`node_modules/emojibase-data/${path}`, "utf8"),
				);
			const catalog = buildEmojiCatalog(
				await read("ja/compact.json"),
				await read("en/compact.json"),
				await read("en/data.json"),
				MAX_EMOJI_VERSION,
			);
			return {
				contents: `export const emojiCatalog = ${JSON.stringify(catalog)};`,
				loader: "js",
			};
		});
	},
};

await rm(OUT_DIR, { force: true, recursive: true });

assertBuilt(
	"host",
	await Bun.build({
		entrypoints: ["src/index.ts"],
		outdir: OUT_DIR,
		target: "node",
		format: "esm",
		external: HOST_EXTERNALS,
	}),
);

assertBuilt(
	"client",
	await Bun.build({
		entrypoints: ["src/client.tsx"],
		outdir: OUT_DIR,
		target: "browser",
		format: "cjs",
		external: CLIENT_EXTERNALS,
		jsx: { development: false },
		plugins: [emojiCatalogPlugin],
	}),
);

const clientPath = `${OUT_DIR}/client.js`;
const bundle = await readFile(clientPath, "utf8");
assertClientBundle(bundle);
await writeFile(clientPath, LOADER_HEAD + bundle + LOADER_TAIL);

console.log(`built ${OUT_DIR}/index.js and ${clientPath} for ${MODULE_ID}`);
