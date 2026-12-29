import {
	IconChevronDownOutlineRegular,
	IconChevronUpOutlineRegular,
	IconEditOutlineRegular,
	IconEllipsisOutlineRegular,
	IconFolderCloseRegular,
	IconFolderOpenRegular,
	IconPlusOutlineRegular,
	IconTrashOutlineRegular,
	IconTriangleRightFillRegular,
	Menu,
	type MenuEntry,
} from "@deepseek-ai/dsh-client-ui-primitives";
import {
	type CSSProperties,
	type DragEvent,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import {
	childFolders,
	type DropPosition,
	descendantIds,
	type Folder,
	type FolderState,
	folderPath,
	type HeadingRow,
} from "../folders/model";
import type { Messages } from "../i18n";
import { IconGlyph } from "../icons/icons";
import type { Activity } from "./activity";
import { folderMenuPosition } from "./folder-menu-position";
import { guideBackground, headingIndent } from "./layout-css";
import type { WorkspaceRow } from "./sources";

/**
 * フォルダ行をドラッグするときの型
 */
export const FOLDER_DRAG_TYPE = "application/x-dsh-workspace-folder";

/**
 * フォルダの先頭のアイコン
 *
 * @param props - フォルダと開閉
 * @returns 選んだアイコンか 純正と同じフォルダのアイコン
 */
function FolderIcon({
	folder,
	open,
}: {
	folder?: Folder | undefined;
	open: boolean;
}) {
	if (folder?.icon !== undefined) {
		return <IconGlyph value={folder.icon} />;
	}
	return open ? <IconFolderOpenRegular /> : <IconFolderCloseRegular />;
}

/**
 * 見出し行の案内線を style へ直す
 *
 * @param depth - 字下げの段数
 * @returns style へ渡す値
 */
function guideStyle(depth: number): CSSProperties {
	const style: Record<string, string> = {};
	for (const declaration of guideBackground(depth).split(";")) {
		const colon = declaration.indexOf(":");
		if (colon > 0) {
			const name = declaration
				.slice(0, colon)
				.replace(/-([a-z])/g, (_match: string, letter: string) =>
					letter.toUpperCase(),
				);
			style[name] = declaration.slice(colon + 1);
		}
	}
	return style;
}

/**
 * ドラッグ中の指が行のどこにあるか
 *
 * @param event - ドラッグのイベント
 * @param reorderable - 前後へ置ける行か
 * @returns 置く位置
 */
function dropPosition(event: DragEvent, reorderable: boolean): DropPosition {
	if (!reorderable || !event.dataTransfer.types.includes(FOLDER_DRAG_TYPE)) {
		return "inside";
	}
	const rect = event.currentTarget.getBoundingClientRect();
	const ratio = (event.clientY - rect.top) / rect.height;
	if (ratio < 0.25) {
		return "before";
	}
	return ratio > 0.75 ? "after" : "inside";
}

/**
 * 見出し行1つ
 *
 * @param props - 行の中身と操作
 * @returns 行
 */
export function HeadingRowView({
	row,
	label,
	menuItems,
	onMenuSelect,
	onToggle,
	onDropWorkspace,
	onDropFolder,
	highlighted,
	first,
	activity,
	t,
}: {
	row: HeadingRow;
	activity: Activity | undefined;
	label: string;
	menuItems: () => readonly MenuEntry[];
	onMenuSelect: (id: string) => void;
	onToggle: () => void;
	onDropWorkspace: (workspaceId: string) => void;
	onDropFolder: (folderId: string, position: DropPosition) => void;
	highlighted: boolean;
	first: boolean;
	t: Messages;
}) {
	const [menuOpen, setMenuOpen] = useState(false);
	const menuClass = `dwf-folderMenu-${useId()}`;
	const menuButton = useRef<HTMLButtonElement>(null);
	const [drop, setDrop] = useState<DropPosition | null>(null);
	useLayoutEffect(() => {
		const button = menuButton.current;
		if (!menuOpen || button === null) {
			return;
		}
		const menu = button.ownerDocument.getElementsByClassName(menuClass)[0];
		if (!(menu instanceof HTMLElement)) {
			return;
		}
		const viewport = button.ownerDocument.documentElement;
		const update = () => {
			const { left, top } = folderMenuPosition(
				button.getBoundingClientRect(),
				menu.getBoundingClientRect(),
				viewport.clientWidth,
				viewport.clientHeight,
			);
			menu.style.setProperty("--dwf-menu-left", `${left}px`);
			menu.style.setProperty("--dwf-menu-top", `${top}px`);
		};
		update();
		menu.setAttribute("data-dwf-positioned", "");
		const observer = new ResizeObserver(update);
		observer.observe(menu);
		window.addEventListener("resize", update);
		window.addEventListener("scroll", update, true);
		return () => {
			observer.disconnect();
			window.removeEventListener("resize", update);
			window.removeEventListener("scroll", update, true);
		};
	}, [menuOpen, menuClass]);
	const accepts = (event: DragEvent) =>
		event.dataTransfer.types.includes(FOLDER_DRAG_TYPE) ||
		event.dataTransfer.types.includes("text/plain");
	return (
		<div
			className={[
				"dwf-row",
				menuOpen ? "dwf-menuOpen" : "",
				drop === null ? "" : `dwf-drop-${drop}`,
				highlighted ? "dwf-drop-inside" : "",
				first ? "dwf-first" : "",
				!first && row.depth === 0 ? "dwf-top" : "",
			]
				.filter(Boolean)
				.join(" ")}
			style={
				{
					order: row.order,
					"--dwf-indent": `${headingIndent(row.depth)}px`,
					...guideStyle(row.depth),
				} as CSSProperties
			}
			role="treeitem"
			tabIndex={0}
			aria-expanded={!row.collapsed}
			onClick={(event) => {
				if (
					event.target instanceof Element &&
					event.currentTarget.contains(event.target) &&
					event.target.closest(".dwf-actions") === null
				) {
					onToggle();
				}
			}}
			onKeyDown={(event) => {
				if (
					event.target === event.currentTarget &&
					(event.key === "Enter" || event.key === " ")
				) {
					event.preventDefault();
					onToggle();
				}
			}}
			draggable={row.folder !== undefined}
			onDragStart={(event) => {
				if (row.folder === undefined) {
					return;
				}
				event.stopPropagation();
				event.dataTransfer.effectAllowed = "move";
				event.dataTransfer.setData(FOLDER_DRAG_TYPE, row.folder.id);
			}}
			onDragOver={(event) => {
				if (!accepts(event)) {
					return;
				}
				event.preventDefault();
				event.stopPropagation();
				event.dataTransfer.dropEffect = "move";
				setDrop(dropPosition(event, row.folder !== undefined));
			}}
			onDragLeave={() => {
				setDrop(null);
			}}
			onDrop={(event) => {
				const position = dropPosition(event, row.folder !== undefined);
				setDrop(null);
				const folderId = event.dataTransfer.getData(FOLDER_DRAG_TYPE);
				if (folderId !== "") {
					event.preventDefault();
					event.stopPropagation();
					onDropFolder(folderId, position);
					return;
				}
				const text = event.dataTransfer.getData("text/plain");
				if (text !== "") {
					event.preventDefault();
					onDropWorkspace(text);
				}
			}}
		>
			{activity !== undefined && (
				<span className="dwf-activity" data-state={activity} aria-hidden />
			)}
			<span className="dwf-slot">
				<IconTriangleRightFillRegular
					className={row.collapsed ? "dwf-arrow" : "dwf-arrow dwf-arrowOpen"}
				/>
			</span>
			<span className="dwf-slot">
				<FolderIcon folder={row.folder} open={!row.collapsed} />
			</span>
			<span className="dwf-title">{label}</span>
			{row.collapsed && row.count > 0 && (
				<span className="dwf-count" title={t.count(row.count)}>
					{row.count}
				</span>
			)}
			<span className="dwf-actions">
				<Menu
					open={menuOpen}
					onClose={() => {
						setMenuOpen(false);
					}}
					items={menuOpen ? menuItems() : []}
					onSelect={(id) => {
						setMenuOpen(false);
						onMenuSelect(id);
					}}
					listClassName={`dwf-folderMenu ${menuClass}`}
					portal
					anchor={
						<button
							ref={menuButton}
							type="button"
							className="dwf-iconButton"
							aria-label={t.folderActions(label)}
							aria-haspopup="menu"
							aria-expanded={menuOpen}
							onClick={() => {
								setMenuOpen((open) => !open);
							}}
						>
							<IconEllipsisOutlineRegular />
						</button>
					}
				/>
			</span>
		</div>
	);
}

/**
 * フォルダ行の「…」メニュー
 *
 * @param state - 今の状態
 * @param folder - 対象のフォルダ
 * @param workspaces - 純正のワークスペース
 * @param t - 文言
 * @returns メニューの行
 */
export function folderMenu(
	state: FolderState,
	folder: Folder,
	workspaces: readonly WorkspaceRow[],
	t: Messages,
): MenuEntry[] {
	const siblings = childFolders(state, folder.parentId);
	const blocked = descendantIds(state, folder.id);
	blocked.add(folder.id);
	const targets = state.folders
		.filter((candidate) => !blocked.has(candidate.id))
		.map((candidate) => ({
			id: `move:${candidate.id}`,
			label: folderPath(state, candidate.id),
		}))
		.sort((a, b) =>
			a.label.localeCompare(b.label, undefined, { numeric: true }),
		);
	const addable = workspaces
		.filter(
			(workspace) => state.assignments[workspace.workspaceId] !== folder.id,
		)
		.map((workspace) => ({
			id: `assign:${workspace.workspaceId}`,
			label: workspace.title,
		}));
	return [
		{ id: "rename", label: t.rename, icon: <IconEditOutlineRegular /> },
		{
			id: "icon",
			label: t.changeIcon,
			icon: <FolderIcon folder={folder} open={false} />,
		},
		{
			id: "subfolder",
			label: t.newSubfolder,
			icon: <IconPlusOutlineRegular />,
		},
		{ type: "separator", id: "order" },
		{
			id: "up",
			label: t.moveUp,
			icon: <IconChevronUpOutlineRegular />,
			...(siblings[0]?.id === folder.id ? { disabled: true } : {}),
		},
		{
			id: "down",
			label: t.moveDown,
			icon: <IconChevronDownOutlineRegular />,
			...(siblings.at(-1)?.id === folder.id ? { disabled: true } : {}),
		},
		{ type: "separator", id: "place" },
		{
			id: "assign",
			label: t.addWorkspace,
			icon: <IconFolderOpenRegular />,
			...(addable.length === 0 ? { disabled: true } : { submenu: addable }),
		},
		{
			id: "move",
			label: t.moveTo,
			icon: <IconTriangleRightFillRegular />,
			submenu: [
				...(folder.parentId === undefined
					? []
					: [{ id: "move:", label: t.topLevel }]),
				...targets,
			],
			...(folder.parentId === undefined && targets.length === 0
				? { disabled: true }
				: {}),
		},
		{ type: "separator", id: "danger" },
		{
			id: "delete",
			label: t.deleteFolder,
			icon: <IconTrashOutlineRegular />,
			danger: true,
		},
	];
}
