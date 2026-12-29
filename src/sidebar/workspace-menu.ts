import { useEffect, useState } from "react";
import { quote, ROW_KEY_PREFIX } from "./layout-css";

/**
 * 純正のワークスペース行の「…」メニューの今の姿
 */
interface WorkspaceMenu {
	workspaceId: string;
	viewport: HTMLElement;
}

/**
 * 純正のワークスペース行の「…」メニューが開いているかを追う
 *
 * @param tree - 純正の一覧の木
 * @returns 開いているメニュー 無ければ null
 */
export function useWorkspaceMenu(
	tree: HTMLElement | null,
): WorkspaceMenu | null {
	const [menu, setMenu] = useState<WorkspaceMenu | null>(null);
	useEffect(() => {
		if (tree === null) {
			setMenu(null);
			return;
		}
		let frame = 0;
		const scan = () => {
			frame = 0;
			const row = tree.querySelector(
				`[data-row-key^=${quote(ROW_KEY_PREFIX)}][class*="_menuOpen"]`,
			);
			const key = row?.getAttribute("data-row-key") ?? "";
			if (key.length <= ROW_KEY_PREFIX.length) {
				setMenu(null);
				return;
			}
			const menus = document.body.querySelectorAll<HTMLElement>(
				':scope > [role="menu"][data-menu-material] > [role="presentation"]',
			);
			const viewport = menus[menus.length - 1];
			const next =
				viewport !== undefined
					? { workspaceId: key.slice(ROW_KEY_PREFIX.length), viewport }
					: null;
			setMenu((current) =>
				current?.workspaceId === next?.workspaceId &&
				current?.viewport === next?.viewport
					? current
					: next,
			);
		};
		const schedule = () => {
			if (frame === 0) {
				frame = requestAnimationFrame(scan);
			}
		};
		scan();
		const observer = new MutationObserver(schedule);
		observer.observe(document.body, { childList: true });
		observer.observe(tree, {
			subtree: true,
			attributes: true,
			attributeFilter: ["class"],
		});
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	}, [tree]);
	return menu;
}

/**
 * 純正の「…」メニューへ項目を1つ足す
 *
 * @param viewport - 純正のメニューの項目が並ぶ要素
 * @param label - 項目の文言
 * @param icon - 先頭に出すアイコンの見本 複製して使う
 * @param onSelect - 選ばれたときの処理
 * @returns 取り除く関数 足せなかったときは undefined
 */
export function insertShippedMenuItem(
	viewport: HTMLElement,
	label: string,
	icon: Element | null,
	onSelect: () => void,
): (() => void) | undefined {
	const items = Array.from(
		viewport.querySelectorAll<HTMLButtonElement>(
			':scope > * > button[role="menuitem"]',
		),
	);
	const sample = items.find((item) => !/_danger/.test(item.className));
	const sampleWrap = sample?.parentElement;
	if (sample === undefined || sampleWrap == null) {
		return undefined;
	}
	const wrap = document.createElement("div");
	wrap.className = sampleWrap.className;
	const button = sample.cloneNode(true) as HTMLButtonElement;
	button.disabled = false;
	button.removeAttribute("aria-keyshortcuts");
	button.removeAttribute("aria-current");
	for (const extra of Array.from(
		button.querySelectorAll('[class*="_shortcut"], [class*="_check"]'),
	)) {
		extra.remove();
	}
	const text = button.querySelector('[class*="_itemLabel"]');
	if (text === null) {
		return undefined;
	}
	text.textContent = label;
	const iconSlot = button.querySelector('[class*="_itemIcon"]');
	if (iconSlot !== null && icon !== null) {
		iconSlot.replaceChildren(icon.cloneNode(true));
	}
	button.addEventListener("click", onSelect);
	wrap.append(button);
	const danger = items.find((item) => /_danger/.test(item.className));
	const before = danger?.parentElement;
	if (before != null && before.parentElement === viewport) {
		viewport.insertBefore(wrap, before);
	} else {
		viewport.append(wrap);
	}
	return () => {
		button.removeEventListener("click", onSelect);
		wrap.remove();
	};
}

/**
 * 純正の「…」メニューを閉じる
 */
export function closeShippedMenu(): void {
	document.body.dispatchEvent(
		new PointerEvent("pointerdown", { bubbles: true }),
	);
}
