# Реализация

## Изменения

- Этап 1: добавлен [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml) для push любой ветки (без push тегов) и `pull_request`. Один job последовательно устанавливает зависимости через `npm ci`, запускает `npm run compile` и Electron-тесты через `xvfb-run -a npm test`, затем собирает и загружает VSIX.
- Версия остаётся `1.1.0`. Исходники расширения, манифест, lock-файл, журнал изменений и настройки публикации не менялись.

## Технические решения

- GitHub-hosted `ubuntu-24.04`, Node.js 24 и кэш npm. Workflow запрашивает только `contents: read`; checkout не сохраняет credentials. Секреты и шаги публикации не используются.
- `@vscode/vsce@4.1.1` вызывается через `npx` без изменений зависимостей расширения. VSIX получает штатное имя из манифеста и создаётся отдельно от рабочей копии (`$RUNNER_TEMP/vsix/`).
- Следующие шаги используют стандартное условие успеха: после ошибки установки, сборки, тестов или упаковки загрузка не выполняется. Артефакт `vsix` берёт только `*.vsix` из выходной папки; `if-no-files-found: error` исключает успешный прогон без файла.

## Проверки разработчика

| Команда или сценарий | Ожидаемый результат | Фактический результат |
| --- | --- | --- |
| `"$lint_dir/actionlint" -color .github/workflows/ci.yml` (actionlint 1.7.12, официальный архив `darwin_arm64` распакован в `$lint_dir`) | Workflow проходит статическую проверку | Код 0, замечаний нет. По YAML сверены триггеры, права, порядок шагов и ошибка при пустом пути загрузки. |
| `npx --yes --package=node@24 -c 'node --version && npm --version && npm ci && npm run compile && npm test'` | Чистая установка зависимостей, компиляция и тесты | Код 0 на macOS arm64, Node 24.24.0, npm 11.21.3; в локальном VS Code/Electron 1.151.1 прошли все 12 тестов. `npm ci` сообщил о 6 уязвимостях средней серьёзности и вывел предупреждения о зависимостях и install-скрипте; зависимости не менялись. |
| `npx --yes --package=node@24 -c 'mkdir -p "$RUNNER_TEMP/vsix" && npx --yes @vscode/vsce@4.1.1 package --out "$RUNNER_TEMP/vsix/"'` | Упаковка в чистую папку | Вложенный локальный вызов `npx` завершился с `EUSAGE`; повтор без вложенного вызова прошёл (см. ниже). Workflow запускает упаковку без этой локальной обёртки. |
| `NODE24_BIN=$(npx --yes --package=node@24 -c 'node -p process.execPath'); export PATH="$(dirname "$NODE24_BIN"):$PATH"`; в свежем `$RUNNER_TEMP`: `mkdir -p "$RUNNER_TEMP/vsix"` и `npx --yes @vscode/vsce@4.1.1 package --out "$RUNNER_TEMP/vsix/"` | Свежий VSIX текущей версии | Код 0, получен `vscode-extencion-1.1.0.vsix` (134,87 КБ). Старый файл из корня не использовался. |
| Проверка через `python3`, `pathlib.Path.glob('*.vsix')` и `zipfile.ZipFile`: ровно один файл с ожидаемым именем, `json.loads(z.read('extension/package.json'))['version'] == '1.1.0'`, `extension/dist/extension.js` в `z.namelist()` | Архив содержит версию `1.1.0` и собранную точку входа | Код 0, все три условия выполнены. |
| `node -e 'const p=require("./package.json"), l=require("./package-lock.json"); if (![p.version,l.version,l.packages[""].version].every(v=>v==="1.1.0")) process.exit(1); console.log("Manifest and lockfile: 1.1.0");'` | Версия не повышена | Код 0, три поля содержат `1.1.0`. |

## Ограничения и передача тестировщику

- На проверку передан **только этап CI**. Блокеров реализации не выявлено. Независимо проверить workflow и локальную упаковку на `1.1.0` до CI-коммита; не использовать существующий VSIX из корня вместо новой сборки.
- Linux/Xvfb и фактическая загрузка/скачивание артефакта на GitHub не проверялись: локальная среда — macOS, push не входил в этот этап. После push проверить Actions для релизного SHA, записать ссылку на прогон и подтвердить, что скачанный артефакт содержит `vscode-extencion-1.2.0.vsix`. Проверка YAML не подтверждает реальный PR-прогон.
- Подготовка `1.2.0` и изменяющие Git-операции не выполнялись. Подтверждение цели и прав push, отсутствие конфликтующего тега и согласование точных путей коммитов остаются за оркестратором согласно карточке.

## Этап 2: подготовка `1.2.0`

- Этап начат после CI-коммита `1424597`; `git show HEAD:package.json` подтвердил версию `1.1.0` в этом коммите. Состав выпуска подтверждён через `git log --oneline v1.1.0..HEAD`, `git diff --stat v1.1.0..HEAD` и просмотр diff исходников и манифеста: поиск по дереву (`309aebd`) с автораскрытием путей к совпадениям (`c11e75e`), логотип и переименование файлов значков, CI с VSIX-артефактом.
- В `package.json` и в двух полях `package-lock.json` установлена `1.2.0`. В `CHANGELOG.md` добавлена секция по фактическому составу, прежние секции сохранены. Пример имени пакета обновлён в корневом `README.md` и `docs/locales/ru.md`. Исходники расширения, зависимости, CI, `repository`, `license`, файл `LICENSE` и publisher на этом этапе не менялись.

### Локальные проверки релиза

На macOS arm64 использован тот же major Node.js, что и в CI: `NODE24_BIN=$(npx --yes --package=node@24 -c 'node -p process.execPath'); export PATH="$(dirname "$NODE24_BIN"):$PATH"`; `node --version` → `v24.24.0`, `npm --version` → `11.21.3`.

| Команда или сценарий | Фактический результат |
| --- | --- |
| `npm ci` | Код 0; установлено 384 пакета. npm сообщил о 6 уязвимостях средней серьёзности и предупредил о `glob@10.5.0` и install-скрипте `esbuild@0.28.2`; обновление зависимостей вне объёма. |
| `npm run compile` | Код 0; проверка типов, lint и esbuild прошли. |
| `npm test` | Код 0; все 12 тестов прошли в VS Code/Electron `1.151.1`. В логе есть нетестовые предупреждения Electron/VS Code, не повлиявшие на результат. |
| `vsix_dir=$(mktemp -d '/private/var/folders/sh/0by_6z0s18g12f1p37ls151m0000gn/T/opencode/release-1.2.0.XXXXXX'); npx --yes @vscode/vsce@4.1.1 package --out "$vsix_dir/"` | Код 0, включая `vscode:prepublish`; в свежей папке `release-1.2.0.P7whmI` создан `vscode-extencion-1.2.0.vsix` (142 885 байт). |
| `python3 -c 'import json, sys; from pathlib import Path; from zipfile import ZipFile; [p] = Path(sys.argv[1]).glob("*.vsix"); assert p.name == "vscode-extencion-1.2.0.vsix"; z = ZipFile(p); assert z.testzip() is None; assert json.loads(z.read("extension/package.json"))["version"] == "1.2.0"; assert z.getinfo("extension/dist/extension.js").file_size > 0' "$vsix_dir"` | Код 0: найден ровно один `.vsix` с ожидаемым именем, архив исправен, `extension/package.json` содержит `1.2.0`, `extension/dist/extension.js` присутствует и не пуст. |
| `node -e 'const fs=require("node:fs"), a=require("node:assert/strict"), p=require("./package.json"), l=require("./package-lock.json"); a.deepEqual([p.version,l.version,l.packages[""].version],Array(3).fill("1.2.0")); a.equal(p.license,"MIT"); a.ok(p.repository.url && fs.statSync("LICENSE").size); for(const path of ["README.md","docs/locales/ru.md"]) a.ok(fs.readFileSync(path,"utf8").includes(`${p.name}-${p.version}.vsix`));'` | Код 0; версии, наличие метаданных лицензии и репозитория и примеры установки подтверждены. |
| `git diff --check`; `git ls-files '*.vsix'`; `git check-ignore vscode-extencion-1.2.0.vsix` | Дифф без ошибок; отслеживаемых VSIX нет; имя сборки игнорируется. |

### Передача на проверку

- Независимо сверить метаданные, заметки и собрать свежий релизный VSIX. Файлы этапа: `package.json`, `package-lock.json`, `CHANGELOG.md`, `README.md`, `docs/locales/ru.md` и обновлённые записи задачи. Настройки упаковки не менялись; по текущим правилам VSIX также содержит документацию и служебные файлы репозитория.
- Изменяющие Git-операции не выполнялись. Релизный коммит, аннотированный тег и push остаются за оркестратором по разрешённому плану. Linux/Xvfb и Actions не проверены локально; после push нужно проверить удалённые refs, успешный прогон релизного SHA и скачать артефакт с `vscode-extencion-1.2.0.vsix`. Создание GitHub Release и публикация в Marketplace вне объёма.

## Продолжение: фиксация пользовательской приёмки

- Пользователь подтвердил, что скачал VSIX и принял результат подготовки `1.2.0`. В [карточке](README.md) пользовательская приёмка отделена от независимой технической проверки. Исходники, workflow, версия и другие файлы продукта не менялись.
- По переданным оркестратором данным, [Actions run 52466526664](https://github.com/BobVoit/1c_edt_project_explorer/actions/runs/52466526664) завершился `completed` / `success` на SHA `d6bb387276d0934ee77a97abc2f0dde720d2615e`. Разработчик на этом этапе не запрашивал GitHub API, не проверял шаги run и не скачивал артефакт. Сборку и тесты не повторял: обновление только документационное, предыдущие результаты приведены выше и в [tester.md](tester.md).
- Документационная проверка из корня репозитория (код 0, статус, ссылка на критерии и данные прогона согласованы):

  ```sh
  python3 - <<'PY'
  from pathlib import Path
  p = Path('docs/tasks/2026-12-28-github-actions-release-1-2-0')
  r, a, d = ( (p / f).read_text() for f in ('README.md', 'analyst.md', 'developer.md'))
  assert r.split('## Статус\n\n', 1)[1].splitlines()[0] == 'На проверке'
  assert '### Критерии закрытия' in a
  sha = 'd6bb387276d0934ee77a97abc2f0dde720d2615e'
  for text in (r, a, d):
      assert sha in text and '52466526664' in text
  assert (p / 'tester.md').is_file()
  print('Статус, ссылки на критерии и данные прогона согласованы')
  PY
  ```

- Статус остаётся **«На проверке»**. Тестировщику нужно независимо сверить шаги указанного run, скачать из него `vsix` и проверить имя и содержимое архива по [критериям закрытия](analyst.md#критерии-закрытия). Не подменять эту проверку ни локальной сборкой, ни подтверждением пользователя.
- Запись разработчика оставлена по поручению оркестратора. Текущий план коммита о приёмке в [карточке](README.md#разрешённый-план-коммита-о-приёмке) не включает `developer.md`: решение по согласованию путей до коммита за оркестратором. Изменяющие Git-операции не выполнялись.
