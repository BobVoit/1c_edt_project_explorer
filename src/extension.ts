import * as vscode from 'vscode';
import { EdtTreeProvider } from './edtTreeProvider';

export function activate(context: vscode.ExtensionContext): void {
	const treeProvider = new EdtTreeProvider(context.asAbsolutePath('assets'));
	context.subscriptions.push(
		treeProvider,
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
		vscode.workspace.onDidChangeWorkspaceFolders(() => treeProvider.refresh()),
	);

	for (const pattern of ['**/.project', '**/src/**/*.mdo']) {
		const watcher = vscode.workspace.createFileSystemWatcher(pattern);
		watcher.onDidCreate(() => treeProvider.refresh());
		watcher.onDidDelete(() => treeProvider.refresh());
		watcher.onDidChange(() => treeProvider.refresh());
		context.subscriptions.push(watcher);
	}
}
