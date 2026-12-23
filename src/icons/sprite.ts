const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * 純正のアイコン1つを 画像として使える SVG の文字列にする
 *
 * @param icon - 純正のアイコンの svg 要素
 * @returns SVG の文字列 スプライトに symbol が無ければ undefined
 */
export function standaloneSvg(icon: Element): string | undefined {
	const id = icon.querySelector("use")?.getAttribute("href")?.slice(1);
	const symbol = id === undefined ? null : document.getElementById(id);
	if (symbol === null || symbol.getAttribute("viewBox") === null) {
		return undefined;
	}
	const svg = document.createElementNS(SVG_NS, "svg");
	for (const { name, value } of Array.from(symbol.attributes)) {
		if (name !== "id") {
			svg.setAttribute(name, value);
		}
	}
	svg.append(
		...Array.from(symbol.childNodes).map((node) => node.cloneNode(true)),
	);
	return new XMLSerializer().serializeToString(svg);
}
