import { expect, test } from "bun:test";
import { folderMenuPosition } from "../src/sidebar/folder-menu-position";

test("下端近くのメニューはボタンの右で画面内に収まる位置までだけ上げる", () => {
	expect(
		folderMenuPosition(
			{ left: 298, right: 314, top: 739 },
			{ width: 201, height: 300 },
			1400,
			938,
		),
	).toEqual({ left: 318, top: 626 });
});

test("右に収まらないメニューはボタンの左に開く", () => {
	expect(
		folderMenuPosition(
			{ left: 298, right: 314, top: 100 },
			{ width: 201, height: 300 },
			450,
			938,
		),
	).toEqual({ left: 93, top: 100 });
});
