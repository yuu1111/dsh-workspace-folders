import { useMemo } from "react";
import type { Activity, SessionStatusFacts } from "./activity";
import {
	createActivitySelector,
	equalActivities,
	type SessionList,
} from "./activity-selector";

/**
 * 純正のワークスペース1件の見え方
 */
export interface WorkspaceRow {
	workspaceId: string;
	title: string;
	sessionIds?: readonly string[];
}

/**
 * 浮き層の枠が配る props のうち ここで使うもの
 */
export interface OverlayProps {
	useWorkspaces?: <T>(
		selector: (snapshot: {
			items: readonly WorkspaceRow[];
			phase: string;
			archivedSessionIds?: readonly string[];
		}) => T,
	) => T;
	useSessions?: <T>(selector: (snapshot: SessionList) => T) => T;
	useSessionStatus?: <T>(
		selector: (snapshot: ReadonlyMap<string, SessionStatusFacts>) => T,
	) => T;
}

/**
 * 純正のワークスペースの一覧を読む
 *
 * @param useWorkspaces - 根の読み口 無い構成では undefined
 * @returns ワークスペースと 読み終えたか
 */
function useWorkspaceRows(useWorkspaces: OverlayProps["useWorkspaces"]): {
	rows: readonly WorkspaceRow[];
	ready: boolean;
	archived: readonly string[] | undefined;
} {
	const fallback = (
		selector: (snapshot: {
			items: readonly WorkspaceRow[];
			phase: string;
		}) => unknown,
	) => selector({ items: [], phase: "pending" });
	const read = (useWorkspaces ?? fallback) as NonNullable<
		OverlayProps["useWorkspaces"]
	>;
	const items = read((snapshot) => snapshot.items);
	const phase = read((snapshot) => snapshot.phase);
	const archived = read((snapshot) => snapshot.archivedSessionIds);
	return { rows: items, ready: phase === "ready", archived };
}

/**
 * 空の読み口 ui-session が無い構成で使う
 *
 * @param selector - 読む関数
 * @returns 何も無いときの値
 */
function noSource<T>(selector: (snapshot: never) => T): T {
	return selector(undefined as never);
}

/**
 * ワークスペースごとに 中のセッションの一番強い状態を読む
 *
 * @param props - 浮き層が配る読み口と ワークスペース
 * @returns 状態のあるワークスペースだけの対応
 */
function useWorkspaceActivities({
	useSessions,
	useSessionStatus,
	workspaces,
	archived,
}: {
	useSessions: OverlayProps["useSessions"];
	useSessionStatus: OverlayProps["useSessionStatus"];
	workspaces: readonly WorkspaceRow[];
	archived: readonly string[] | undefined;
}): ReadonlyMap<string, Activity> {
	const readSessions = (useSessions ?? noSource) as NonNullable<
		OverlayProps["useSessions"]
	>;
	const readStatus = (useSessionStatus ?? noSource) as NonNullable<
		OverlayProps["useSessionStatus"]
	>;
	const byId = readSessions((snapshot) => snapshot?.byId);
	const projections = readSessions(
		(snapshot) => snapshot?.projectionsBySession,
	);
	const archivedIds = useMemo(() => new Set(archived), [archived]);
	const select = useMemo(
		() => createActivitySelector(workspaces, archivedIds, byId, projections),
		[workspaces, archivedIds, byId, projections],
	);
	return readStatus(select);
}

export function useSidebarProps({
	useWorkspaces,
	useSessions,
	useSessionStatus,
}: OverlayProps) {
	const { rows: workspaces, ready, archived } = useWorkspaceRows(useWorkspaces);
	const workspaceActivity = useWorkspaceActivities({
		useSessions,
		useSessionStatus,
		workspaces,
		archived,
	});
	return { workspaces, ready, workspaceActivity };
}

export interface SidebarProps {
	workspaces: readonly Pick<WorkspaceRow, "workspaceId" | "title">[];
	ready: boolean;
	workspaceActivity: ReadonlyMap<string, Activity>;
}

export function sameSidebar(
	previous: SidebarProps,
	next: SidebarProps,
): boolean {
	if (
		previous.ready !== next.ready ||
		previous.workspaces.length !== next.workspaces.length ||
		!equalActivities(previous.workspaceActivity, next.workspaceActivity)
	) {
		return false;
	}
	return (
		previous.workspaces === next.workspaces ||
		next.workspaces.every(({ workspaceId, title }, index) => {
			const row = previous.workspaces[index];
			return row?.workspaceId === workspaceId && row.title === title;
		})
	);
}
