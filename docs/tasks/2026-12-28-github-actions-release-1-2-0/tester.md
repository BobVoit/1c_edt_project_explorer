# Проверка

## Независимая проверка этапа CI до коммита — 2026-12-29

Среда: macOS arm64, Node 24.24.0, npm 11.21.3; проверялся рабочий workflow `.github/workflows/ci.yml` и версия 1.1.0. Карточка уже имела статус «На проверке». Проверка только первого этапа не означает приёмку всей задачи.

| Критерий `analyst.md` | Проверка, ожидаемое и фактическое |
| --- | --- |
| CI-триггеры | **Пройдено статически.** Прочитан `.github/workflows/ci.yml`: `push.branches: ['**']`, `pull_request`, `contents: read`, `persist-credentials: false`; явных секретов, разрешений записи и публикации релиза нет. Реальные события push/PR не запускались, PR не создавался. |
| CI-проверки | **Частично; на runner не проверено.** Команда `NODE24_BIN=$(npx --yes --package=node@24 -c 'node -p process.execPath') && export PATH="$(dirname "$NODE24_BIN"):$PATH" && node --version && npm ci && npm run compile && npm test`: код 0; чистая установка и компиляция успешны, VS Code/Electron 1.151.1: 12 тестов прошли. `npm ci` сообщил о 6 moderate-уязвимостях и предупреждениях о зависимостях/install scripts. В YAML отдельные шаги `npm ci`, `npm run compile`, `xvfb-run -a npm test` идут последовательно без `continue-on-error` и без переопределения условия успеха. На Ubuntu без дисплея и с принудительной ошибкой шаги не запускались: macOS, `xvfb-run` и Docker отсутствуют. |
| CI-артефакт | **Частично; GitHub не проверен.** Статически упаковка следует за тестами, загрузка использует `*.vsix` и `if-no-files-found: error`. Свежий локальный архив проверен командой ниже: код 0, имя и содержимое соответствуют 1.1.0. Успешный Actions run, поведение при отсутствии файла и скачивание релизного артефакта 1.2.0 до push не проверялись. |
| Подготовка версии | **Не запускалось**: следующий этап, 1.2.0 ещё не готовится. Три поля версии независимо проверены командой ниже: пока все 1.1.0. |
| Локальная проверка релиза | **Не запускалось**: состояние 1.2.0 отсутствует; локальный архив 1.1.0 не заменяет проверку релиза. |
| Порядок Git | **Не запускалось**: коммиты, тег и push ещё не выполнены; Git-операций тестировщик не выполнял. |

Команда свежей упаковки и проверки:

```sh
NODE24_BIN=$(npx --yes --package=node@24 -c 'node -p process.execPath') && export PATH="$(dirname "$NODE24_BIN"):$PATH" && export RUNNER_TEMP=$(mktemp -d "${TMPDIR%/}/ci-tester.XXXXXX") && mkdir -p "$RUNNER_TEMP/vsix" && npx --yes @vscode/vsce@4.1.1 package --out "$RUNNER_TEMP/vsix/" && python3 -c 'import os,pathlib,zipfile,json; p=list((pathlib.Path(os.environ["RUNNER_TEMP"])/"vsix").glob("*.vsix")); assert len(p)==1 and p[0].name=="vscode-extencion-1.1.0.vsix",p; z=zipfile.ZipFile(p[0]); assert json.loads(z.read("extension/package.json"))["version"]=="1.1.0"; assert "extension/dist/extension.js" in z.namelist(); print("VSIX OK:",p[0])' && node -e 'const p=require("./package.json"),l=require("./package-lock.json"); if(![p.version,l.version,l.packages[""].version].every(v=>v==="1.1.0")) process.exit(1); console.log("Manifest and lockfile: 1.1.0")'
```

Фактически: код 0; создан `/var/folders/sh/0by_6z0s18g12f1p37ls151m0000gn/T/ci-tester.05GrnQ/vsix/vscode-extencion-1.1.0.vsix`; в архиве `extension/package.json` содержит 1.1.0, присутствует `extension/dist/extension.js`. Существующий VSIX в корне не использовался.

## Найденные проблемы

Несоответствий в проверенном объёме не обнаружено. Независимый `actionlint` не запускался: исполняемый файл отсутствует; результат разработчика не заменяет независимую проверку. Предупреждения npm приведены выше, их состав и применимость к продукту отдельно не исследованы.

## Итог

Доступная локальная часть этапа CI пройдена; фактическое выполнение на Linux и все удалённые проверки не проводились. Статус всей задачи остаётся **«На проверке»**, не «Выполнена»: критерии релиза, Git и удалённого Actions ещё не проверены. После релизного push нужны ссылка на успешный run и скачивание артефакта с `vscode-extencion-1.2.0.vsix`, а также проверка удалённых refs. Фактический PR-run отдельно не подтверждён.
