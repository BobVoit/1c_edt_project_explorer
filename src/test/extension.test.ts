import * as assert from 'assert';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { discoverEdtProjects, EdtTreeProvider, getCategoryLabel } from '../edtTreeProvider';
import type { EdtTreeNode } from '../edtTreeTypes';

suite('1C: EDT Project Explorer', () => {
	test('filters the full tree, retains paths and invalidates the snapshot', async () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), 'edt-search-'));
		const project = path.join(root, 'project');
		const object = path.join(project, 'src', 'Catalogs', 'ЗаказыПокупателей');
		fs.mkdirSync(object, { recursive: true });
		fs.writeFileSync(path.join(object, 'item.txt'), 'только содержимое');
		const provider = new EdtTreeProvider(root);
		Object.defineProperty(provider, 'getProjectNodes', {
			value: async () => [{ kind: 'project', label: 'Проект', path: project }],
		});
		try {
			provider.setFilter('  зАкАз  ');
			const [projectNode] = await provider.getChildren();
			const [category] = provider.getChildren(projectNode);
			const [found] = provider.getChildren(category);
			for (const branch of [projectNode, category]) {
				assert.strictEqual(provider.getTreeItem(branch).collapsibleState, vscode.TreeItemCollapsibleState.Expanded);
			}
			assert.strictEqual(found.label, 'ЗаказыПокупателей');
			assert.strictEqual(provider.getTreeItem(found).collapsibleState, vscode.TreeItemCollapsibleState.None);
			provider.setFilter('справочники');
			const [p] = await provider.getChildren();
			const [c] = provider.getChildren(p);
			assert.deepStrictEqual(provider.getChildren(c), []);
			assert.strictEqual(provider.getTreeItem(c).collapsibleState, vscode.TreeItemCollapsibleState.None);
			provider.setFilter('только содержимое');
			assert.deepStrictEqual(await provider.getChildren(), []);
			fs.writeFileSync(path.join(object, 'новый.txt'), '');
			provider.setFilter('новый');
			assert.deepStrictEqual(await provider.getChildren(), []);
			provider.refresh();
			assert.strictEqual((await provider.getChildren()).length, 1);
			provider.setFilter(' ');
			const [unfilteredRoot] = await provider.getChildren();
			assert.strictEqual(provider.getTreeItem(unfilteredRoot).collapsibleState, vscode.TreeItemCollapsibleState.Collapsed);
			assert.strictEqual(provider.getTreeItem(unfilteredRoot).id, `project:${project}`);
		} finally {
			provider.dispose();
			fs.rmSync(root, { recursive: true, force: true });
		}
	});

	test('expands all filtered paths at any depth and resets collapse state on each update', async () => {
		const root = fs.mkdtempSync(path.join(os.tmpdir(), 'edt-expand-'));
		const projects = ['Первый', 'Второй'].map(label => ({
			kind: 'project' as const, label, path: path.join(root, label),
		}));
		const catalog = path.join(projects[0].path, 'src', 'Catalogs');
		const modules = path.join(projects[1].path, 'src', 'CommonModules');
		const nested = path.join(catalog, 'ЗаказыПокупателей', 'Layer1', 'Layer2');
		const published: Array<[string, number]> = [];
		const provider = new EdtTreeProvider(root, (query, count) => {
			if (count !== undefined) {
				published.push([query, count]);
			}
		});
		Object.defineProperty(provider, 'getProjectNodes', { value: async () => projects });
		const { Expanded, None, Collapsed } = vscode.TreeItemCollapsibleState;
		try {
			fs.mkdirSync(nested, { recursive: true });
			fs.writeFileSync(path.join(nested, 'Заказ.txt'), '');
			fs.mkdirSync(modules, { recursive: true });
			fs.writeFileSync(path.join(modules, 'Return.mdo'), '<name>ВозвратЗаказов</name>');
			fs.writeFileSync(path.join(modules, 'Other.mdo'), '<name>ДругойМодуль</name>');

			type ItemState = [string, vscode.TreeItemCollapsibleState | undefined];
			const inspect = (nodes: EdtTreeNode[]): ItemState[] =>
				nodes.flatMap(node => {
					const item = provider.getTreeItem(node);
					return [[node.label, item.collapsibleState] as ItemState, ...inspect(provider.getChildren(node))];
				});
			const expected: ItemState[] = [
				['Первый', Expanded], ['Справочники', Expanded], ['ЗаказыПокупателей', Expanded],
				['Layer1', Expanded], ['Layer2', Expanded], ['Заказ.txt', None],
				['Второй', Expanded], ['Общие', Expanded], ['Общие модули', Expanded], ['ВозвратЗаказов', None],
			];
			provider.setFilter('  зАкАз  ');
			const initial = await provider.getChildren();
			assert.deepStrictEqual(inspect(initial), expected);
			const branchId = provider.getTreeItem(initial[0]).id;
			assert.strictEqual(provider.getTreeItem((await provider.getChildren())[0]).id, branchId);
			provider.setFilter('аказ');
			assert.deepStrictEqual(inspect(await provider.getChildren()), expected);
			assert.notStrictEqual(provider.getTreeItem(initial[0]).id, branchId);

			fs.mkdirSync(path.join(projects[0].path, 'src', 'Roles', 'Заказчик'), { recursive: true });
			const beforeRefresh = provider.getTreeItem(initial[0]).id;
			provider.refresh();
			const refreshed = await provider.getChildren();
			assert.notStrictEqual(provider.getTreeItem(refreshed[0]).id, beforeRefresh);
			const [group] = provider.getChildren(refreshed[0]).filter(node => node.kind === 'group');
			assert.deepStrictEqual(inspect([group]), [['Общие', Expanded], ['Роли', Expanded], ['Заказчик', None]]);

			provider.setFilter('ОтсутствующееИмя');
			assert.deepStrictEqual(await provider.getChildren(), []);
			assert.deepStrictEqual(published.at(-1), ['ОтсутствующееИмя', 0]);

			provider.setFilter('Заказ.txt');
			provider.refresh(); // Start a fresh snapshot; supersede it before traversal completes.
			const stale = provider.getChildren();
			provider.setFilter('ВозвратЗаказов');
			const superseded = provider.getChildren();
			provider.setFilter('');
			published.length = 0;
			for (const roots of await Promise.all([stale, superseded])) {
				assert.deepStrictEqual(roots, projects);
				assert.ok(roots.every(node => provider.getTreeItem(node).collapsibleState === Collapsed));
			}
			assert.deepStrictEqual(published, []);

			const unfiltered = provider.getChildren();
			provider.setFilter('ВозвратЗаказов');
			assert.deepStrictEqual(inspect(await unfiltered), expected.slice(-4));
			assert.deepStrictEqual(published, [['ВозвратЗаказов', 1]]);
		} finally {
			provider.dispose();
			fs.rmSync(root, { recursive: true, force: true });
		}
	});

	test('discovers EDT projects in workspace folders and nested project directories', async () => {
		const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'edt-projects-'));
		const nestedProject = path.join(temporaryRoot, 'repository', 'WMS5');
		const directProject = path.join(temporaryRoot, 'standalone');
		const nonProject = path.join(temporaryRoot, 'not-an-edt-project');

		try {
			for (const [projectPath, name] of [[nestedProject, 'WMS5'], [directProject, 'Standalone']] as const) {
				fs.mkdirSync(path.join(projectPath, 'src'), { recursive: true });
				fs.writeFileSync(path.join(projectPath, '.project'), `<projectDescription><name>${name}</name></projectDescription>`);
			}
			fs.mkdirSync(path.join(nonProject, 'src'), { recursive: true });

			assert.deepStrictEqual(
				(await discoverEdtProjects([temporaryRoot])).map(project => project.name),
				['Standalone', 'WMS5'],
			);
		} finally {
			fs.rmSync(temporaryRoot, { recursive: true, force: true });
		}
	});

	test('translates known metadata categories and preserves unknown category names', () => {
		assert.strictEqual(getCategoryLabel('Catalogs'), 'Справочники');
		assert.strictEqual(getCategoryLabel('Help'), 'Справочная информация');
		assert.strictEqual(getCategoryLabel('CustomMetadata'), 'CustomMetadata');
	});

	test('hides .lstr files from the tree', () => {
		const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'edt-hidden-files-'));
		const categoryPath = path.join(temporaryRoot, 'Catalogs');
		const objectPath = path.join(categoryPath, 'Products');
		const generatedPath = path.join(objectPath, 'Generated');
		fs.mkdirSync(generatedPath, { recursive: true });
		fs.writeFileSync(path.join(objectPath, 'visible.txt'), '');
		fs.writeFileSync(path.join(objectPath, 'hidden.lstr'), '');
		fs.writeFileSync(path.join(generatedPath, 'hidden.LSTR'), '');

		const provider = new EdtTreeProvider(temporaryRoot);
		try {
			const categoryNode = {
				kind: 'category' as const,
				label: 'Справочники',
				path: categoryPath,
				metadataType: 'Catalogs',
			};
			const objectNode = provider.getChildren(categoryNode)[0];
			assert.ok(objectNode);

			const children = provider.getChildren(objectNode);
			assert.deepStrictEqual(children.map(node => node.label), ['Generated', 'visible.txt']);
			assert.strictEqual(
				provider.getTreeItem(children[0]).collapsibleState,
				vscode.TreeItemCollapsibleState.None,
			);
		} finally {
			provider.dispose();
			fs.rmSync(temporaryRoot, { recursive: true, force: true });
		}
	});

	test('uses metadata icons for categories, objects, and their nested folders', () => {
		const assetsPath = path.resolve(__dirname, '..', '..', 'assets');
		const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'edt-icons-'));
		const categoryPath = path.join(temporaryRoot, 'Catalogs');
		const objectPath = path.join(categoryPath, 'Products');
		const formsPath = path.join(objectPath, 'Forms');
		const formPath = path.join(formsPath, 'ProductForm');
		fs.mkdirSync(formPath, { recursive: true });
		fs.writeFileSync(path.join(formPath, 'ProductForm.form'), '');

		const provider = new EdtTreeProvider(assetsPath);
		try {
			const categoryNode = {
				kind: 'category' as const,
				label: 'Справочники',
				path: categoryPath,
				metadataType: 'Catalogs',
			};
			const categoryIcon = provider.getTreeItem(categoryNode).iconPath;
			assert.ok(categoryIcon instanceof vscode.Uri);
			assert.strictEqual(categoryIcon.fsPath, path.join(assetsPath, 'metadata-catalogs.svg'));

			const helpCategoryPath = path.join(temporaryRoot, 'Help');
			fs.mkdirSync(helpCategoryPath);
			const helpCategoryIcon = provider.getTreeItem({
				kind: 'category',
				label: 'Справочная информация',
				path: helpCategoryPath,
				metadataType: 'Help',
			}).iconPath;
			assert.ok(helpCategoryIcon instanceof vscode.Uri);
			assert.strictEqual(helpCategoryIcon.fsPath, path.join(assetsPath, 'metadata-help.svg'));

			const objectNode = provider.getChildren(categoryNode)[0];
			assert.ok(objectNode);
			const objectIcon = provider.getTreeItem(objectNode).iconPath;
			assert.ok(objectIcon instanceof vscode.Uri);
			assert.strictEqual(objectIcon.fsPath, path.join(assetsPath, 'metadata-catalogs.svg'));

			const formFolder = provider.getChildren(objectNode)[0];
			assert.ok(formFolder);
			const folderIcon = provider.getTreeItem(formFolder).iconPath;
			assert.ok(folderIcon instanceof vscode.Uri);
			assert.strictEqual(folderIcon.fsPath, path.join(assetsPath, 'metadata-forms.svg'));

			const formNode = provider.getChildren(formFolder)[0];
			assert.ok(formNode);
			const formIcon = provider.getTreeItem(formNode).iconPath;
			assert.ok(formIcon instanceof vscode.Uri);
			assert.strictEqual(formIcon.fsPath, path.join(assetsPath, 'metadata-forms.svg'));

			const formFile = provider.getChildren(formNode)[0];
			assert.ok(formFile);
			const formFileIcon = provider.getTreeItem(formFile).iconPath;
			assert.ok(formFileIcon instanceof vscode.Uri);
			assert.strictEqual(formFileIcon.fsPath, path.join(assetsPath, 'form.svg'));
		} finally {
			provider.dispose();
			fs.rmSync(temporaryRoot, { recursive: true, force: true });
		}
	});

	test('uses the shared-layout icon only for form, manager, and object modules', () => {
		const assetsPath = path.resolve(__dirname, '..', '..', 'assets');
		const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'edt-module-icons-'));
		for (const fileName of ['Module.bsl', 'ManagerModule.bsl', 'ObjectModule.bsl', 'ordinary.bsl']) {
			fs.writeFileSync(path.join(temporaryRoot, fileName), '');
		}

		const provider = new EdtTreeProvider(assetsPath);
		try {
			const folderNode = {
				kind: 'directory' as const,
				label: 'Modules',
				path: temporaryRoot,
				isDirectory: true,
			};
			const children = provider.getChildren(folderNode);
			for (const fileName of ['Module.bsl', 'ManagerModule.bsl', 'ObjectModule.bsl']) {
				const moduleNode = children.find(node => node.label === fileName);
				assert.ok(moduleNode);
				const icon = provider.getTreeItem(moduleNode).iconPath;
				assert.ok(icon instanceof vscode.Uri);
				assert.strictEqual(icon.fsPath, path.join(assetsPath, 'metadata-common-templates.svg'));
			}

			const ordinaryFile = children.find(node => node.label === 'ordinary.bsl');
			assert.ok(ordinaryFile);
			assert.ok(provider.getTreeItem(ordinaryFile).iconPath instanceof vscode.ThemeIcon);
		} finally {
			provider.dispose();
			fs.rmSync(temporaryRoot, { recursive: true, force: true });
		}
	});

	test('shows metadata attributes, tabular sections, dimensions, and resources', () => {
		const assetsPath = path.resolve(__dirname, '..', '..', 'assets');
		const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'edt-metadata-properties-'));
		const categoryPath = path.join(temporaryRoot, 'Catalogs');
		const objectPath = path.join(categoryPath, 'Products');
		fs.mkdirSync(objectPath, { recursive: true });
		fs.writeFileSync(path.join(objectPath, 'Products.mdo'), [
			'<metadata>',
			'<name>Products</name>',
			'<attributes uuid="attribute-1"><name>Article property</name></attributes>',
			'<tabularSections uuid="table-1"><name>Offers</name><attributes uuid="field-1"><name>Offer name</name></attributes></tabularSections>',
			'<dimensions uuid="dimension-1"><name>Company dimension</name></dimensions>',
			'<resources uuid="resource-1"><name>Quantity resource</name></resources>',
			'</metadata>',
		].join('\n'));

		const provider = new EdtTreeProvider(assetsPath);
		try {
			const categoryNode = {
				kind: 'category' as const,
				label: 'Справочники',
				path: categoryPath,
				metadataType: 'Catalogs',
			};
			const objectNode = provider.getChildren(categoryNode)[0];
			assert.ok(objectNode);

			const collectionNodes = provider.getChildren(objectNode);
			assert.deepStrictEqual(collectionNodes.map(node => node.label), [
				'Реквизиты',
				'Табличные части',
				'Измерения',
				'Ресурсы',
			]);
			const attributes = collectionNodes.find(node => node.label === 'Реквизиты');
			assert.ok(attributes);
			assert.deepStrictEqual(
				provider.getChildren(attributes).map(node => node.label),
				['Article property'],
			);

			for (const [collectionLabel, expectedName] of [
				['Реквизиты', 'Article property'],
				['Табличные части', 'Offers'],
				['Измерения', 'Company dimension'],
				['Ресурсы', 'Quantity resource'],
			]) {
				const collection = collectionNodes.find(node => node.label === collectionLabel);
				assert.ok(collection);
				const propertyNode = provider.getChildren(collection)[0];
				assert.ok(propertyNode);
				assert.strictEqual(propertyNode.label, expectedName);
				const item = provider.getTreeItem(propertyNode);
				assert.strictEqual(item.contextValue, 'edtMetadataProperty');
				assert.strictEqual(item.command?.command, 'vscode.open');
				if (collectionLabel === 'Табличные части') {
					const tabularSectionAttributes = provider.getChildren(propertyNode);
					assert.deepStrictEqual(tabularSectionAttributes.map(node => node.label), ['Offer name']);
					assert.strictEqual(
						provider.getTreeItem(tabularSectionAttributes[0]).iconPath?.toString(),
						vscode.Uri.file(path.join(assetsPath, 'metadata-attributes.svg')).toString(),
					);
				}
			}
		} finally {
			provider.dispose();
			fs.rmSync(temporaryRoot, { recursive: true, force: true });
		}
	});

	test('shows enumeration values from directory and standalone metadata files', () => {
		const assetsPath = path.resolve(__dirname, '..', '..', 'assets');
		const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'edt-enum-values-'));
		const categoryPath = path.join(temporaryRoot, 'Enums');
		const objectPath = path.join(categoryPath, 'Statuses');
		const metadataFile = path.join(objectPath, 'Statuses.mdo');
		fs.mkdirSync(objectPath, { recursive: true });
		fs.writeFileSync(metadataFile, [
			'<mdclass:Enum>',
			'<name>Statuses</name>',
			'<enumValues uuid="first"><name>Second</name><synonym><value>Other name</value></synonym></enumValues>',
			'<enumValues uuid="second"><name>First &amp; More</name></enumValues>',
			'</mdclass:Enum>',
		].join('\n'));
		fs.writeFileSync(path.join(categoryPath, 'Empty.mdo'), '<mdclass:Enum><name>Empty</name></mdclass:Enum>');
		fs.writeFileSync(path.join(categoryPath, 'Standalone.mdo'), '<mdclass:Enum><name>Standalone</name><enumValues><name>Value</name></enumValues></mdclass:Enum>');

		const provider = new EdtTreeProvider(assetsPath);
		try {
			const objects = provider.getChildren({
				kind: 'category',
				label: 'Перечисления',
				path: categoryPath,
				metadataType: 'Enums',
			});
			const object = objects.find(node => node.label === 'Statuses');
			const empty = objects.find(node => node.label === 'Empty');
			const standalone = objects.find(node => node.label === 'Standalone');
			assert.ok(object);
			assert.ok(empty);
			assert.ok(standalone);
			assert.strictEqual(provider.getTreeItem(object).collapsibleState, vscode.TreeItemCollapsibleState.Collapsed);
			assert.strictEqual(provider.getTreeItem(empty).collapsibleState, vscode.TreeItemCollapsibleState.None);
			assert.deepStrictEqual(provider.getChildren(empty), []);
			assert.deepStrictEqual(provider.getChildren(provider.getChildren(standalone)[0]).map(node => node.label), ['Value']);

			const collections = provider.getChildren(object);
			assert.deepStrictEqual(collections.map(node => node.label), ['Значения']);
			const values = provider.getChildren(collections[0]);
			assert.deepStrictEqual(values.map(node => node.label), ['Second', 'First & More']);
			for (const value of values) {
				const item = provider.getTreeItem(value);
				assert.strictEqual(item.collapsibleState, vscode.TreeItemCollapsibleState.None);
				assert.strictEqual(item.iconPath?.toString(), vscode.Uri.file(path.join(assetsPath, 'metadata-enumeration-value.svg')).toString());
				assert.strictEqual(item.command?.command, 'vscode.open');
				assert.strictEqual(item.command?.arguments?.[0].toString(), vscode.Uri.file(metadataFile).toString());
			}

			fs.writeFileSync(metadataFile, '<mdclass:Enum><name>Statuses</name><enumValues><name>Updated</name></enumValues></mdclass:Enum>');
			provider.refresh();
			assert.deepStrictEqual(provider.getChildren(provider.getChildren(object)[0]).map(node => node.label), ['Updated']);
		} finally {
			provider.dispose();
			fs.rmSync(temporaryRoot, { recursive: true, force: true });
		}
	});

	test('groups selected metadata categories in the requested order', () => {
		const assetsPath = path.resolve(__dirname, '..', '..', 'assets');
		const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'edt-groups-'));
		const sourcePath = path.join(temporaryRoot, 'src');
		const metadataTypes = [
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

		try {
			for (const metadataType of [...metadataTypes].reverse()) {
				fs.mkdirSync(path.join(sourcePath, metadataType), { recursive: true });
			}
			fs.mkdirSync(path.join(sourcePath, 'Catalogs'));

			const provider = new EdtTreeProvider(assetsPath);
			try {
				const rootNodes = provider.getChildren({
					kind: 'project',
					label: 'Test project',
					path: temporaryRoot,
				});
				const groupNode = rootNodes.find(node => node.kind === 'group');
				assert.ok(groupNode);
				assert.ok(rootNodes.some(node => node.kind === 'category' && node.metadataType === 'Catalogs'));

				const groupIcon = provider.getTreeItem(groupNode).iconPath;
				assert.ok(groupIcon instanceof vscode.Uri);
				assert.strictEqual(groupIcon.fsPath, path.join(assetsPath, 'metadata-common.svg'));

				assert.deepStrictEqual(
					provider.getChildren(groupNode).map(node => node.label),
					[
						'Подсистемы',
						'Общие модули',
						'Параметры сеанса',
						'Роли',
						'Общие реквизиты',
						'Планы обмена',
						'Критерии отбора',
						'Подписки на события',
						'Регламентные задания',
						'Боты',
						'Функциональные опции',
						'Параметры функциональных опций',
						'Определяемые типы',
						'Хранилища настроек',
						'Общие команды',
						'Группы команд',
						'Общие формы',
						'Общие макеты',
						'Общие картинки',
						'XDTO-пакеты',
						'Web-сервисы',
						'HTTP-сервисы',
						'WS-ссылки',
						'WebSocket-клиенты',
						'Сервисы интеграции',
						'Цвета палитры',
						'Элементы стиля',
						'Стили',
						'Языки',
					],
				);
			} finally {
				provider.dispose();
			}
		} finally {
			fs.rmSync(temporaryRoot, { recursive: true, force: true });
		}
	});

	test('orders top-level metadata categories by the configured order', () => {
		const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'edt-category-order-'));
		const sourcePath = path.join(temporaryRoot, 'src');
		const orderedMetadataTypes = [
			'Constants',
			'Catalogs',
			'Documents',
			'DocumentJournals',
			'Enums',
			'Reports',
			'DataProcessors',
			'ChartsOfCharacteristicTypes',
			'ChartsOfAccounts',
			'ChartsOfCalculationTypes',
			'InformationRegisters',
			'AccumulationRegisters',
			'AccountingRegisters',
			'CalculationRegisters',
			'BusinessProcesses',
			'Tasks',
			'ExternalDataSources',
		];
		const expectedLabels = [
			'Конфигурация',
			'Общие',
			'Константы',
			'Справочники',
			'Документы',
			'Журналы документов',
			'Перечисления',
			'Отчёты',
			'Обработки',
			'Планы видов характеристик',
			'Планы счетов',
			'Планы видов расчёта',
			'Регистры сведений',
			'Регистры накопления',
			'Регистры бухгалтерии',
			'Регистры расчёта',
			'Бизнес-процессы',
			'Задачи',
			'Внешние источники данных',
		];

		try {
			for (const metadataType of [
				'Configuration',
				'Subsystems',
				...orderedMetadataTypes,
			].reverse()) {
				fs.mkdirSync(path.join(sourcePath, metadataType), { recursive: true });
			}

			const provider = new EdtTreeProvider(path.resolve(__dirname, '..', '..', 'assets'));
			try {
				const rootNodes = provider.getChildren({
					kind: 'project',
					label: 'Test project',
					path: temporaryRoot,
				});
				assert.deepStrictEqual(rootNodes.slice(0, expectedLabels.length).map(node => node.label), expectedLabels);
				assert.strictEqual(rootNodes.length, expectedLabels.length);
			} finally {
				provider.dispose();
			}
		} finally {
			fs.rmSync(temporaryRoot, { recursive: true, force: true });
		}
	});

	test('activates and registers the refresh command', async () => {
		const extension = vscode.extensions.all.find(item => item.packageJSON.name === 'vscode-extencion');
		assert.ok(extension);
		await extension.activate();

		assert.ok((await vscode.commands.getCommands(true)).includes('vscode-extencion.refresh'));
	});
});
