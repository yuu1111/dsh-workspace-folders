import { EMPTY_STATE, type FolderState, parseState } from "./model";

/**
 * ホストの設定のうち ここで読む形
 */
export interface HostSection {
	state?: string | undefined;
}

/**
 * DSH の `configForms.get()` が返す設定のうち ここで使うもの
 */
export interface HostForm {
	getSnapshot(): {
		status: "loading" | "ready" | "unavailable";
		value: HostSection | undefined;
	};
	subscribe(listener: () => void): () => void;
	set(field: string, value: unknown): Promise<boolean>;
}

/**
 * 状態の置き場
 */
export interface FolderStore {
	getSnapshot(): FolderState;
	subscribe(listener: () => void): () => void;
	update(change: (state: FolderState) => FolderState): void;
	attach(form: HostForm): () => void;
}

/**
 * 状態の置き場を作る
 *
 * @returns 置き場
 */
export function createFolderStore(): FolderStore {
	const listeners = new Set<() => void>();
	let current: { raw: string | null; state: FolderState } = {
		raw: null,
		state: EMPTY_STATE,
	};
	let host: HostForm | undefined;
	let pending = 0;

	const show = (raw: string | null) => {
		if (raw === current.raw) {
			return;
		}
		current = { raw, state: parseState(raw) };
		const subscribedAtStart = [...listeners];
		for (const listener of subscribedAtStart) {
			listener();
		}
	};
	const sync = () => {
		const snapshot = host?.getSnapshot();
		if (snapshot?.status === "ready" && pending === 0) {
			show(snapshot.value?.state ?? null);
		}
	};

	return {
		getSnapshot: () => current.state,
		subscribe(listener) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
		update(change) {
			const form = host;
			if (form?.getSnapshot().status !== "ready") {
				return;
			}
			const next = change(current.state);
			if (next === current.state) {
				return;
			}
			const raw = JSON.stringify(next);
			pending += 1;
			show(raw);
			form
				.set("state", raw)
				.catch(() => false)
				.finally(() => {
					pending -= 1;
					if (host === form) {
						sync();
					}
				});
		},
		attach(form) {
			host = form;
			const unsubscribe = form.subscribe(sync);
			sync();
			return () => {
				unsubscribe();
				if (host === form) {
					host = undefined;
				}
			};
		},
	};
}

export const store = createFolderStore();
