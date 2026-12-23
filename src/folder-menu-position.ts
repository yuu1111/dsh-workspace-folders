export function folderMenuPosition(
	button: Pick<DOMRectReadOnly, "left" | "right" | "top">,
	menu: Pick<DOMRectReadOnly, "width" | "height">,
	viewportWidth: number,
	viewportHeight: number,
) {
	const gap = 4;
	const margin = 12;
	const maxLeft = viewportWidth - margin - menu.width;
	const right = button.right + gap;
	const left = button.left - gap - menu.width;
	return {
		left: Math.max(
			margin,
			Math.min(right <= maxLeft || left < margin ? right : left, maxLeft),
		),
		top: Math.max(
			margin,
			Math.min(button.top, viewportHeight - margin - menu.height),
		),
	};
}
