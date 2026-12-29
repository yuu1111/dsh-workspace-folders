import type { Context } from "@deepseek-ai/cordis";
import type {} from "@deepseek-ai/dsh-client-ui-layout/client";
import {
	IconFolderCloseRegular,
	IconPlusOutlineRegular,
	Tooltip,
} from "@deepseek-ai/dsh-client-ui-primitives";
import type {} from "@deepseek-ai/dsh-client-ui-renderer/client";
import {
	memo,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
	assignWorkspace,
	type CustomIcon,
	computeLayout,
	type Folder,
	type FolderState,
	moveFolder,
	placeFolder,
	pruneWorkspaces,
	shiftFolder,
	toggleCollapsed,
	UNASSIGNED_ID,
} from "./folders/model";
import { type HostForm, store } from "./folders/store";
import { type Messages, messagesFor } from "./i18n";
import {
	CustomIconsContext,
	customIconOf,
	DSH_ICONS,
	IconGlyph,
} from "./icons/icons";
import { standaloneSvg } from "./icons/sprite";
import { folderActivities } from "./sidebar/activity";
import { type Dialog, DialogView } from "./sidebar/dialogs";
import {
	FOLDER_DRAG_TYPE,
	folderMenu,
	HeadingRowView,
} from "./sidebar/heading";
import {
	activityCss,
	activityStyle,
	iconCss,
	layoutCss,
} from "./sidebar/layout-css";
import { createRowMotion } from "./sidebar/motion";
import {
	type OverlayProps,
	type SidebarProps,
	sameSidebar,
	useSidebarProps,
} from "./sidebar/sources";
import { STYLE } from "./sidebar/style";
import { sectionAt, useSurface } from "./sidebar/surface";
import {
	closeShippedMenu,
	insertShippedMenuItem,
	useWorkspaceMenu,
} from "./sidebar/workspace-menu";

/**
 * 常駐させる枠
 */
const OVERLAY = "shell.overlay";

declare module "@deepseek-ai/cordis" {
	interface Context {
		configForms: { get(entryId: string): HostForm };
	}
}

/**
 * 登録 id
 */
const ENTRY_ID = "workspace-folders";

/**
 * 画像のアイコンが1つも無いときの並び 毎回同じ値を渡して描き直しを避ける
 */
const NO_CUSTOM_ICONS: readonly CustomIcon[] = [];

/**
 * 状態を置くホスト側の設定項目の id `cordis.patch.yml` の行と合わせる
 */
const SETTINGS_ENTRY_ID = "workspace-folders";

/**
 * スタイルタグの識別子
 */
const STYLE_TAG_ID = "dsh-workspace-folders/style.css";

/**
 * 並びを決めるスタイルタグの識別子
 */
const LAYOUT_TAG_ID = "dsh-workspace-folders/layout.css";

/**
 * ワークスペースのアイコンを差し替えるスタイルタグの識別子
 */
const ICON_TAG_ID = "dsh-workspace-folders/icons.css";

/**
 * ワークスペース行へ中のセッションの状態を出すスタイルタグの識別子
 */
const ACTIVITY_TAG_ID = "dsh-workspace-folders/activity.css";

/**
 * このプラグインが待つサービス
 */
export const inject = ["slots"];

/**
 * スタイルタグを document へ入れる
 *
 * @param id - タグの識別子
 * @param text - 本文
 * @returns 取り除く関数
 */
function installStyle(id: string, text: string): () => void {
	const existing = document.getElementById(id);
	if (existing !== null) {
		existing.textContent = text;
		return () => {
			existing.remove();
		};
	}
	const style = document.createElement("style");
	style.id = id;
	style.textContent = text;
	document.head.append(style);
	return () => {
		style.remove();
	};
}

/**
 * DSH の言語設定に合う文言
 *
 * @returns 今の言語の文言
 */
function useMessages(): Messages {
	const [lang, setLang] = useState(() => document.documentElement.lang);
	useEffect(() => {
		const observer = new MutationObserver(() => {
			setLang(document.documentElement.lang);
		});
		observer.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["lang"],
		});
		return () => {
			observer.disconnect();
		};
	}, []);
	return useMemo(() => messagesFor(lang), [lang]);
}

function WorkspaceFolders(props: OverlayProps) {
	const sidebar = useSidebarProps(props);
	return <FolderSidebar {...sidebar} />;
}

const FolderSidebar = memo(SidebarView, sameSidebar);

/**
 * フォルダの見出しと 並びの CSS を純正の一覧へ足す
 *
 * @param props - 一覧に表示するワークスペースと状態
 * @returns ポータルとダイアログ
 */
function SidebarView({ workspaces, ready, workspaceActivity }: SidebarProps) {
	const t = useMessages();
	const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
	const { tree, header, sectionIds } = useSurface();
	const folderActivity = useMemo(
		() => folderActivities(state, workspaceActivity),
		[state, workspaceActivity],
	);
	const activityRules = useMemo(
		() => activityCss(workspaceActivity),
		[workspaceActivity],
	);
	useLayoutEffect(
		() => installStyle(ACTIVITY_TAG_ID, activityRules),
		[activityRules],
	);
	const [dialog, setDialog] = useState<Dialog | null>(null);
	const layout = useMemo(
		() => computeLayout(state, sectionIds),
		[state, sectionIds],
	);
	const css = useMemo(() => layoutCss(layout), [layout]);

	const motion = useMemo(createRowMotion, []);
	const update = useCallback(
		(change: (current: FolderState) => FolderState) => {
			store.update((current) => {
				const next = change(current);
				if (next !== current) {
					motion.capture();
				}
				return next;
			});
		},
		[motion],
	);

	useLayoutEffect(() => {
		motion.attach(tree);
		return () => motion.attach(null);
	}, [motion, tree]);

	const glyphs = useRef<HTMLDivElement>(null);
	const [svgs, setSvgs] = useState<ReadonlyMap<string, string>>();
	useLayoutEffect(() => {
		const map = new Map<string, string>();
		for (const element of Array.from(
			glyphs.current?.querySelectorAll<HTMLElement>("[data-icon]") ?? [],
		)) {
			const svg = element.querySelector("svg");
			const markup = svg === null ? undefined : standaloneSvg(svg);
			if (markup !== undefined) {
				map.set(element.dataset.icon ?? "", markup);
			}
		}
		setSvgs(map);
	}, []);
	const icons = useMemo(
		() =>
			iconCss(state.icons, (value) => {
				const custom = customIconOf(state.customIcons ?? [], value);
				if (custom !== undefined) {
					return { src: custom.src, tint: custom.tint === true };
				}
				const svg = svgs?.get(value);
				return svg === undefined
					? undefined
					: {
							src: `data:image/svg+xml,${encodeURIComponent(svg)}`,
							tint: true,
						};
			}),
		[state.icons, state.customIcons, svgs],
	);
	useLayoutEffect(() => installStyle(ICON_TAG_ID, icons), [icons]);

	useLayoutEffect(() => installStyle(LAYOUT_TAG_ID, css), [css]);
	useLayoutEffect(() => {
		motion.sync();
	});

	const knownWorkspace = useCallback(
		(id: string) =>
			workspaces.some((workspace) => workspace.workspaceId === id) ||
			sectionIds.includes(id),
		[workspaces, sectionIds],
	);
	const [sectionTarget, setSectionTarget] = useState<string | null>(null);

	useEffect(() => {
		if (tree === null || !layout.active) {
			return;
		}
		const folderOfSection = (workspaceId: string): string =>
			layout.sections.has(workspaceId)
				? (state.assignments[workspaceId] ?? UNASSIGNED_ID)
				: UNASSIGNED_ID;
		const carrying = (event: globalThis.DragEvent) =>
			event.dataTransfer?.types.includes(FOLDER_DRAG_TYPE) === true;
		const onOver = (event: globalThis.DragEvent) => {
			const section = sectionAt(tree, event.target);
			if (section === undefined || section === "") {
				setSectionTarget(null);
				return;
			}
			const folderId = folderOfSection(section);
			if (carrying(event)) {
				if (folderId === UNASSIGNED_ID) {
					setSectionTarget(null);
					return;
				}
				event.preventDefault();
				event.stopPropagation();
				setSectionTarget(folderId);
				return;
			}
			setSectionTarget(null);
		};
		const dropFolder = (
			event: globalThis.DragEvent,
			movingFolder: string,
			folderId: string,
		) => {
			if (folderId === UNASSIGNED_ID) {
				return;
			}
			event.preventDefault();
			event.stopPropagation();
			update((current) =>
				placeFolder(current, movingFolder, folderId, "inside"),
			);
		};
		const onDrop = (event: globalThis.DragEvent) => {
			const section = sectionAt(tree, event.target);
			setSectionTarget(null);
			if (section === undefined || section === "") {
				return;
			}
			const folderId = folderOfSection(section);
			const movingFolder = event.dataTransfer?.getData(FOLDER_DRAG_TYPE) ?? "";
			if (movingFolder !== "") {
				dropFolder(event, movingFolder, folderId);
				return;
			}
			const workspaceId = event.dataTransfer?.getData("text/plain") ?? "";
			if (
				workspaceId !== "" &&
				knownWorkspace(workspaceId) &&
				workspaceId !== section
			) {
				update((current) =>
					assignWorkspace(
						current,
						workspaceId,
						folderId === UNASSIGNED_ID ? undefined : folderId,
					),
				);
			}
		};
		const onEnd = () => {
			setSectionTarget(null);
		};
		const onLeave = (event: globalThis.DragEvent) => {
			if (
				!(event.relatedTarget instanceof Node) ||
				!tree.contains(event.relatedTarget)
			) {
				setSectionTarget(null);
			}
		};
		tree.addEventListener("dragleave", onLeave, true);
		tree.addEventListener("dragover", onOver, true);
		tree.addEventListener("drop", onDrop, true);
		document.addEventListener("dragend", onEnd, true);
		document.addEventListener("drop", onEnd, true);
		return () => {
			tree.removeEventListener("dragleave", onLeave, true);
			tree.removeEventListener("dragover", onOver, true);
			tree.removeEventListener("drop", onDrop, true);
			document.removeEventListener("dragend", onEnd, true);
			document.removeEventListener("drop", onEnd, true);
		};
	}, [tree, layout, state.assignments, knownWorkspace, update]);

	const workspaceMenu = useWorkspaceMenu(tree);
	const iconTemplate = useRef<HTMLSpanElement>(null);
	const openWorkspaceIcon = useRef<(workspaceId: string) => void>(
		() => undefined,
	);
	openWorkspaceIcon.current = (workspaceId) => {
		setDialog({
			kind: "workspaceIcon",
			workspaceId,
			title:
				workspaces.find((workspace) => workspace.workspaceId === workspaceId)
					?.title ?? workspaceId,
		});
	};

	useEffect(() => {
		if (workspaceMenu === null) {
			return;
		}
		const { workspaceId, viewport } = workspaceMenu;
		const icon = iconTemplate.current?.firstElementChild ?? null;
		return insertShippedMenuItem(viewport, t.changeIcon, icon, () => {
			closeShippedMenu();
			openWorkspaceIcon.current(workspaceId);
		});
	}, [workspaceMenu, t]);

	useEffect(() => {
		if (!ready) {
			return;
		}
		const ids = new Set(workspaces.map((workspace) => workspace.workspaceId));
		store.update((current) => pruneWorkspaces(current, ids));
	}, [ready, workspaces]);

	const onFolderMenu = (folder: Folder, id: string) => {
		if (id === "rename") {
			setDialog({ kind: "rename", folder });
		} else if (id === "icon") {
			setDialog({ kind: "icon", folder });
		} else if (id === "subfolder") {
			setDialog({ kind: "create", parentId: folder.id });
		} else if (id === "delete") {
			setDialog({ kind: "delete", folder });
		} else if (id === "up" || id === "down") {
			update((current) =>
				shiftFolder(current, folder.id, id === "up" ? -1 : 1),
			);
		} else if (id.startsWith("assign:")) {
			update((current) =>
				assignWorkspace(current, id.slice("assign:".length), folder.id),
			);
		} else if (id.startsWith("move:")) {
			const target = id.slice("move:".length);
			update((current) =>
				moveFolder(current, folder.id, target === "" ? undefined : target),
			);
		}
	};

	const headings =
		tree === null
			? null
			: layout.rows
					.filter((row) => !row.hidden)
					.map((row, index) => {
						const folder = row.folder;
						const key = folder?.id ?? UNASSIGNED_ID;
						return (
							<HeadingRowView
								key={`dwf:${key}`}
								row={row}
								highlighted={sectionTarget === key}
								activity={folderActivity.get(key)}
								first={index === 0}
								label={folder?.name ?? t.unassigned}
								t={t}
								menuItems={() =>
									folder === undefined
										? [
												{
													id: "create",
													label: t.newFolder,
													icon: <IconPlusOutlineRegular />,
												},
											]
										: folderMenu(state, folder, workspaces, t)
								}
								onMenuSelect={(id) => {
									if (folder === undefined) {
										setDialog({ kind: "create" });
									} else {
										onFolderMenu(folder, id);
									}
								}}
								onToggle={() => {
									update((current) => toggleCollapsed(current, key));
								}}
								onDropWorkspace={(workspaceId) => {
									if (knownWorkspace(workspaceId)) {
										update((current) =>
											assignWorkspace(current, workspaceId, folder?.id),
										);
									}
								}}
								onDropFolder={(folderId, position) => {
									update((current) =>
										folder === undefined
											? moveFolder(current, folderId)
											: placeFolder(current, folderId, folder.id, position),
									);
								}}
							/>
						);
					});

	return (
		<CustomIconsContext.Provider value={state.customIcons ?? NO_CUSTOM_ICONS}>
			{tree !== null && headings !== null && createPortal(headings, tree)}
			{header !== null &&
				createPortal(
					<Tooltip label={t.newFolder} side="bottom" delayMs={500}>
						<button
							type="button"
							className="dwf-headerButton"
							aria-label={t.newFolder}
							onClick={() => {
								setDialog({ kind: "create" });
							}}
						>
							<IconFolderCloseRegular size={16} />
						</button>
					</Tooltip>,
					header,
				)}
			<span ref={iconTemplate} hidden>
				<IconFolderCloseRegular />
			</span>
			{svgs === undefined && (
				<div ref={glyphs} hidden>
					{DSH_ICONS.map((icon) => (
						<span key={icon.value} data-icon={icon.value}>
							<IconGlyph value={icon.value} size={16} />
						</span>
					))}
				</div>
			)}
			<DialogView
				dialog={dialog}
				t={t}
				onClose={() => {
					setDialog(null);
				}}
			/>
		</CustomIconsContext.Provider>
	);
}

/**
 * 浮き層へ常駐する部品を登録する
 *
 * @param ctx - クライアント側 cordis コンテキスト
 */
export function apply(ctx: Context): void {
	ctx.effect(
		() => installStyle(STYLE_TAG_ID, STYLE + activityStyle()),
		"workspace-folders: style",
	);
	ctx.effect(
		() => () => {
			document.getElementById(LAYOUT_TAG_ID)?.remove();
			document.getElementById(ICON_TAG_ID)?.remove();
			document.getElementById(ACTIVITY_TAG_ID)?.remove();
		},
		"workspace-folders: layout cleanup",
	);
	ctx.inject(["configForms"], (scope) => {
		scope.effect(
			() => store.attach(scope.configForms.get(SETTINGS_ENTRY_ID)),
			"workspace-folders: host state",
		);
	});
	ctx.slots.inject(OVERLAY, () =>
		ctx.slots.register({ name: OVERLAY, id: ENTRY_ID }, WorkspaceFolders),
	);
}
