import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import {
	categoryLabels,
	groupedMetadataTypeSet,
	groupedMetadataTypes,
	ignoredDirectoryNames,
	metadataCollectionLabels,
	metadataCollectionTags,
	metadataCollectionTypes,
	metadataIconFiles,
	topLevelMetadataOrder,
} from './edtTreeData';
import type { EdtProject, EdtTreeNode, MetadataInfo, MetadataItem } from './edtTreeTypes';

function isDirectory(targetPath: string): boolean {
	try {
		return fs.statSync(targetPath).isDirectory();
	} catch {
		return false;
	}
}

function readDirectory(directoryPath: string): fs.Dirent[] {
	try {
		return fs.readdirSync(directoryPath, { withFileTypes: true });
	} catch {
		return [];
	}
}

async function isDirectoryAsync(targetPath: string): Promise<boolean> {
	try {
		return (await fs.promises.stat(targetPath)).isDirectory();
	} catch {
		return false;
	}
}

async function pathExists(targetPath: string): Promise<boolean> {
	return fs.promises.access(targetPath).then(() => true, () => false);
}

async function isEdtProject(targetPath: string): Promise<boolean> {
	return await isDirectoryAsync(targetPath) &&
		await pathExists(path.join(targetPath, '.project')) &&
		await isDirectoryAsync(path.join(targetPath, 'src'));
}

async function readProjectName(projectPath: string): Promise<string> {
	try {
		const descriptor = await fs.promises.readFile(path.join(projectPath, '.project'), 'utf8');
		const name = /<name>\s*([^<]+?)\s*<\/name>/i.exec(descriptor)?.[1];
		return name ? decodeXmlEntities(name) : path.basename(projectPath);
	} catch {
		return path.basename(projectPath);
	}
}

function decodeXmlEntities(value: string): string {
	return value
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, '\'')
		.replace(/&amp;/g, '&');
}

export async function discoverEdtProjects(workspacePaths: readonly string[], maxDepth = 4): Promise<EdtProject[]> {
	const projects = new Map<string, EdtProject>();

	const visit = async (directoryPath: string, depth: number): Promise<void> => {
		if (await isEdtProject(directoryPath)) {
			const normalizedPath = path.resolve(directoryPath);
			const key = process.platform === 'win32' ? normalizedPath.toLowerCase() : normalizedPath;
			projects.set(key, { path: normalizedPath, name: await readProjectName(normalizedPath) });
			return;
		}

		if (depth === 0 || !await isDirectoryAsync(directoryPath)) {
			return;
		}

		const entries = await fs.promises.readdir(directoryPath, { withFileTypes: true }).catch(() => []);
		for (const entry of entries) {
			if (entry.isDirectory() && !ignoredDirectoryNames.has(entry.name)) {
				await visit(path.join(directoryPath, entry.name), depth - 1);
			}
		}
	};

	for (const workspacePath of workspacePaths) {
		await visit(workspacePath, maxDepth);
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

function isHiddenTreeFile(name: string): boolean {
	return path.extname(name).toLowerCase() === '.lstr';
}

const moduleFileNames = new Set(['module.bsl', 'managermodule.bsl', 'objectmodule.bsl']);

function findMetadataFile(directoryPath: string): string | undefined {
	const entry = readDirectory(directoryPath)
		.find(child => child.isFile() && path.extname(child.name).toLowerCase() === '.mdo');
	return entry ? path.join(directoryPath, entry.name) : undefined;
}

function metadataCollectionNames(contents: string, metadataType: string): string[] {
	const tag = metadataCollectionTags[metadataType];
	if (!tag) {
		return [];
	}

	const collectionPattern = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}\\s*>`, 'gi');
	const names: string[] = [];
	let collection: RegExpExecArray | null;
	while ((collection = collectionPattern.exec(contents)) !== null) {
		const name = /<name\b[^>]*>([\s\S]*?)<\/name\s*>/i.exec(collection[1])?.[1]?.trim();
		if (name) {
			names.push(decodeXmlEntities(name));
		}
	}
	return names;
}

function readMetadataCollectionItems(source: string, metadataType: string): MetadataItem[] {
	let contents = source;
	if (metadataType === 'Attributes') {
		contents = contents.replace(/<tabularSections\b[^>]*>[\s\S]*?<\/tabularSections\s*>/gi, '');
	}

	if (metadataType !== 'TabularSections') {
		return metadataCollectionNames(contents, metadataType).map(name => ({ name }));
	}

	const sections = /<tabularSections\b[^>]*>([\s\S]*?)<\/tabularSections\s*>/gi;
	const items: MetadataItem[] = [];
	let section: RegExpExecArray | null;
	while ((section = sections.exec(contents)) !== null) {
		const name = /<name\b[^>]*>([\s\S]*?)<\/name\s*>/i.exec(section[1])?.[1]?.trim();
		if (name) {
			items.push({
				name: decodeXmlEntities(name),
				children: metadataCollectionNames(section[1], 'Attributes'),
			});
		}
	}
	return items;
}

function parseMetadataInfo(metadataFile: string): MetadataInfo {
	const fallbackName = path.basename(metadataFile, path.extname(metadataFile));
	let contents: string;
	try {
		contents = fs.readFileSync(metadataFile, 'utf8');
	} catch {
		return { name: fallbackName, collections: [] };
	}

	const name = /<name>\s*([^<]+?)\s*<\/name>/i.exec(contents)?.[1];
	return {
		name: name ? decodeXmlEntities(name) : fallbackName,
		collections: metadataCollectionTypes.map(metadataType => ({
			metadataType,
			items: readMetadataCollectionItems(contents, metadataType),
		})),
	};
}

export class EdtTreeProvider implements vscode.TreeDataProvider<EdtTreeNode> {
	private readonly changeEmitter = new vscode.EventEmitter<EdtTreeNode | undefined>();
	private readonly metadataInfoCache = new Map<string, MetadataInfo>();
	private query = '';
	private generation = 0;
	private snapshot?: Promise<{ roots: EdtTreeNode[]; children: Map<EdtTreeNode, EdtTreeNode[]> }>;
	private filteredChildren = new Map<EdtTreeNode, EdtTreeNode[]>();
	readonly onDidChangeTreeData = this.changeEmitter.event;

	constructor(private readonly assetsPath: string, private readonly onSearchResult?: (query: string, count?: number) => void) {}

	get filter(): string { return this.query; }

	setFilter(value: string): void {
		this.query = value.trim();
		this.generation++;
		this.filteredChildren.clear();
		this.onSearchResult?.(this.query);
		this.changeEmitter.fire(undefined);
	}

	refresh(): void {
		this.metadataInfoCache.clear();
		this.snapshot = undefined;
		this.generation++;
		this.filteredChildren.clear();
		this.onSearchResult?.(this.query);
		this.changeEmitter.fire(undefined);
	}

	private readMetadataInfo(metadataFile: string): MetadataInfo {
		let info = this.metadataInfoCache.get(metadataFile);
		if (!info) {
			info = parseMetadataInfo(metadataFile);
			this.metadataInfoCache.set(metadataFile, info);
		}
		return info;
	}

	dispose(): void {
		this.changeEmitter.dispose();
	}

	getTreeItem(node: EdtTreeNode): vscode.TreeItem {
		const { None, Collapsed, Expanded } = vscode.TreeItemCollapsibleState;
		const collapsibleState = this.query
			? (this.filteredChildren.get(node)?.length ? Expanded : None)
			: (this.hasChildren(node) ? Collapsed : None);
		const item = new vscode.TreeItem(node.label, collapsibleState);
		// VS Code remembers manual collapse by ID. Give search branches a new
		// identity on each update so their Expanded default applies again.
		const id = `${node.kind}:${node.path}`;
		item.id = collapsibleState === Expanded ? `search:${this.generation}:${id}` : id;
		item.contextValue = `edt${node.kind[0].toUpperCase()}${node.kind.slice(1)}`;
		item.tooltip = node.tooltip ?? node.path;

		switch (node.kind) {
			case 'project':
				item.iconPath = new vscode.ThemeIcon('project');
				break;
			case 'group':
				item.iconPath = this.metadataIcon('Common') ?? new vscode.ThemeIcon('folder');
				break;
			case 'category':
				item.iconPath = this.metadataIcon(node.metadataType) ?? new vscode.ThemeIcon('symbol-namespace');
				break;
			case 'object':
				item.iconPath = this.metadataIcon(node.metadataType) ?? new vscode.ThemeIcon('symbol-class');
				if (node.metadataFile) {
					item.command = {
						command: 'vscode.open',
						title: 'Open metadata',
						arguments: [vscode.Uri.file(node.metadataFile)],
					};
				}
				break;
			case 'metadataCollection':
				item.iconPath = this.metadataIcon(node.metadataType) ?? new vscode.ThemeIcon('symbol-namespace');
				break;
			case 'metadataProperty':
				item.iconPath = this.metadataIcon(node.metadataType) ?? new vscode.ThemeIcon('symbol-field');
				if (node.metadataFile) {
					item.command = {
						command: 'vscode.open',
						title: 'Open metadata',
						arguments: [vscode.Uri.file(node.metadataFile)],
					};
				}
				break;
			case 'directory':
				item.iconPath = this.metadataIcon(node.metadataType) ?? new vscode.ThemeIcon('folder');
				break;
			case 'file':
				if (path.extname(node.path).toLowerCase() === '.form') {
					item.iconPath = vscode.Uri.file(path.join(this.assetsPath, 'form.svg'));
				} else if (moduleFileNames.has(path.basename(node.path).toLowerCase())) {
					item.iconPath = vscode.Uri.file(path.join(this.assetsPath, 'metadata-common-templates.svg'));
				} else {
					item.iconPath = new vscode.ThemeIcon('file');
				}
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

	private metadataIcon(metadataType?: string): vscode.Uri | undefined {
		const iconFile = metadataType ? metadataIconFiles[metadataType] : undefined;
		return iconFile ? vscode.Uri.file(path.join(this.assetsPath, iconFile)) : undefined;
	}

	getChildren(): Promise<EdtTreeNode[]>;
	getChildren(node: EdtTreeNode): EdtTreeNode[];
	getChildren(node?: EdtTreeNode): EdtTreeNode[] | Promise<EdtTreeNode[]> {
		if (this.query) {
			return node ? this.filteredChildren.get(node) ?? [] : this.getFilteredRoots();
		}
		if (!node) {
			return this.getUnfilteredRoots();
		}

		return this.getUnfilteredChildren(node);
	}

	private async getUnfilteredRoots(): Promise<EdtTreeNode[]> {
		const generation = this.generation;
		const roots = await this.getProjectNodes();
		return generation === this.generation ? roots : this.getChildren();
	}

	private getUnfilteredChildren(node: EdtTreeNode): EdtTreeNode[] {
		switch (node.kind) {
			case 'project':
				return this.getCategoryNodes(node);
			case 'group':
				return this.getGroupedCategoryNodes(node.path, node.projectPath);
			case 'category':
				return this.getObjectNodes(node);
			case 'object':
				return this.getObjectChildren(node);
			case 'metadataCollection':
				return (node.metadataItems ?? []).map(metadataItem => ({
					kind: 'metadataProperty',
					label: metadataItem.name,
					path: `${node.path}#${metadataItem.name}`,
					metadataFile: node.metadataFile,
					metadataType: node.metadataType,
					metadataItems: metadataItem.children?.map(name => ({ name })),
				}));
			case 'directory':
				return node.isDirectory ? this.getFileNodes(node.path) : [];
			case 'metadataProperty':
				return (node.metadataItems ?? []).map(metadataItem => ({
					kind: 'metadataProperty',
					label: metadataItem.name,
					path: `${node.path}#${metadataItem.name}`,
					metadataFile: node.metadataFile,
					metadataType: node.metadataType === 'TabularSections' ? 'Attributes' : node.metadataType,
				}));
			case 'file':
				return [];
		}
	}

	private async buildSnapshot(): Promise<{ roots: EdtTreeNode[]; children: Map<EdtTreeNode, EdtTreeNode[]> }> {
		const roots = await this.getProjectNodes();
		const children = new Map<EdtTreeNode, EdtTreeNode[]>();
		const pending = [...roots];
		for (let index = 0; index < pending.length; index++) {
			const node = pending[index];
			const descendants = this.getUnfilteredChildren(node);
			children.set(node, descendants);
			pending.push(...descendants);
			if (index % 100 === 0) {
				await new Promise<void>(resolve => setTimeout(resolve, 0));
			}
		}
		return { roots, children };
	}

	private async getFilteredRoots(): Promise<EdtTreeNode[]> {
		const generation = this.generation;
		const query = this.query.toLowerCase();
		const snapshot = await (this.snapshot ??= this.buildSnapshot());
		if (generation !== this.generation) {
			return this.getChildren();
		}
		const filtered = new Map<EdtTreeNode, EdtTreeNode[]>();
		const matches = (node: EdtTreeNode): boolean => {
			const children = (snapshot.children.get(node) ?? []).filter(matches);
			filtered.set(node, children);
			return node.label.toLowerCase().includes(query) || children.length > 0;
		};
		const roots = snapshot.roots.filter(matches);
		this.filteredChildren = filtered;
		this.onSearchResult?.(this.query, roots.length);
		return roots;
	}

	private getObjectChildren(object: EdtTreeNode): EdtTreeNode[] {
		const collections = object.metadataFile
			? this.getMetadataCollectionNodes(object.metadataFile)
			: [];
		const representedTypes = new Set(collections.map(collection => collection.metadataType));
		const files = object.isDirectory ? this.getFileNodes(object.path, object.metadataFile) : [];
		return [
			...collections,
			...files.filter(node => !(node.kind === 'directory' && representedTypes.has(path.basename(node.path)))),
		];
	}

	private getMetadataCollectionNodes(metadataFile: string): EdtTreeNode[] {
		return this.readMetadataInfo(metadataFile).collections.flatMap(({ metadataType, items: metadataItems }) => {
			return metadataItems.length > 0
				? [{
					kind: 'metadataCollection',
					label: metadataCollectionLabels[metadataType],
					path: `${metadataFile}#${metadataType}`,
					metadataFile,
					metadataType,
					metadataItems,
				}]
				: [];
		});
	}

	private async getProjectNodes(): Promise<EdtTreeNode[]> {
		const workspacePaths = vscode.workspace.workspaceFolders?.map(folder => folder.uri.fsPath) ?? [];
		const projects = await discoverEdtProjects(workspacePaths);
		return projects.map(project => ({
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

		const entries = readDirectory(sourcePath)
			.filter(entry => entry.isDirectory())
			.sort((left, right) => left.name.localeCompare(right.name));

		const groupedEntries = new Set(entries
			.filter(entry => groupedMetadataTypeSet.has(entry.name))
			.map(entry => entry.name));
		const nodes = entries
			.filter(entry => !groupedMetadataTypeSet.has(entry.name))
			.map(entry => this.categoryNode(sourcePath, project.path, entry));

		if (groupedEntries.size > 0) {
			nodes.push({
				kind: 'group',
				label: 'Общие',
				path: sourcePath,
				projectPath: project.path,
				metadataType: 'Common',
				tooltip: 'Общие метаданные',
			});
		}

		return nodes.sort((left, right) => {
			const leftOrder = left.metadataType === 'Configuration'
				? -1
				: topLevelMetadataOrder.get(left.kind === 'group' ? 'group' : left.metadataType ?? '') ?? topLevelMetadataOrder.size;
			const rightOrder = right.metadataType === 'Configuration'
				? -1
				: topLevelMetadataOrder.get(right.kind === 'group' ? 'group' : right.metadataType ?? '') ?? topLevelMetadataOrder.size;
			if (leftOrder !== rightOrder) {
				return leftOrder - rightOrder;
			}
			return left.label.localeCompare(right.label, 'ru', { sensitivity: 'base' });
		});
	}

	private getGroupedCategoryNodes(sourcePath: string, projectPath?: string): EdtTreeNode[] {
		const entries = new Map(readDirectory(sourcePath)
			.filter(entry => entry.isDirectory())
			.map(entry => [entry.name, entry]));

		return groupedMetadataTypes.flatMap(metadataType => {
			const entry = entries.get(metadataType);
			return entry ? [this.categoryNode(sourcePath, projectPath, entry)] : [];
		});
	}

	private categoryNode(sourcePath: string, projectPath: string | undefined, entry: fs.Dirent): EdtTreeNode {
		return {
			kind: 'category',
			label: getCategoryLabel(entry.name),
			path: path.join(sourcePath, entry.name),
			projectPath,
			metadataType: entry.name,
			tooltip: entry.name,
		};
	}

	private getObjectNodes(category: EdtTreeNode): EdtTreeNode[] {
		const entries = readDirectory(category.path).sort(sortEntries);
		const nodes: EdtTreeNode[] = [];

		for (const entry of entries) {
			const entryPath = path.join(category.path, entry.name);
			if (entry.isDirectory()) {
				const metadataFile = findMetadataFile(entryPath);
				nodes.push({
					kind: 'object',
					label: entry.name,
					path: entryPath,
					projectPath: category.projectPath,
					isDirectory: true,
					metadataFile,
					metadataType: category.metadataType,
				});
			} else if (entry.isFile() && path.extname(entry.name).toLowerCase() === '.mdo') {
				nodes.push({
					kind: 'object',
					label: this.readMetadataInfo(entryPath).name,
					path: entryPath,
					projectPath: category.projectPath,
					metadataFile: entryPath,
					metadataType: category.metadataType,
				});
			}
		}

		return nodes;
	}

	private getFileNodes(directoryPath: string, metadataFile?: string): EdtTreeNode[] {
		const isFormsDirectory = path.basename(directoryPath) === 'Forms';
		const metadataCollectionType = metadataCollectionTypes.includes(path.basename(directoryPath))
			? path.basename(directoryPath)
			: undefined;
		const nodes: EdtTreeNode[] = [];

		for (const entry of readDirectory(directoryPath)
			.filter(entry => entry.isDirectory() || (entry.isFile() && !isHiddenTreeFile(entry.name)))
			.sort(sortEntries)) {
			const entryPath = path.join(directoryPath, entry.name);
			if (entryPath === metadataFile) {
				continue;
			}
			if (metadataCollectionType && entry.isFile() && path.extname(entry.name).toLowerCase() === '.mdo') {
				nodes.push({
					kind: 'object',
					label: this.readMetadataInfo(entryPath).name,
					path: entryPath,
					metadataFile: entryPath,
					metadataType: metadataCollectionType,
				});
				continue;
			}
			if (metadataCollectionType && entry.isDirectory()) {
				const childMetadataFile = findMetadataFile(entryPath);
				if (childMetadataFile) {
					nodes.push({
						kind: 'object',
						label: this.readMetadataInfo(childMetadataFile).name,
						path: entryPath,
						isDirectory: true,
						metadataFile: childMetadataFile,
						metadataType: metadataCollectionType,
					});
					continue;
				}
			}
			nodes.push({
				kind: entry.isDirectory() ? 'directory' : 'file',
				label: metadataCollectionLabels[entry.name] ?? entry.name,
				path: entryPath,
				isDirectory: entry.isDirectory(),
				metadataType: entry.isDirectory()
					? isFormsDirectory ? 'Forms' : entry.name
					: undefined,
			});
		}

		return nodes;
	}

	private hasChildren(node: EdtTreeNode): boolean {
		switch (node.kind) {
			case 'project':
				return readDirectory(path.join(node.path, 'src')).some(entry => entry.isDirectory());
			case 'group':
				return this.getGroupedCategoryNodes(node.path, node.projectPath).length > 0;
			case 'category':
				return readDirectory(node.path)
					.some(entry => entry.isDirectory() || (entry.isFile() && path.extname(entry.name).toLowerCase() === '.mdo'));
			case 'object':
				return this.getObjectChildren(node).length > 0;
			case 'metadataCollection':
				return (node.metadataItems?.length ?? 0) > 0;
			case 'metadataProperty':
				return (node.metadataItems?.length ?? 0) > 0;
			case 'directory':
				return node.isDirectory === true &&
					readDirectory(node.path)
						.some(entry => entry.isDirectory() || (entry.isFile() && !isHiddenTreeFile(entry.name)));
			case 'file':
				return false;
		}
	}
}
