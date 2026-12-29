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

## Независимая проверка после push — 2026-12-29

Карточка при начале имела статус «На проверке». Проверка выполнена однократно, без ожидания и повторных запросов статуса прогона; изменяющих Git-операций не выполнялось.

| Критерий | Результат |
| --- | --- |
| CI-триггеры | **Пройдено статически** ранее; фактическое push-событие подтверждено запросом Actions ниже. PR-run не создавался. |
| CI-проверки | **Не завершена:** ранее независимо пройдены локальные установка, компиляция и тесты; Linux run ещё выполняется, его успех не подтверждён. Ошибочные сценарии оценены статически, принудительно не запускались. |
| CI-артефакт | **Не проверен удалённо:** run ещё выполняется; скачивание и проверка VSIX из Actions не запускались. Локальная упаковка ранее пройдена и не заменяет удалённую. |
| Подготовка версии | **Пройдено** при предыдущей независимой проверке; дополнительно версия релизного коммита — 1.2.0. |
| Локальная проверка релиза | **Пройдено:** предыдущая независимая проверка сборки, 12 тестов и содержимого свежего VSIX; дополнительно в дереве релизного коммита файлов `.vsix` нет. |
| Порядок Git | **Пройдено:** отдельный CI-коммит непосредственно предшествует релизному, версии 1.1.0 и 1.2.0 соответственно; локальный тег аннотированный, удалённая ветка и разыменованный тег указывают на релизный SHA. Удалённая ветка содержит оба коммита. |

### Команды и результаты

1. `git log -3 --format='%H %s'` — код 0: `d6bb387276d0934ee77a97abc2f0dde720d2615e chore(release): подготовить версию 1.2.0`, непосредственно перед ним `1424597aac14e19185ca8097772c52848065f0fe ci: добавить workflow сборки и артефакта VSIX в GitHub Actions`.
2. `git cat-file -t v1.2.0; git rev-parse 'v1.2.0^{}'` — `tag` и `d6bb387276d0934ee77a97abc2f0dde720d2615e`.
3. `git show 1424597:package.json | node -pe 'JSON.parse(require("fs").readFileSync(0)).version'; git show d6bb387:package.json | node -pe 'JSON.parse(require("fs").readFileSync(0)).version'` — соответственно `1.1.0`, `1.2.0`.
4. `git ls-tree -r --name-only d6bb387 | grep -i '\.vsix$' || true` — вывода нет: VSIX в дереве коммита отсутствует.
5. `git ls-remote origin refs/heads/master 'refs/tags/v1.2.0*'` — код 0: `master` → `d6bb387276d0934ee77a97abc2f0dde720d2615e`, объект тега → `a81f5dfe05d073547def4260b3943d51b0403027`, разыменованный тег → `d6bb387276d0934ee77a97abc2f0dde720d2615e`. Состояние удалённых refs подтверждает результат push.
6. `gh run list --commit d6bb387276d0934ee77a97abc2f0dde720d2615e --json databaseId,url,status,conclusion,event,headSha,workflowName --limit 20` — код 0; один push run CI [52466526664](https://github.com/BobVoit/1c_edt_project_explorer/actions/runs/52466526664), `headSha` совпадает с релизным, `status: in_progress`, `conclusion` пустой.

### Итог и следующее действие

Несоответствий в проверенном объёме не найдено. **Блокер:** GitHub Actions ещё не завершился; критерии успешного Linux run и скачанного артефакта не пройдены и не считаются проверенными. После завершения проверить conclusion и шаги run, скачать артефакт и подтвердить файл `vscode-extencion-1.2.0.vsix` и его содержимое; при ошибке записать воспроизведение и перевести задачу на доработку. До этого статус **«Заблокирована»**. Создание GitHub Release не входит в объём.

## Заключительная независимая проверка — 2026-12-29

Карточка при начале имела статус «На проверке». Пользователь отдельно подтвердил скачивание VSIX и принятие результата; приведённая ниже проверка файла выполнена независимо и не является предположением о действиях пользователя.

| Критерий | Результат |
| --- | --- |
| Карточка и пользовательская приёмка | **Пройдено:** пользовательское подтверждение и техническая проверка указаны отдельно, без утверждений об установке или проверке содержимого пользователем. |
| Actions и CI-проверки | **Пройдено:** run `52466526664`, событие `push`, SHA `d6bb387276d0934ee77a97abc2f0dde720d2615e`, `completed` / `success`; job `build` и все шаги установки, компиляции, тестов, упаковки и загрузки — `success`. Лог подтверждает Ubuntu 24.04, команды workflow и 12 passing. Ранее триггеры и обработка ошибок проверены статически; принудительные отказы и реальный PR-run **не запускались**. |
| Удалённый CI-артефакт | **Пройдено:** независимо скачан `vsix` именно из указанного run в свежую временную папку. Единственный файл — `vscode-extencion-1.2.0.vsix`, 146957 байт; ZIP исправен, версия `1.2.0`, `extension/dist/extension.js` непустой, 21931 байт. |
| Подготовка версии, локальная проверка релиза, порядок Git | **Пройдено** в предыдущих независимых проверках выше, включая свежую локальную сборку, 12 тестов и проверку удалённых refs. Для этого документационного продолжения повторная локальная сборка и тесты **не запускались**. |
| Запись и итог | **Пройдено:** источник, команды и фактические результаты приведены ниже; все критерии проверены, статус карточки «Выполнена». |

### Команды и фактические результаты

1. `gh run view 52466526664 --repo BobVoit/1c_edt_project_explorer --json databaseId,url,status,conclusion,event,headSha,jobs` — код 0; [run](https://github.com/BobVoit/1c_edt_project_explorer/actions/runs/52466526664), SHA, событие и результаты шагов как в таблице.
2. `gh run view 52466526664 --repo BobVoit/1c_edt_project_explorer --log | grep -E 'npm ci|npm run compile|xvfb-run -a npm test|@vscode/vsce@4.1.1|passing|ubuntu-24.04|Upload VSIX|vscode-extencion-1.2.0.vsix'` — код 0; подтверждены runner `ubuntu-24.04`, `npm ci`, `npm run compile`, `xvfb-run -a npm test`, 12 passing, упаковка `@vscode/vsce@4.1.1` и имя файла. Сопоставлено с `.github/workflows/ci.yml`.
3. Скачивание и проверка, код 0:

```sh
d=$(mktemp -d '/private/var/folders/sh/0by_6z0s18g12f1p37ls151m0000gn/T/opencode/actions-vsix.XXXXXX')
echo "DIR=$d"
gh run download 52466526664 --repo BobVoit/1c_edt_project_explorer --name vsix --dir "$d" && python3 - "$d" <<'PY'
import sys,json,zipfile,pathlib
p=pathlib.Path(sys.argv[1]); files=list(p.rglob('*')); print('FILES:',[(str(x.relative_to(p)),x.stat().st_size) for x in files if x.is_file()])
v=p/'vscode-extencion-1.2.0.vsix'; assert v.is_file()
z=zipfile.ZipFile(v); assert z.testzip() is None
version=json.loads(z.read('extension/package.json'))['version']
size=z.getinfo('extension/dist/extension.js').file_size
print('VERSION:',version,'JS_BYTES:',size,'ZIP_ENTRIES:',len(z.namelist()))
assert version=='1.2.0' and size>0
PY
```

Фактическая папка: `/private/var/folders/sh/0by_6z0s18g12f1p37ls151m0000gn/T/opencode/actions-vsix.fsOgg7`. Вывод: единственный VSIX 146957 байт; `VERSION: 1.2.0 JS_BYTES: 21931 ZIP_ENTRIES: 111`.

Несоответствий и блокеров не обнаружено. Создание GitHub Release, установка расширения и публикация не проверялись: вне объёма. Предыдущий блокер ожидания Actions снят.
