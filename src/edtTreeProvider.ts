import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';

const categoryLabels: Record<string, string> = {
	Configuration: 'Конфигурация',
	AccumulationRegisters: 'Регистры накопления',
	AccountingRegisters: 'Регистры бухгалтерии',
	BusinessProcesses: 'Бизнес-процессы',
	CalculationRegisters: 'Регистры расчета',
	Catalogs: 'Справочники',
	ChartsOfAccounts: 'Планы счетов',
	ChartsOfCharacteristicTypes: 'Планы видов характеристик',
	ChartsOfCalculationTypes: 'Планы видов расчета',
	CommonAttributes: 'Общие реквизиты',
	CommonCommands: 'Общие команды',
	CommonForms: 'Общие формы',
	CommonModules: 'Общие модули',
	CommonPictures: 'Общие картинки',
	CommonTemplates: 'Общие макеты',
	CommandGroups: 'Группы команд',
	Constants: 'Константы',
	DataProcessors: 'Обработки',
	DefinedTypes: 'Определяемые типы',
	DocumentJournals: 'Журналы документов',
	Documents: 'Документы',
	Enums: 'Перечисления',
	EventSubscriptions: 'Подписки на события',
	ExchangePlans: 'Планы обмена',
	FilterCriteria: 'Критерии отбора',
	FunctionalOptions: 'Функциональные опции',
	FunctionalOptionsParameters: 'Параметры функциональных опций',
	HTTPServices: 'HTTP-сервисы',
	InformationRegisters: 'Регистры сведений',
	Roles: 'Роли',
	ScheduledJobs: 'Регламентные задания',
	SessionParameters: 'Параметры сеанса',
	SettingsStorages: 'Хранилища настроек',
	Subsystems: 'Подсистемы',
	WebServices: 'Веб-сервисы',
	XDTOPackages: 'Пакеты XDTO',
};

const ignoredDirectoryNames = new Set([
	'.git',
	'.vscode',
	'.vscode-test',
	'node_modules',
]);

export interface EdtProject {
	readonly path: string;
	readonly name: string;
}

type NodeKind = 'project' | 'category' | 'object' | 'directory' | 'file';

interface EdtTreeNode {
	readonly kind: NodeKind;
	readonly label: string;
	readonly path: string;
	readonly projectPath?: string;
	readonly isDirectory?: boolean;
	readonly metadataFile?: string;
	readonly tooltip?: string;
}

function isDirectory(targetPath: string): boolean {
	try {
		return fs.statSync(targetPath).isDirectory();
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
			return false;
		}
		throw error;
	}
}

function isEdtProject(targetPath: string): boolean {
	return isDirectory(targetPath) &&
		fs.existsSync(path.join(targetPath, '.project')) &&
		isDirectory(path.join(targetPath, 'src'));
}

function readProjectName(projectPath: string): string {
	const descriptor = fs.readFileSync(path.join(projectPath, '.project'), 'utf8');
	const name = /<name>\s*([^<]+?)\s*<\/name>/i.exec(descriptor)?.[1];
	return name ? decodeXmlEntities(name) : path.basename(projectPath);
}

function decodeXmlEntities(value: string): string {
	return value
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, '\'')
		.replace(/&amp;/g, '&');
}

function projectAt(projectPath: string): EdtProject {
	return { path: projectPath, name: readProjectName(projectPath) };
}

export function discoverEdtProjects(workspacePaths: readonly string[], maxDepth = 4): EdtProject[] {
	const projects = new Map<string, EdtProject>();

	const visit = (directoryPath: string, depth: number): void => {
		if (isEdtProject(directoryPath)) {
			const normalizedPath = path.resolve(directoryPath);
			projects.set(normalizedPath.toLowerCase(), projectAt(normalizedPath));
			return;
		}

		if (depth === 0 || !isDirectory(directoryPath)) {
			return;
		}

		for (const entry of fs.readdirSync(directoryPath, { withFileTypes: true })) {
			if (entry.isDirectory() && !ignoredDirectoryNames.has(entry.name)) {
				visit(path.join(directoryPath, entry.name), depth - 1);
			}
		}
	};

	for (const workspacePath of workspacePaths) {
		visit(workspacePath, maxDepth);
	}

	return [...projects.values()].sort((left, right) => left.name.localeCompare(right.name));
}

export function getCategoryLabel(directoryName: string): string {
	return categoryLabels[directoryName] ?? directoryName;
}

function sortEntries(left: fs.Dirent, right: fs.Dirent): number {
	if (left.isDirectory() !== right.isDirectory()) {
		return left.isDirectory() ? -1 : 1;
	}
	return left.name.localeCompare(right.name, 'ru', { sensitivity: 'base' });
}

function metadataName(metadataPath: string): string {
	const contents = fs.readFileSync(metadataPath, 'utf8');
	const name = /<name>\s*([^<]+?)\s*<\/name>/i.exec(contents)?.[1];
	return name ? decodeXmlEntities(name) : path.basename(metadataPath, path.extname(metadataPath));
}

export class EdtTreeProvider implements vscode.TreeDataProvider<EdtTreeNode> {
	private readonly changeEmitter = new vscode.EventEmitter<EdtTreeNode | undefined>();
	readonly onDidChangeTreeData = this.changeEmitter.event;

	refresh(): void {
		this.changeEmitter.fire(undefined);
	}

	dispose(): void {
		this.changeEmitter.dispose();
	}

	getTreeItem(node: EdtTreeNode): vscode.TreeItem {
		const collapsibleState = this.hasChildren(node)
			? vscode.TreeItemCollapsibleState.Collapsed
			: vscode.TreeItemCollapsibleState.None;
		const item = new vscode.TreeItem(node.label, collapsibleState);
		item.id = `${node.kind}:${node.path}`;
		item.contextValue = `edt${node.kind[0].toUpperCase()}${node.kind.slice(1)}`;
		item.tooltip = node.tooltip ?? node.path;

		switch (node.kind) {
			case 'project':
				item.iconPath = new vscode.ThemeIcon('project');
				break;
			case 'category':
				item.iconPath = new vscode.ThemeIcon('symbol-namespace');
				break;
			case 'object':
				item.iconPath = new vscode.ThemeIcon('symbol-class');
				if (node.metadataFile) {
					item.command = {
						command: 'vscode.open',
						title: 'Open metadata',
						arguments: [vscode.Uri.file(node.metadataFile)],
					};
				}
				break;
			case 'directory':
				item.iconPath = new vscode.ThemeIcon('folder');
				break;
			case 'file':
				item.iconPath = new vscode.ThemeIcon('file');
				item.resourceUri = vscode.Uri.file(node.path);
				item.command = {
					command: 'vscode.open',
					title: 'Open file',
					arguments: [vscode.Uri.file(node.path)],
				};
				break;
		}

		return item;
	}

	getChildren(node?: EdtTreeNode): EdtTreeNode[] {
		if (!node) {
			return this.getProjectNodes();
		}

		switch (node.kind) {
			case 'project':
				return this.getCategoryNodes(node);
			case 'category':
				return this.getObjectNodes(node);
			case 'object':
			case 'directory':
				return node.isDirectory ? this.getFileNodes(node.path) : [];
			case 'file':
				return [];
		}
	}

	private getProjectNodes(): EdtTreeNode[] {
		const workspacePaths = vscode.workspace.workspaceFolders?.map(folder => folder.uri.fsPath) ?? [];
		return discoverEdtProjects(workspacePaths).map(project => ({
			kind: 'project',
			label: project.name,
			path: project.path,
			tooltip: project.path,
		}));
	}

	private getCategoryNodes(project: EdtTreeNode): EdtTreeNode[] {
		const sourcePath = path.join(project.path, 'src');
		if (!isDirectory(sourcePath)) {
			return [];
		}

		const entries = fs.readdirSync(sourcePath, { withFileTypes: true })
			.filter(entry => entry.isDirectory())
			.sort((left, right) => {
				if (left.name === 'Configuration') {
					return -1;
				}
				if (right.name === 'Configuration') {
					return 1;
				}
				return getCategoryLabel(left.name).localeCompare(getCategoryLabel(right.name), 'ru', { sensitivity: 'base' });
			});

		return entries.map(entry => ({
			kind: 'category',
			label: getCategoryLabel(entry.name),
			path: path.join(sourcePath, entry.name),
			projectPath: project.path,
			tooltip: entry.name,
		}));
	}

	private getObjectNodes(category: EdtTreeNode): EdtTreeNode[] {
		const entries = fs.readdirSync(category.path, { withFileTypes: true }).sort(sortEntries);
		const nodes: EdtTreeNode[] = [];

		for (const entry of entries) {
			const entryPath = path.join(category.path, entry.name);
			if (entry.isDirectory()) {
				const metadata = fs.readdirSync(entryPath, { withFileTypes: true })
					.find(child => child.isFile() && path.extname(child.name).toLowerCase() === '.mdo');
				nodes.push({
					kind: 'object',
					label: entry.name,
					path: entryPath,
					projectPath: category.projectPath,
					isDirectory: true,
					metadataFile: metadata ? path.join(entryPath, metadata.name) : undefined,
				});
			} else if (entry.isFile() && path.extname(entry.name).toLowerCase() === '.mdo') {
				nodes.push({
					kind: 'object',
					label: metadataName(entryPath),
					path: entryPath,
					projectPath: category.projectPath,
					metadataFile: entryPath,
				});
			}
		}

		return nodes;
	}

	private getFileNodes(directoryPath: string): EdtTreeNode[] {
		return fs.readdirSync(directoryPath, { withFileTypes: true })
			.filter(entry => entry.isDirectory() || entry.isFile())
			.sort(sortEntries)
			.map(entry => {
				const entryPath = path.join(directoryPath, entry.name);
				return {
					kind: entry.isDirectory() ? 'directory' : 'file',
					label: entry.name,
					path: entryPath,
					isDirectory: entry.isDirectory(),
				};
			});
	}

	private hasChildren(node: EdtTreeNode): boolean {
		switch (node.kind) {
			case 'project':
				return isDirectory(path.join(node.path, 'src')) &&
					fs.readdirSync(path.join(node.path, 'src'), { withFileTypes: true }).some(entry => entry.isDirectory());
			case 'category':
				return fs.readdirSync(node.path, { withFileTypes: true })
					.some(entry => entry.isDirectory() || (entry.isFile() && path.extname(entry.name).toLowerCase() === '.mdo'));
			case 'object':
			case 'directory':
				return node.isDirectory === true &&
					fs.readdirSync(node.path, { withFileTypes: true }).some(entry => entry.isDirectory() || entry.isFile());
			case 'file':
				return false;
		}
	}
}
