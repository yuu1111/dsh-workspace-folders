/**
 * ワークスペースの開閉は節の高さを動かして下の並びを押し フォルダの開閉は純正と同じ200msの移動でそろえる
 */
const ROW_FADE_MS = 100;
const ROW_GLIDE_MS = 200;

/**
 * 行の位置と高さ
 */
interface RowPosition {
	top: number;
	height: number;
}

/**
 * 節の高さを動かすアニメーションと その到達点
 */
interface HeightMotion {
	animation: Animation;
	target: number;
}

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
	let tree: HTMLElement | null = null;
	let observer: MutationObserver | undefined;
	let frame: number | undefined;
	let armed = false;
	let positions = new Map<HTMLElement, RowPosition>();
	const animations = new Map<HTMLElement, Animation>();
	const heightAnimations = new Map<HTMLElement, HeightMotion>();
	const arm = () => {
		armed = true;
	};
	const stopHeight = (element: HTMLElement) => {
		heightAnimations.get(element)?.animation.cancel();
		heightAnimations.delete(element);
	};
	const stopAllHeights = () => {
		for (const element of Array.from(heightAnimations.keys())) {
			stopHeight(element);
		}
	};
	const measure = () =>
		new Map<HTMLElement, RowPosition>(
			Array.from(tree?.children ?? []).flatMap((element) => {
				if (
					!(element instanceof HTMLElement) ||
					element.getClientRects().length === 0
				) {
					return [];
				}
				const target = heightAnimations.get(element)?.target;
				return [
					[
						element,
						{
							top: element.offsetTop,
							height: target ?? element.offsetHeight,
						},
					] as const,
				];
			}),
		);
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
		const active = heightAnimations.get(element);
		const current =
			active === undefined
				? from
				: Number.parseFloat(getComputedStyle(element).height);
		active?.animation.cancel();
		heightAnimations.delete(element);
		if (typeof element.animate !== "function" || current === to) {
			return;
		}
		const animation = element.animate(
			[
				{ height: `${current}px`, clipPath: "inset(0px)" },
				{ height: `${to}px`, clipPath: "inset(0px)" },
			],
			{ duration: ROW_GLIDE_MS, easing: "ease-out" },
		);
		heightAnimations.set(element, { animation, target: to });
		animation.onfinish = () => {
			if (heightAnimations.get(element)?.animation === animation) {
				heightAnimations.delete(element);
			}
		};
	};
	const followOwn = (
		element: HTMLElement,
		before: RowPosition | undefined,
		now: RowPosition,
	) => {
		if (before === undefined) {
			animateEnter(element);
			return;
		}
		if (before.top !== now.top) {
			animateGlide(element, before.top - now.top);
		}
	};
	const followNative = (
		element: HTMLElement,
		before: RowPosition | undefined,
		now: RowPosition,
	) => {
		if (before === undefined || before.height === now.height) {
			return;
		}
		animateHeight(element, before.height, now.height);
	};
	const follow = (
		own: boolean,
		element: HTMLElement,
		before: RowPosition | undefined,
		now: RowPosition,
	) => {
		if (own) {
			followOwn(element, before, now);
			return;
		}
		if (!element.classList.contains("dwf-row")) {
			followNative(element, before, now);
		}
	};
	const cancelMeasure = () => {
		if (frame !== undefined) {
			cancelAnimationFrame(frame);
			frame = undefined;
		}
	};
	const sync = (own: boolean) => {
		cancelMeasure();
		observer?.takeRecords();
		if (own) {
			stopAllHeights();
		}
		const previous = positions;
		positions = measure();
		if (!armed || reducedMotion()) {
			return;
		}
		for (const [element, now] of positions) {
			follow(own, element, previous.get(element), now);
		}
		for (const element of previous.keys()) {
			if (!positions.has(element)) {
				animations.get(element)?.cancel();
				animations.delete(element);
				stopHeight(element);
			}
		}
	};
	const attach = (next: HTMLElement | null) => {
		if (tree === next) {
			return;
		}
		observer?.disconnect();
		cancelMeasure();
		tree?.removeEventListener("pointerdown", arm, true);
		tree?.removeEventListener("keydown", arm, true);
		for (const animation of animations.values()) {
			animation.cancel();
		}
		animations.clear();
		stopAllHeights();
		tree = next;
		armed = false;
		positions = measure();
		if (tree === null) {
			return;
		}
		tree.addEventListener("pointerdown", arm, true);
		tree.addEventListener("keydown", arm, true);
		observer = new MutationObserver(() => {
			frame ??= requestAnimationFrame(() => {
				frame = undefined;
				sync(false);
			});
		});
		observer.observe(tree, { childList: true, subtree: true });
	};
	return { attach, sync };
}
