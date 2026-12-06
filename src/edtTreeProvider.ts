import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';

const categoryLabels: Record<string, string> = {
	Configuration: 'Конфигурация',
	AccumulationRegisters: 'Регистры накопления',
	AccountingRegisters: 'Регистры бухгалтерии',
	BusinessProcesses: 'Бизнес-процессы',
	Bots: 'Боты',
	CalculationRegisters: 'Регистры расчёта',
	Catalogs: 'Справочники',
	ChartsOfAccounts: 'Планы счетов',
	ChartsOfCharacteristicTypes: 'Планы видов характеристик',
	ChartsOfCalculationTypes: 'Планы видов расчёта',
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
	ExternalDataSources: 'Внешние источники данных',
	FilterCriteria: 'Критерии отбора',
	FunctionalOptions: 'Функциональные опции',
	FunctionalOptionsParameters: 'Параметры функциональных опций',
	Help: 'Справочная информация',
	HTTPServices: 'HTTP-сервисы',
	InformationRegisters: 'Регистры сведений',
	IntegrationServices: 'Сервисы интеграции',
	Languages: 'Языки',
	PaletteColors: 'Цвета палитры',
	Roles: 'Роли',
	Reports: 'Отчёты',
	ScheduledJobs: 'Регламентные задания',
	SessionParameters: 'Параметры сеанса',
	SettingsStorages: 'Хранилища настроек',
	StyleItems: 'Элементы стиля',
	Styles: 'Стили',
	Subsystems: 'Подсистемы',
	Tasks: 'Задачи',
	WebServices: 'Web-сервисы',
	WebSocketClients: 'WebSocket-клиенты',
	WSReferences: 'WS-ссылки',
	XDTOPackages: 'XDTO-пакеты',
};

const groupedMetadataTypes = [
	'Subsystems',
	'CommonModules',
	'SessionParameters',
	'Roles',
	'CommonAttributes',
	'ExchangePlans',
	'FilterCriteria',
	'EventSubscriptions',
	'ScheduledJobs',
	'Bots',
	'FunctionalOptions',
	'FunctionalOptionsParameters',
	'DefinedTypes',
	'SettingsStorages',
	'CommonCommands',
	'CommandGroups',
	'CommonForms',
	'CommonTemplates',
	'CommonPictures',
	'XDTOPackages',
	'WebServices',
	'HTTPServices',
	'WSReferences',
	'WebSocketClients',
	'IntegrationServices',
	'PaletteColors',
	'StyleItems',
	'Styles',
	'Languages',
];
const groupedMetadataTypeSet = new Set(groupedMetadataTypes);

const topLevelMetadataOrder = new Map([
	['group', 0],
	['Constants', 1],
	['Catalogs', 2],
	['Documents', 3],
	['DocumentJournals', 4],
	['Enums', 5],
	['Reports', 6],
	['DataProcessors', 7],
	['ChartsOfCharacteristicTypes', 8],
	['ChartsOfAccounts', 9],
	['ChartsOfCalculationTypes', 10],
	['InformationRegisters', 11],
	['AccumulationRegisters', 12],
	['AccountingRegisters', 13],
	['CalculationRegisters', 14],
	['BusinessProcesses', 15],
	['Tasks', 16],
	['ExternalDataSources', 17],
]);

const metadataIconFiles: Record<string, string> = {
	Configuration: 'МетаданныеКонфигурация.svg',
	AccumulationRegisters: 'МетаданныеРегистрыНакопления.png',
	AccountingRegisters: 'МетаданныеРегистрыБухгалтерии.svg',
	AccountingFlags: 'МетаданныеПризнакиУчета.svg',
	AccountingFlagSubconto: 'МетаданныеПризнакиУчетаСубконто.svg',
	AddressingAttributes: 'МетаданныеРеквизитыАдресации.svg',
	Attributes: 'МетаданныеРеквизиты.svg',
	Bots: 'МетаданныеБоты.svg',
	BusinessProcesses: 'МетаданныеБизнесПроцессы.svg',
	CalculationRegisters: 'МетаданныеРегистрыРасчета.svg',
	Catalogs: 'МетаданныеСправочники.svg',
	ChartsOfAccounts: 'МетаданныеПланыСчетов.svg',
	ChartsOfCalculationTypes: 'МетаданныеПланыВидовРасчета.svg',
	ChartsOfCharacteristicTypes: 'МетаданныеПланыВидовХарактеристик.svg',
	CommandGroups: 'МетаданныеГруппыКоманд.svg',
	Commands: 'МетаданныеКоманды.svg',
	Common: 'МетаданныеОбщие.svg',
	CommonAttributes: 'МетаданныеОбщиеРеквизиты.svg',
	CommonCommands: 'МетаданныеОбщиеКоманды.svg',
	CommonForms: 'МетаданныеОбщиеФормы.svg',
	CommonModules: 'МетаданныеОбщиеМодули.svg',
	CommonPictures: 'МетаданныеОбщиеКартинки.svg',
	CommonTemplates: 'МетаданныеОбщиеМакеты.svg',
	Constants: 'МетаданныеКонстанты.svg',
	DataProcessors: 'МетаданныеОбработки.svg',
	DefinedType: 'МетаданныеОпределяемыйТип.svg',
	DefinedTypes: 'МетаданныеОпределяемыеТипы.svg',
	Dimensions: 'МетаданныеИзмерения.svg',
	DocumentJournals: 'МетаданныеЖурналыДокументов.svg',
	Documents: 'МетаданныеДокументы.svg',
	Enums: 'МетаданныеПеречисления.svg',
	EnumerationValue: 'МетаданныеЗначениеПеречисления.svg',
	EventSubscriptions: 'МетаданныеПодпискиНаСобытия.svg',
	ExchangePlans: 'МетаданныеПланыОбмена.svg',
	ExternalDataSources: 'МетаданныеВнешниеИсточникиДанных.svg',
	ExternalDataSourceCubes: 'МетаданныеВнешниеИсточникиКубы.svg',
	ExternalDataSourceFunctions: 'МетаданныеВнешниеИсточникиФункции.svg',
	ExternalDataSourceTables: 'МетаданныеВнешниеИсточникиТаблицы.svg',
	ExternalDataSourceTableDimensions: 'МетаданныеВнешниеИсточникиТаблицыИзмерений.png',
	FilterCriteria: 'МетаданныеКритерииОтбора.svg',
	Forms: 'МетаданныеФормы.svg',
	FunctionalOptions: 'МетаданныеФункциональныеОпции.svg',
	FunctionalOptionsParameters: 'МетаданныеПараметрыФункциональныхОпций.svg',
	Help: 'СправочнаяИнформация.svg',
	Graphs: 'МетаданныеГрафы.svg',
	HTTPServices: 'МетаданныеHTTPСервисы.svg',
	HTTPServiceURLTemplates: 'МетаданныеHTTPСервисыШаблоныURL.svg',
	HTTPServiceURLTemplateMethods: 'МетаданныеHTTPСервисыШаблоныURLМетоды.png',
	InformationRegisters: 'МетаданныеРегистрыСведений.svg',
	Languages: 'МетаданныеЯзыки.svg',
	Layouts: 'МетаданныеМакеты.svg',
	Measures: 'МетаданныеИзмерения.svg',
	Modules: 'МетаданныеОбщиеМодули.svg',
	Parameters: 'МетаданныеПараметрыСеанса.svg',
	Recalculations: 'МетаданныеПерерасчеты.svg',
	Resources: 'МетаданныеРесурсы.svg',
	Roles: 'МетаданныеРоли.svg',
	ScheduledJobs: 'МетаданныеРегламентныеЗадания.svg',
	Sequences: 'МетаданныеПоследовательности.svg',
	SessionParameters: 'МетаданныеПараметрыСеанса.svg',
	SettingsStorages: 'МетаданныеХранилищаНастроек.svg',
	StandardAttributes: 'МетаданныеСтандартныеРеквизиты.svg',
	StandardTabularSections: 'МетаданныеСтандартныеТабличныеЧасти.svg',
	StyleItems: 'МетаданныеЭлементыСтиля.svg',
	Styles: 'МетаданныеСтили.svg',
	Subsystems: 'МетаданныеПодсистемы.svg',
	TabularSections: 'МетаданныеТабличныеЧасти.svg',
	Tasks: 'МетаданныеЗадачи.svg',
	Templates: 'МетаданныеМакеты.svg',
	Reports: 'МетаданныеОтчеты.svg',
	WebServices: 'МетаданныеWebСервисы.svg',
	WebServiceOperations: 'МетаданныеWebСервисыОперации.svg',
	WebServiceOperationParameters: 'МетаданныеWebСервисыОперацииПараметры.svg',
	WSReferences: 'МетаданныеWSСсылки.svg',
	XDTOPackages: 'МетаданныеПакетыXDTO.svg',
};

const metadataCollectionLabels: Record<string, string> = {
	Attributes: 'Реквизиты',
	TabularSections: 'Табличные части',
	Dimensions: 'Измерения',
	Resources: 'Ресурсы',
};
const metadataCollectionTags: Record<string, string> = {
	Attributes: 'attributes',
	TabularSections: 'tabularSections',
	Dimensions: 'dimensions',
	Resources: 'resources',
};
const metadataCollectionTypes = Object.keys(metadataCollectionLabels);

const ignoredDirectoryNames = new Set([
	'.git',
	'.vscode',
	'.vscode-test',
	'node_modules',
]);

interface MetadataItem {
	readonly name: string;
	readonly children?: readonly string[];
}

export interface EdtProject {
	readonly path: string;
	readonly name: string;
}

type NodeKind = 'project' | 'group' | 'category' | 'object' | 'metadataCollection' | 'metadataProperty' | 'directory' | 'file';

interface EdtTreeNode {
	readonly kind: NodeKind;
	readonly label: string;
	readonly path: string;
	readonly projectPath?: string;
	readonly isDirectory?: boolean;
	readonly metadataFile?: string;
	readonly metadataType?: string;
	readonly metadataItems?: readonly MetadataItem[];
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

function isHiddenTreeFile(name: string): boolean {
	return path.extname(name).toLowerCase() === '.lstr';
}

function metadataName(metadataPath: string): string {
	const contents = fs.readFileSync(metadataPath, 'utf8');
	const name = /<name>\s*([^<]+?)\s*<\/name>/i.exec(contents)?.[1];
	return name ? decodeXmlEntities(name) : path.basename(metadataPath, path.extname(metadataPath));
}

function findMetadataFile(directoryPath: string): string | undefined {
	const entry = fs.readdirSync(directoryPath, { withFileTypes: true })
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

function readMetadataCollectionItems(metadataFile: string, metadataType: string): MetadataItem[] {
	let contents = fs.readFileSync(metadataFile, 'utf8');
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

export class EdtTreeProvider implements vscode.TreeDataProvider<EdtTreeNode> {
	private readonly changeEmitter = new vscode.EventEmitter<EdtTreeNode | undefined>();
	readonly onDidChangeTreeData = this.changeEmitter.event;

	constructor(private readonly assetsPath: string) {}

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

	private metadataIcon(metadataType?: string): vscode.Uri | undefined {
		const iconFile = metadataType ? metadataIconFiles[metadataType] : undefined;
		return iconFile ? vscode.Uri.file(path.join(this.assetsPath, iconFile)) : undefined;
	}

	getChildren(node?: EdtTreeNode): EdtTreeNode[] {
		if (!node) {
			return this.getProjectNodes();
		}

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
		return metadataCollectionTypes.flatMap(metadataType => {
			const metadataItems = readMetadataCollectionItems(metadataFile, metadataType);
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
		const entries = new Map(fs.readdirSync(sourcePath, { withFileTypes: true })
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
		const entries = fs.readdirSync(category.path, { withFileTypes: true }).sort(sortEntries);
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
					label: metadataName(entryPath),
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

		for (const entry of fs.readdirSync(directoryPath, { withFileTypes: true })
			.filter(entry => entry.isDirectory() || (entry.isFile() && !isHiddenTreeFile(entry.name)))
			.sort(sortEntries)) {
			const entryPath = path.join(directoryPath, entry.name);
			if (entryPath === metadataFile) {
				continue;
			}
			if (metadataCollectionType && entry.isFile() && path.extname(entry.name).toLowerCase() === '.mdo') {
				nodes.push({
					kind: 'object',
					label: metadataName(entryPath),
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
						label: metadataName(childMetadataFile),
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
				return isDirectory(path.join(node.path, 'src')) &&
					fs.readdirSync(path.join(node.path, 'src'), { withFileTypes: true }).some(entry => entry.isDirectory());
			case 'group':
				return this.getGroupedCategoryNodes(node.path, node.projectPath).length > 0;
			case 'category':
				return fs.readdirSync(node.path, { withFileTypes: true })
					.some(entry => entry.isDirectory() || (entry.isFile() && path.extname(entry.name).toLowerCase() === '.mdo'));
			case 'object':
				return this.getObjectChildren(node).length > 0;
			case 'metadataCollection':
				return (node.metadataItems?.length ?? 0) > 0;
			case 'metadataProperty':
				return (node.metadataItems?.length ?? 0) > 0;
			case 'directory':
				return node.isDirectory === true &&
					fs.readdirSync(node.path, { withFileTypes: true })
						.some(entry => entry.isDirectory() || (entry.isFile() && !isHiddenTreeFile(entry.name)));
			case 'file':
				return false;
		}
	}
}
