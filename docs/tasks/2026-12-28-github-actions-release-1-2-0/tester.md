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

## Независимая проверка подготовки 1.2.0 — 2026-12-29

Среда macOS arm64, Node 24.24.0, npm 11.21.3. Карточка уже «На проверке». Проверен рабочий экземпляр до релизного коммита; изменяющие Git-операции не выполнялись.

| Критерий | Результат |
| --- | --- |
| CI-триггеры | **Пройдено статически:** повторно прочитан `.github/workflows/ci.yml`: push всех веток, `pull_request`, `contents: read`, без секретов и публикации. Реальный PR-run не запускался. |
| CI-проверки | **Частично:** локально `npm ci`, `npm run compile`, `npm test` прошли; workflow содержит отдельные последовательные шаги и `xvfb-run -a npm test` без подавления ошибок. Удалённый Ubuntu runner и искусственные отказы не запускались: фактическое headless-поведение не проверено. |
| CI-артефакт | **Частично:** статически упаковка после тестов, загрузка `*.vsix` с `if-no-files-found: error`; свежая локальная упаковка прошла. После push нужны ссылка на успешный run релизного SHA и скачивание файла из артефакта; сейчас не запускалось. |
| Подготовка версии | **Пройдено:** три поля версии равны 1.2.0, `repository`, MIT и LICENSE присутствуют; оба обновлённых примера соответствуют версии. История и diff от `v1.1.0` и исходники поиска подтверждают заявленные поиск/раскрытие, логотип/имена иконок и CI; прежние секции changelog сохранены, кроме добавления конечного перевода строки. |
| Локальная проверка релиза | **Частично:** сборка, 12 Electron-тестов и свежий VSIX прошли, архив исправен, содержит версию и непустой `dist/extension.js`. Проверка отсутствия VSIX в будущем релизном коммите пока невозможна; сейчас `git ls-files '*.vsix'` пуст, имя игнорируется. |
| Порядок Git | **Частично:** `git show --stat --oneline 1424597` подтверждает отдельный CI-коммит с workflow и файлами задачи, `git show 1424597:package.json` — 1.1.0; рабочая версия 1.2.0. Релизный коммит, аннотированный тег и удалённые refs ещё не существуют в рамках этого этапа и не проверялись. |

### Команды и фактические результаты

1. `NODE24_BIN=$(npx --yes --package=node@24 -c 'node -p process.execPath') && export PATH="$(dirname "$NODE24_BIN"):$PATH" && node --version && npm ci && npm run compile && npm test` — код 0; установка 384 пакетов, компиляция успешна, VS Code/Electron 1.151.1: **12 passing**. npm сообщил 6 moderate-уязвимостей, предупреждения об устаревшем `glob` и install-скрипте; их применимость отдельно не исследована.
2. С тем же Node: `d=$(mktemp -d '/private/var/folders/sh/0by_6z0s18g12f1p37ls151m0000gn/T/opencode/tester-release.XXXXXX'); npx --yes @vscode/vsce@4.1.1 package --out "$d/"` — код 0, создан свежий `/private/var/folders/sh/0by_6z0s18g12f1p37ls151m0000gn/T/opencode/tester-release.w5gA4w/vscode-extencion-1.2.0.vsix`, 144625 байт, 111 записей.
3. Первоначальная Python-проверка архива прошла `testzip`, версию и непустой JS, но завершилась `KeyError` при запросе `extension/CHANGELOG.md`: vsce переименовал файл в `extension/changelog.md`. Повтор с правильным именем:

```sh
python3 - <<'PY'
import json,zipfile,pathlib,subprocess
p=pathlib.Path('/private/var/folders/sh/0by_6z0s18g12f1p37ls151m0000gn/T/opencode/tester-release.w5gA4w/vscode-extencion-1.2.0.vsix')
z=zipfile.ZipFile(p)
assert z.testzip() is None
assert json.loads(z.read('extension/package.json'))['version']=='1.2.0'
assert z.getinfo('extension/dist/extension.js').file_size>0
assert z.read('extension/changelog.md')==pathlib.Path('CHANGELOG.md').read_bytes()
old=subprocess.check_output(['git','show','v1.1.0:CHANGELOG.md']).decode()
new=pathlib.Path('CHANGELOG.md').read_text()
assert new[new.index('## [1.1.0]'):].rstrip()==old[old.index('## [1.1.0]'):].rstrip()
print('VSIX, changelog, previous sections OK; entries',len(z.namelist()))
print('included task files',sum(n.startswith('extension/docs/tasks/') for n in z.namelist()),'opencode files',sum(n.startswith('extension/.opencode/') for n in z.namelist()),'workflow', 'extension/.github/workflows/ci.yml' in z.namelist())
PY
```

Код 0: архив и changelog подтверждены; также обнаружены 17 файлов задач, 9 файлов `.opencode` и workflow внутри VSIX. Это существующие правила упаковки, критерий их исключения не требует; отмечено для решения владельца, не дефект приёмки.

4. `node -e 'const fs=require("fs"),a=require("assert/strict"),p=require("./package.json"),l=require("./package-lock.json"); a.deepEqual([p.version,l.version,l.packages[""].version],Array(3).fill("1.2.0")); a.equal(p.license,"MIT"); a.ok(p.repository.url && fs.statSync("LICENSE").size); for(const f of ["README.md","docs/locales/ru.md"]) a.ok(fs.readFileSync(f,"utf8").includes(`${p.name}-${p.version}.vsix`)); console.log("metadata OK")'` — код 0, `metadata OK`.
5. `git log --oneline v1.1.0..HEAD`, `git diff --stat v1.1.0`, `git diff v1.1.0..HEAD -- src/extension.ts src/edtTreeProvider.ts`, `git diff 1424597 -- package.json package-lock.json CHANGELOG.md`, `git show --stat --oneline 1424597`, `git show 1424597:package.json`, `git diff --check`, `git ls-files '*.vsix'`, `git check-ignore vscode-extencion-1.2.0.vsix` — история и дифф сверены; ошибок whitespace нет, отслеживаемых VSIX нет, имя игнорируется.

### Итог этапа

Несоответствий в доступной локальной части не обнаружено; непройденных проверок продукта нет. Linux/Actions, скачивание удалённого артефакта, релизный коммит, тег и push **не запускались и не считаются пройденными**. После push проверить удалённые refs, ссылку на успешный Actions run релизного SHA и скачанный VSIX. До этого статус **«На проверке»**, не «Выполнена».
