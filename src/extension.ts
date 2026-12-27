import * as vscode from 'vscode';
import { EdtTreeProvider } from './edtTreeProvider';

const refreshDelayMs = 300;

export function activate(context: vscode.ExtensionContext): void {
	let tree: vscode.TreeView<import('./edtTreeTypes').EdtTreeNode>;
	const treeProvider = new EdtTreeProvider(context.asAbsolutePath('assets'), (query, count) => {
		tree.description = query ? `Поиск: ${query}` : undefined;
		tree.message = query ? (count === 0 ? 'Совпадений не найдено' : `Поиск: ${query}`) : undefined;
		void vscode.commands.executeCommand('setContext', 'edtExplorer.hasFilter', !!query);
	});
	tree = vscode.window.createTreeView('edtExplorer', {
		treeDataProvider: treeProvider,
		showCollapseAll: true,
	});
	let refreshTimer: ReturnType<typeof setTimeout> | undefined;
	const scheduleRefresh = (): void => {
		clearTimeout(refreshTimer);
		refreshTimer = setTimeout(() => treeProvider.refresh(), refreshDelayMs);
	};

	context.subscriptions.push(
		treeProvider,
		{ dispose: () => clearTimeout(refreshTimer) },
		tree,
		vscode.commands.registerCommand('vscode-extencion.refresh', () => treeProvider.refresh()),
		vscode.commands.registerCommand('vscode-extencion.search', () => {
			const previous = treeProvider.filter;
			const input = vscode.window.createInputBox();
			input.title = 'Поиск в 1C: EDT';
			input.placeholder = 'Имя узла';
			input.value = previous;
			let accepted = false;
			input.onDidChangeValue(value => treeProvider.setFilter(value));
			input.onDidAccept(() => { accepted = true; input.hide(); });
			input.onDidHide(() => {
				if (!accepted) {
					treeProvider.setFilter(previous);
				}
				input.dispose();
			});
			input.show();
		}),
		vscode.commands.registerCommand('vscode-extencion.clearSearch', () => treeProvider.setFilter('')),
		vscode.commands.registerCommand('vscode-extencion.reveal', (node: { path?: string } | undefined) => {
			if (node?.path) {
				return vscode.commands.executeCommand('revealInExplorer', vscode.Uri.file(node.path));
			}
			return undefined;
		}),
		vscode.workspace.onDidChangeWorkspaceFolders(scheduleRefresh),
	);

	for (const pattern of ['**/.project', '**/src/**']) {
		const watcher = vscode.workspace.createFileSystemWatcher(pattern);
		watcher.onDidCreate(scheduleRefresh);
		watcher.onDidDelete(scheduleRefresh);
		watcher.onDidChange(scheduleRefresh);
		context.subscriptions.push(watcher);
	}
}
