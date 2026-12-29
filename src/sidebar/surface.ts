import { useEffect, useState } from "react";
import { quote, ROW_KEY_PREFIX, SLOT_SELECTOR } from "./layout-css";

/**
 * 純正の一覧の今の姿
 */
interface Surface {
	tree: HTMLElement | null;
	header: HTMLElement | null;
	sectionIds: readonly string[];
}

/**
 * 何も無いときの姿
 */
const NO_SURFACE: Surface = { tree: null, header: null, sectionIds: [] };

/**
 * 木の直下に並ぶワークスペース群の id を読む
 *
 * @param tree - 純正の一覧の木
 * @returns 純正の並び順の id
 */
function readSectionIds(tree: HTMLElement): string[] {
	const ids: string[] = [];
	for (const child of Array.from(tree.children)) {
		if (child.classList.contains("dwf-row")) {
			continue;
		}
		const row = child.querySelector(`[data-row-key^=${quote(ROW_KEY_PREFIX)}]`);
		const key = row?.getAttribute("data-row-key");
		if (key?.startsWith(ROW_KEY_PREFIX) === true) {
			ids.push(key.slice(ROW_KEY_PREFIX.length));
		}
	}
	return ids;
}

function observeSurface(observer: MutationObserver): HTMLElement | null {
	observer.disconnect();
	const slot = document.querySelector<HTMLElement>(SLOT_SELECTOR);
	observer.observe(slot ?? document.body, { childList: true, subtree: true });
	for (
		let parent = slot?.parentElement;
		parent;
		parent = parent.parentElement
	) {
		observer.observe(parent, { childList: true });
	}
	return slot;
}

/**
 * 純正の一覧を探して追う
 *
 * 木だけの監視ではサイドバーごと差し替わったときに復帰できない
 *
 * @returns 今の姿
 */
export function useSurface(): Surface {
	const [surface, setSurface] = useState<Surface>(NO_SURFACE);
	useEffect(() => {
		let frame = 0;
		let slot: HTMLElement | null = null;
		const observer = new MutationObserver((records) => {
			if (frame !== 0) {
				return;
			}
			if (slot === null) {
				if (
					!records.some(({ addedNodes }) =>
						Array.from(addedNodes).some(
							(node) =>
								node instanceof Element &&
								(node.matches(SLOT_SELECTOR) ||
									node.querySelector(SLOT_SELECTOR) !== null),
						),
					)
				) {
					return;
				}
			} else if (
				slot.isConnected &&
				!records.some(({ target }) => slot?.contains(target))
			) {
				return;
			}
			frame = requestAnimationFrame(scan);
		});
		const scan = () => {
			frame = 0;
			if (!slot?.isConnected) {
				slot = observeSurface(observer);
			}
			let tree: HTMLElement | null = null;
			let sectionIds: string[] = [];
			for (const candidate of Array.from(
				slot?.querySelectorAll<HTMLElement>('[role="tree"]') ?? [],
			)) {
				sectionIds = readSectionIds(candidate);
				if (sectionIds.length > 0) {
					tree = candidate;
					break;
				}
			}
			const headerCandidate = slot?.firstElementChild?.firstElementChild;
			const header =
				headerCandidate instanceof HTMLElement &&
				headerCandidate.querySelector("input") !== null
					? headerCandidate
					: null;
			setSurface((current) =>
				current.tree === tree &&
				current.header === header &&
				current.sectionIds.length === sectionIds.length &&
				sectionIds.every((id, index) => current.sectionIds[index] === id)
					? current
					: { tree, header, sectionIds },
			);
		};
		scan();
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	}, []);
	return surface;
}

/**
 * イベントの起きた場所を含む 純正のワークスペース群の id
 *
 * @param tree - 純正の一覧の木
 * @param target - イベントの対象
 * @returns 群の id 見出し行や木の外なら undefined
 */
export function sectionAt(
	tree: HTMLElement,
	target: EventTarget | null,
): string | undefined {
	let node = target instanceof Element ? target : null;
	while (node !== null && node.parentElement !== tree) {
		node = node.parentElement;
	}
	if (node === null || node.classList.contains("dwf-row")) {
		return undefined;
	}
	const key = node
		.querySelector(`[data-row-key^=${quote(ROW_KEY_PREFIX)}]`)
		?.getAttribute("data-row-key");
	return key?.startsWith(ROW_KEY_PREFIX) === true
		? key.slice(ROW_KEY_PREFIX.length)
		: undefined;
}
