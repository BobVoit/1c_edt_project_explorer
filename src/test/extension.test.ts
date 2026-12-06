import * as assert from 'assert';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { discoverEdtProjects, getCategoryLabel } from '../edtTreeProvider';

suite('1C: EDT Project Explorer', () => {
	test('discovers EDT projects in workspace folders and nested project directories', () => {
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
				discoverEdtProjects([temporaryRoot]).map(project => project.name),
				['Standalone', 'WMS5'],
			);
		} finally {
			fs.rmSync(temporaryRoot, { recursive: true, force: true });
		}
	});

	test('translates known metadata categories and preserves unknown category names', () => {
		assert.strictEqual(getCategoryLabel('Catalogs'), 'Справочники');
		assert.strictEqual(getCategoryLabel('CustomMetadata'), 'CustomMetadata');
	});

	test('activates and registers the refresh command', async () => {
		const extension = vscode.extensions.all.find(item => item.packageJSON.name === 'vscode-extencion');
		assert.ok(extension);
		await extension.activate();

		assert.ok((await vscode.commands.getCommands(true)).includes('vscode-extencion.refresh'));
	});
});
