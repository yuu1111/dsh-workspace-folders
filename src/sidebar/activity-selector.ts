import {
	type Activity,
	type SessionStatusFacts,
	sessionActivity,
	type WorkspaceSessions,
	workspaceActivities,
} from "./activity";

/**
 * 純正のセッション一覧のうち ここで読むもの
 */
export interface SessionList {
	byId: Readonly<Record<string, { running?: boolean } | undefined>>;
	projectionsBySession?: Readonly<
		Record<
			string,
			| {
					values?: {
						subagentCatalog?: readonly { id: string }[] | undefined;
					};
			  }
			| undefined
		>
	>;
}

export function equalActivities(
	a: ReadonlyMap<string, Activity>,
	b: ReadonlyMap<string, Activity>,
) {
	if (a === b) {
		return true;
	}
	if (a.size !== b.size) {
		return false;
	}
	for (const [id, value] of a) {
		if (b.get(id) !== value) {
			return false;
		}
	}
	return true;
}

export function createActivitySelector(
	workspaces: readonly WorkspaceSessions[],
	archivedIds: ReadonlySet<string>,
	byId: SessionList["byId"] | undefined,
	projections: SessionList["projectionsBySession"],
) {
	let previous: ReadonlyMap<string, Activity> = new Map();
	let last: ReadonlyMap<string, SessionStatusFacts> | undefined;
	let initialized = false;
	return (statuses: ReadonlyMap<string, SessionStatusFacts> | undefined) => {
		if (initialized && statuses === last) {
			return previous;
		}
		const running = (id: string) =>
			(statuses?.get(id)?.running ?? byId?.[id]?.running) === true;
		const next = workspaceActivities(workspaces, archivedIds, (id) => {
			const own = sessionActivity(statuses?.get(id), byId?.[id]?.running);
			if (own === "warning" || own === "ongoing") {
				return own;
			}
			const children = projections?.[id]?.values?.subagentCatalog;
			return children?.some((child) => running(child.id)) ? "ongoing" : own;
		});
		if (!equalActivities(previous, next)) {
			previous = next;
		}
		initialized = true;
		last = statuses;
		return previous;
	};
}
