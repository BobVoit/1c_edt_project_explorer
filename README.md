# 1C: EDT Project Explorer ✨

Browse 1C:Enterprise Development Tools (EDT) projects in a Configuration-like tree in the VS Code Explorer.

🇷🇺 Read the [Russian version](docs/locales/ru.md).

## ✨ Features

- 🔎 Finds EDT projects in open workspace folders and up to four directory levels below them. A project must contain a `.project` file and a `src` directory; its display name is read from `.project`.
- 🗂️ Builds the tree from metadata-category folders in `src`, using Russian labels for known categories (for example, `Catalogs` as **Справочники** and `Documents` as **Документы**). Shared categories are grouped under **Общие**.
- 🧩 Lists metadata objects found as folders or `.mdo` files inside each category. For an object with an `.mdo` file, the tree can show its named **Attributes**, **Tabular sections**, **Dimensions**, **Resources**, and **Enumeration values** when present; tabular sections can be expanded to see their attributes.
- 📁 Shows the files and folders inside metadata objects, including forms, BSL modules, templates, and other project resources when present.
- 📄 Opens an object's `.mdo` file when its tree item is selected. Select a listed file to open it directly.
- 🔄 Refreshes automatically when a project descriptor or `.mdo` file changes. Use the refresh button in the view title for other filesystem changes.

## 👀 What appears in the tree

The tree follows the project's on-disk structure. For example, an object may look like this:

```text
MyProject
├── Справочники
│   └── Products
│       ├── Attributes
│       ├── Tabular sections
│       │   └── Components
│       │       └── Attributes
│       ├── Forms
│       └── ManagerModule.bsl
└── Общие
    └── Общие модули
```

Only categories, metadata collections, and files that exist in the project are shown. Metadata collection names are read from the object's `.mdo` file; files and folders are read from disk.

## 📋 Requirements

- Visual Studio Code 1.146.0 or later.
- Node.js and npm to build, test, or package the extension.
- An EDT project containing a `.project` descriptor and a `src` directory.

## 🚀 Usage

1. Open an EDT project folder, or a parent folder containing one or more EDT projects, in VS Code.
2. Open the **Explorer** view and expand **1C: EDT**.
3. Expand a project, then a metadata category and object. Select an object to open its `.mdo` file; expand it to browse its forms, BSL modules, and other resources.
4. Use the view's refresh button after adding or removing files that are not `.mdo` files.

The extension reads the EDT folder structure directly; it does not modify project files or require 1C:EDT to be installed.

## 🛠️ Development and debugging

1. Run `npm install` in the extension directory.
2. Press **F5** in this workspace to launch an Extension Development Host.
3. In the new VS Code window, open an EDT project or a parent folder containing EDT projects. The **1C: EDT** view should appear in Explorer.
4. Set breakpoints in `src/edtTreeProvider.ts` or `src/extension.ts`. Use the original VS Code window's **Run and Debug** controls to pause, continue, and inspect the extension host.
5. To rebuild and lint without launching the debugger, run `npm run compile`. To run the extension tests, run `npm test`.

The extension host's output and errors are available in the original window's **Debug Console**.

## 🤖 Team workflow with AI

Task context and handoffs between AI roles are stored in [`docs/tasks/`](docs/tasks/README.md), not in chat history. Create a task folder from the template, then use the project agents in `.opencode/agents/`: `analyst`, `developer`, and `tester`. Each role records its decisions, progress, and verification results in its own file in that folder; the shared `README.md` holds the current status.

## 📦 Build and deployment

Create a distributable VSIX package:

```powershell
npm install
npm run package
npx --yes @vscode/vsce package
```

The generated `.vsix` file can be installed from VS Code with **Extensions: Install from VSIX...**, or with:

```powershell
code --install-extension .\vscode-extencion-1.1.0.vsix
```

To publish to the Visual Studio Marketplace, replace the `publisher` value in `package.json` with the ID of your Marketplace publisher, create a publisher access token, then follow the current `vsce` publishing instructions. Do not publish with the placeholder `your-publisher-id`.

## 📄 License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

## ⚠️ Known limitations

- The tree reflects the on-disk EDT layout. It does not interpret every metadata property embedded inside `.mdo` files or provide 1C:EDT editing/build functionality.
- Unknown metadata category names are displayed as-is.

