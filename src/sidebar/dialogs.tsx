import { Button, Input, Modal } from "@deepseek-ai/dsh-client-ui-primitives";
import { type ReactNode, useState } from "react";
import {
	addCustomIcons,
	assignWorkspace,
	type CustomIcon,
	createFolder,
	deleteFolder,
	type Folder,
	removeCustomIcon,
	renameFolder,
	setFolderIcon,
	setWorkspaceIcon,
} from "../folders/model";
import { store } from "../folders/store";
import type { Messages } from "../i18n";
import { IconPicker } from "../icons/icon-picker";

/**
 * 開いているダイアログ
 */
export type Dialog =
	| { kind: "create"; parentId?: string; assign?: string }
	| { kind: "rename"; folder: Folder }
	| { kind: "icon"; folder: Folder }
	| { kind: "workspaceIcon"; workspaceId: string; title: string }
	| { kind: "delete"; folder: Folder };
/**
 * 新しいフォルダの id
 *
 * @returns 重ならない id
 */
function newId(): string {
	return (
		globalThis.crypto?.randomUUID?.() ??
		`f${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`
	);
}

/**
 * 名前を入れるダイアログ
 *
 * @param props - 見出し 初期値 確定時の処理
 * @returns ダイアログ
 */
function NameDialog({
	title,
	initial,
	confirmLabel,
	onConfirm,
	onClose,
	t,
}: {
	title: string;
	initial: string;
	confirmLabel: string;
	onConfirm: (name: string) => void;
	onClose: () => void;
	t: Messages;
}) {
	const [draft, setDraft] = useState(initial);
	const trimmed = draft.trim();
	const submit = () => {
		if (trimmed !== "") {
			onConfirm(trimmed);
		}
	};
	return (
		<Modal
			open
			onClose={onClose}
			title={title}
			closeLabel={t.close}
			footer={
				<>
					<Button
						variant="outline"
						className="dwf-modalAction"
						onClick={onClose}
					>
						{t.cancel}
					</Button>
					<Button
						variant="primary"
						className="dwf-modalAction"
						disabled={trimmed === ""}
						onClick={submit}
					>
						{confirmLabel}
					</Button>
				</>
			}
		>
			<Input
				data-modal-autofocus
				value={draft}
				placeholder={t.namePlaceholder}
				maxLength={80}
				onChange={(event) => {
					setDraft(event.target.value);
				}}
				onKeyDown={(event) => {
					if (event.key === "Enter" && !event.nativeEvent.isComposing) {
						event.preventDefault();
						submit();
					}
				}}
			/>
		</Modal>
	);
}

/**
 * 画像のアイコンを保存する
 *
 * @param icons - 足すアイコン
 */
function addCustom(icons: readonly CustomIcon[]): void {
	store.update((state) => addCustomIcons(state, icons));
}

/**
 * 画像のアイコンを消す 使っていたフォルダとワークスペースは既定へ戻る
 *
 * @param id - 消すアイコン
 */
function removeCustom(id: string): void {
	store.update((state) => removeCustomIcon(state, id));
}

/**
 * 開いているダイアログを描く
 *
 * @param props - ダイアログと閉じる処理
 * @returns ダイアログ 開いていなければ null
 */
export function DialogView({
	dialog,
	onClose,
	t,
}: {
	dialog: Dialog | null;
	onClose: () => void;
	t: Messages;
}): ReactNode {
	if (dialog === null) {
		return null;
	}
	switch (dialog.kind) {
		case "create":
			return (
				<NameDialog
					title={t.createTitle}
					initial=""
					confirmLabel={t.create}
					onClose={onClose}
					t={t}
					onConfirm={(name) => {
						const id = newId();
						store.update((state) => {
							const created = createFolder(state, id, name, dialog.parentId);
							return dialog.assign === undefined
								? created
								: assignWorkspace(created, dialog.assign, id);
						});
						onClose();
					}}
				/>
			);
		case "rename":
			return (
				<NameDialog
					title={t.renameTitle}
					initial={dialog.folder.name}
					confirmLabel={t.save}
					onClose={onClose}
					t={t}
					onConfirm={(name) => {
						store.update((state) =>
							renameFolder(state, dialog.folder.id, name),
						);
						onClose();
					}}
				/>
			);
		case "icon":
			return (
				<IconPicker
					title={t.iconTitle}
					value={dialog.folder.icon ?? ""}
					onClose={onClose}
					t={t}
					newId={newId}
					onAddCustom={addCustom}
					onRemoveCustom={removeCustom}
					onConfirm={(icon) => {
						store.update((state) =>
							setFolderIcon(state, dialog.folder.id, icon),
						);
						onClose();
					}}
				/>
			);
		case "workspaceIcon":
			return (
				<IconPicker
					title={t.workspaceIconTitle(dialog.title)}
					value={store.getSnapshot().icons?.[dialog.workspaceId] ?? ""}
					onClose={onClose}
					t={t}
					newId={newId}
					onAddCustom={addCustom}
					onRemoveCustom={removeCustom}
					onConfirm={(icon) => {
						store.update((state) =>
							setWorkspaceIcon(state, dialog.workspaceId, icon),
						);
						onClose();
					}}
				/>
			);
		case "delete":
			return (
				<Modal
					open
					onClose={onClose}
					title={t.deleteTitle}
					closeLabel={t.close}
					footer={
						<>
							<Button
								variant="outline"
								className="dwf-modalAction"
								onClick={onClose}
							>
								{t.cancel}
							</Button>
							<Button
								variant="primary"
								className="dwf-modalAction"
								onClick={() => {
									store.update((state) =>
										deleteFolder(state, dialog.folder.id),
									);
									onClose();
								}}
							>
								{t.delete}
							</Button>
						</>
					}
				>
					<p className="dwf-modalText">{t.deleteBody(dialog.folder.name)}</p>
				</Modal>
			);
	}
}
