import * as vscode from 'vscode';
import { EdtTreeProvider } from './edtTreeProvider';

const refreshDelayMs = 300;

export function activate(context: vscode.ExtensionContext): void {
	const treeProvider = new EdtTreeProvider(context.asAbsolutePath('assets'));
	let refreshTimer: ReturnType<typeof setTimeout> | undefined;
	const scheduleRefresh = (): void => {
		clearTimeout(refreshTimer);
		refreshTimer = setTimeout(() => treeProvider.refresh(), refreshDelayMs);
	};

	context.subscriptions.push(
		treeProvider,
		{ dispose: () => clearTimeout(refreshTimer) },
		vscode.window.createTreeView('edtExplorer', {
			treeDataProvider: treeProvider,
			showCollapseAll: true,
		}),
		vscode.commands.registerCommand('vscode-extencion.refresh', () => treeProvider.refresh()),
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
