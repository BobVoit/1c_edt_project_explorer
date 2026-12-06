# 1C: EDT Project Explorer

Browse 1C:Enterprise Development Tools (EDT) projects in a Configuration-like tree in the VS Code Explorer.

## Features

- Finds EDT projects in open workspace folders and up to four directory levels below them. A project is identified by its `.project` file and `src` directory.
- Displays configuration metadata categories with Russian labels (for example, `Catalogs` as **Справочники** and `Documents` as **Документы**).
- Groups metadata objects by their `.mdo` files and shows related forms, modules, and other files below each object.
- Shows object attributes, tabular sections and their attributes, dimensions, and resources as named metadata items where those collections exist.
- Opens an object's `.mdo` file when its tree item is selected. Individual files can also be opened from the tree.
- Refreshes automatically when a project descriptor or `.mdo` file changes. Use the refresh button in the view title for other filesystem changes.

## Requirements

- Visual Studio Code 1.146.0 or later.
- Node.js and npm to build, test, or package the extension.
- An EDT project containing a `.project` descriptor and a `src` directory.

## Usage

1. Open an EDT project folder, or a parent folder containing one or more EDT projects, in VS Code.
2. Open the **Explorer** view and expand **1C: EDT**.
3. Expand a project, then a metadata category and object. Select an object to open its `.mdo` file; expand it to browse its forms, BSL modules, and other resources.
4. Use the view's refresh button after adding or removing files that are not `.mdo` files.

The extension reads the EDT folder structure directly; it does not modify project files or require 1C:EDT to be installed.

## Development and debugging

1. Run `npm install` in the extension directory.
2. Press **F5** in this workspace to launch an Extension Development Host.
3. In the new VS Code window, open an EDT project or a parent folder containing EDT projects. The **1C: EDT** view should appear in Explorer.
4. Set breakpoints in `src/edtTreeProvider.ts` or `src/extension.ts`. Use the original VS Code window's **Run and Debug** controls to pause, continue, and inspect the extension host.
5. To rebuild and lint without launching the debugger, run `npm run compile`. To run the extension tests, run `npm test`.

The extension host's output and errors are available in the original window's **Debug Console**.

### If F5 starts Tester 1C instead

The **Tester 1C** extension assigns `F5` to its `extension.run` command whenever an editor has focus. To debug this extension, choose **Run Extension** in **Run and Debug** and click the green start button, or run **Debug: Start Debugging** from the Command Palette (`Ctrl+Shift+P`). To keep using F5, open **Keyboard Shortcuts** (`Ctrl+K`, `Ctrl+S`), search for `extension.run` or `@ext:reshitko.tester`, and remove or change Tester 1C's F5 binding.

## Build and deployment

Create a distributable VSIX package:

```powershell
npm install
npm run package
npx --yes @vscode/vsce package
```

The generated `.vsix` file can be installed from VS Code with **Extensions: Install from VSIX...**, or with:

```powershell
code --install-extension .\vscode-extencion-0.0.1.vsix
```

To publish to the Visual Studio Marketplace, replace the `publisher` value in `package.json` with the ID of your Marketplace publisher, create a publisher access token, then follow the current `vsce` publishing instructions. Do not publish with the placeholder `your-publisher-id`.

The current package has no repository URL or license selected, so `vsce` reports warnings during packaging. Add the appropriate `repository` and license metadata before a public release.

## Known limitations

- The tree reflects the on-disk EDT layout. It does not interpret every metadata property embedded inside `.mdo` files or provide 1C:EDT editing/build functionality.
- Unknown metadata category names are displayed as-is.

---

# 1C: EDT Project Explorer (Русский)

Просмотр структуры проектов 1С:Enterprise Development Tools (EDT) в дереве, похожем на дерево конфигурации в конфигураторе.

## Возможности

- Находит EDT-проекты в открытых папках рабочей области и на глубине до четырёх каталогов. Проект определяется по файлу `.project` и каталогу `src`.
- Показывает категории метаданных с русскими названиями (например, `Catalogs` отображается как **Справочники**, а `Documents` — как **Документы**).
- Группирует объекты метаданных по файлам `.mdo` и показывает связанные формы, модули и другие файлы внутри объекта.
- Показывает реквизиты, табличные части и их реквизиты, измерения и ресурсы объектов метаданных как отдельные именованные элементы, если такие коллекции есть у объекта.
- Открывает файл `.mdo` при выборе объекта. Отдельные файлы также можно открывать из дерева.
- Обновляет дерево при изменении `.project` или `.mdo`. Для остальных файлов используйте кнопку обновления в заголовке представления.

## Требования

- Visual Studio Code версии 1.146.0 или новее.
- Node.js и npm для сборки, тестирования и упаковки расширения.
- EDT-проект с файлом `.project` и каталогом `src`.

## Использование

1. Откройте в VS Code папку EDT-проекта или родительскую папку, содержащую один или несколько EDT-проектов.
2. Откройте представление **Проводник** и раскройте **1C: EDT**.
3. Раскройте проект, категорию метаданных и объект. При выборе объекта откроется его файл `.mdo`; внутри объекта можно просматривать формы, модули BSL и другие ресурсы.
4. После добавления или удаления файлов, отличных от `.mdo`, нажмите кнопку обновления в заголовке дерева.

Расширение читает структуру каталогов EDT и не изменяет файлы проекта. Установка 1С:EDT не требуется.

## Разработка и отладка

1. Выполните `npm install` в каталоге расширения.
2. Нажмите **F5** в этом рабочем пространстве, чтобы запустить отдельное окно Extension Development Host.
3. В новом окне VS Code откройте EDT-проект или папку, содержащую проекты. В Проводнике должно появиться представление **1C: EDT**.
4. Установите точки останова в `src/edtTreeProvider.ts` или `src/extension.ts`. В исходном окне VS Code используйте команды **Run and Debug**, чтобы приостанавливать выполнение и проверять состояние расширения.
5. Для сборки и проверки линтером без запуска отладчика выполните `npm run compile`. Для запуска тестов расширения выполните `npm test`.

Вывод extension host и ошибки доступны в **Debug Console** исходного окна VS Code.

### Если вместо отладки запускается Tester 1C

Расширение **Tester 1C** назначает `F5` своей команде `extension.run`, когда фокус находится в редакторе. Чтобы отладить это расширение, выберите **Run Extension** в разделе **Run and Debug** и нажмите зелёную кнопку запуска либо выполните команду **Debug: Start Debugging** через палитру команд (`Ctrl+Shift+P`). Чтобы оставить запуск на F5, откройте **Keyboard Shortcuts** (`Ctrl+K`, затем `Ctrl+S`), найдите `extension.run` или `@ext:reshitko.tester` и удалите или измените привязку F5 у Tester 1C.

## Сборка и установка

Создайте распространяемый пакет VSIX:

```powershell
npm install
npm run package
npx --yes @vscode/vsce package
```

Созданный файл `.vsix` можно установить через команду VS Code **Extensions: Install from VSIX...** или командой:

```powershell
code --install-extension .\vscode-extencion-0.0.1.vsix
```

Для публикации в Visual Studio Marketplace замените значение `publisher` в `package.json` на ID вашего издателя Marketplace, создайте токен доступа и следуйте актуальной инструкции `vsce` по публикации. Не публикуйте расширение с placeholder-значением `your-publisher-id`.

В текущей конфигурации не выбраны URL репозитория и лицензия, поэтому `vsce` выводит предупреждения при упаковке. Перед публикацией добавьте подходящие сведения о `repository` и лицензии.

## Ограничения

- Дерево отражает структуру EDT на диске. Расширение не интерпретирует все свойства метаданных, встроенные в `.mdo`, и не заменяет возможности редактирования и сборки 1С:EDT.
- Неизвестные названия категорий метаданных отображаются без перевода.
