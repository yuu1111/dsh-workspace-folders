/**
 * ワークスペースの開閉は節の高さを動かして下の並びを押し フォルダの開閉は純正と同じ200msの移動でそろえる
 */
const ROW_FADE_MS = 100;
const ROW_GLIDE_MS = 200;

/**
 * 動きを減らす設定か
 *
 * @returns 減らす設定なら true
 */
function reducedMotion(): boolean {
	return (
		globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
	);
}

/**
 * 今かかっている変形の縦のずれ
 *
 * @param element - 調べる要素
 * @returns 縦のずれ
 */
function visualOffset(element: HTMLElement): number {
	const transform = getComputedStyle(element).transform;
	if (transform === "" || transform === "none") {
		return 0;
	}
	return new DOMMatrixReadOnly(transform).m42;
}

/**
 * 行の動きと 見出しの追従を管理する
 */
export function createRowMotion() {
	let armed = false;
	const arm = () => {
		armed = true;
	};
	let tree: HTMLElement | null = null;
	let observer: MutationObserver | undefined;
	let resize: ResizeObserver | undefined;
	let positions: Map<HTMLElement, number> | undefined;
	let heights = new WeakMap<Element, number>();
	const animations = new Map<HTMLElement, Animation>();
	const heightAnimations = new Map<HTMLElement, Animation>();
	const stopHeight = (element: HTMLElement) => {
		heightAnimations.get(element)?.cancel();
		heightAnimations.delete(element);
	};
	const stopAllHeights = (resume: boolean) => {
		for (const element of heightAnimations.keys()) {
			stopHeight(element);
			if (resume && element.parentElement === tree) {
				watch(element);
			}
		}
	};
	const animateEnter = (element: HTMLElement) => {
		if (typeof element.animate !== "function") {
			return;
		}
		animations.get(element)?.cancel();
		const animation = element.animate([{ opacity: 0 }, { opacity: 1 }], {
			duration: ROW_FADE_MS,
			easing: "ease-out",
		});
		animations.set(element, animation);
		animation.onfinish = () => {
			if (animations.get(element) === animation) {
				animations.delete(element);
			}
		};
	};
	const animateGlide = (element: HTMLElement, delta: number) => {
		if (typeof element.animate !== "function") {
			return;
		}
		const remaining = visualOffset(element);
		const opacity = Number.parseFloat(getComputedStyle(element).opacity);
		animations.get(element)?.cancel();
		const animation = element.animate(
			[
				{
					transform: `translate(0, ${delta + remaining}px)`,
					opacity: Number.isFinite(opacity) ? opacity : 1,
				},
				{ transform: "translate(0, 0)", opacity: 1 },
			],
			{ duration: ROW_GLIDE_MS, easing: "ease-out" },
		);
		animations.set(element, animation);
		animation.onfinish = () => {
			if (animations.get(element) === animation) {
				animations.delete(element);
			}
		};
	};
	const animateHeight = (element: HTMLElement, from: number, to: number) => {
		if (typeof element.animate !== "function") {
			return;
		}
		resize?.unobserve(element);
		const animation = element.animate(
			[
				{ height: `${from}px`, clipPath: "inset(0px)" },
				{ height: `${to}px`, clipPath: "inset(0px)" },
			],
			{ duration: ROW_GLIDE_MS, easing: "ease-out" },
		);
		heightAnimations.set(element, animation);
		animation.onfinish = () => {
			if (heightAnimations.get(element) === animation) {
				heightAnimations.delete(element);
				if (element.parentElement === tree) {
					watch(element);
				}
			}
		};
	};
	const tops = () => {
		const result = new Map<HTMLElement, number>();
		for (const row of Array.from(tree?.children ?? [])) {
			if (row instanceof HTMLElement && row.getClientRects().length !== 0) {
				result.set(row, row.offsetTop);
			}
		}
		return result;
	};
	const capture = () => {
		if (tree && !reducedMotion()) {
			positions = tops();
		}
	};
	const sync = () => {
		const previous = positions;
		positions = undefined;
		if (!previous || !tree || reducedMotion()) {
			return;
		}
		stopAllHeights(true);
		for (const [row, top] of tops()) {
			const before = previous.get(row);
			if (before === undefined) {
				animateEnter(row);
			} else if (before !== top) {
				animateGlide(row, before - top);
			}
		}
	};
	const onResize = (entries: ResizeObserverEntry[]) => {
		const reduced = !armed || reducedMotion();
		for (const { target, borderBoxSize } of entries) {
			if (
				!(target instanceof HTMLElement) ||
				target.parentElement !== tree ||
				heightAnimations.has(target)
			) {
				continue;
			}
			const height = borderBoxSize[0]?.blockSize ?? target.offsetHeight;
			const before = heights.get(target);
			heights.set(target, height);
			if (!reduced && before && height && before !== height) {
				animateHeight(target, before, height);
			}
		}
	};
	const watch = (row: Node) => {
		if (row instanceof HTMLElement && !row.classList.contains("dwf-row")) {
			resize?.observe(row, { box: "border-box" });
		}
	};
	const unwatch = (row: Node) => {
		if (!(row instanceof HTMLElement)) {
			return;
		}
		resize?.unobserve(row);
		heights.delete(row);
		animations.get(row)?.cancel();
		animations.delete(row);
		stopHeight(row);
	};
	const attach = (next: HTMLElement | null) => {
		if (tree === next) {
			return;
		}
		if (tree) {
			tree.removeEventListener("pointerdown", arm, true);
			tree.removeEventListener("keydown", arm, true);
		}
		armed = false;
		heights = new WeakMap();
		observer?.disconnect();
		resize?.disconnect();
		positions = undefined;
		for (const animation of animations.values()) {
			animation.cancel();
		}
		animations.clear();
		stopAllHeights(false);
		tree = next;
		if (!tree) {
			return;
		}
		tree.addEventListener("pointerdown", arm, true);
		tree.addEventListener("keydown", arm, true);
		resize = new ResizeObserver(onResize);
		for (const row of Array.from(tree.children)) {
			watch(row);
		}
		observer = new MutationObserver((records) => {
			for (const record of records) {
				record.removedNodes.forEach(unwatch);
				record.addedNodes.forEach(watch);
			}
		});
		observer.observe(tree, { childList: true });
	};
	return { attach, capture, sync };
}
