# Независимая проверка

Первое тестирование, циклов исправления: 0. Проверялось итоговое состояние после последней правки разработчика.

## Результаты по критериям

| Критерий | Результат | Проверка и фактическое поведение |
| --- | --- | --- |
| 1. Ввод и сброс | Не запускалось полностью | Автотест провайдера проверил сброс запросом из пробелов. Интерактивные кнопки, живой ввод, Enter, повторное открытие и Esc не проверены. |
| 2. Область и сравнение | Не запускалось полностью | Независимый сценарий ниже прошёл с двумя проектами, кириллицей и пробелами, проектом, группой, категорией, коллекцией, реквизитом табличной части, папкой, файлом и текстом только внутри файла. Использован mock API рабочей области VS Code, а не интерактивно свёрнутые ветки. |
| 3. Состав результата | Не запускалось полностью | Независимый сценарий проверил точный список для совпадения только категории, отсутствие стрелки у неё и наличие глубокого реквизита в обходе. Соседние ветки и полный исходный порядок для других запросов в интерфейсе отдельно не проверены. |
| 4. Сообщение и действия | Не запускалось | Визуальное сообщение, его исчезновение, фактическое открытие файла и `.mdo` и переход в Explorer в отфильтрованном дереве не проверены. Исходный код устанавливает команды, но чтение кода не заменяет сценарий. |
| 5. Актуальность | Не запускалось полностью | Автотест проверил ручной `refresh()` после добавления файла; независимый сценарий выполнил смену запроса и сброс с ожидающим результатом. Автоматические события создания, переименования, удаления, смены папок рабочей области и кнопка обновления в интерфейсе не проверены; гонка на большом обходе отдельно не проверена. |

### Команды и результаты

- `npm run compile && npm test` — пройдено, код 0. TypeScript, ESLint, сборка, компиляция тестов и VS Code 1.151.1: **11 passing**. Тест поиска использует один фиктивный проект и непосредственно вызывает провайдер, не проверяет элементы UI или подписки на события.
- Следующая команда запускает дополнительную независимую проверку реального скомпилированного провайдера с mock VS Code и временными файлами; запущена из корня проекта после компиляции тестов. Результат: `PASS: 2 projects, query normalization, node types, content exclusion, category leaves, rapid input/reset`, код 0.

```sh
node <<'NODE'
const fs=require('fs'),os=require('os'),path=require('path'),Module=require('module'),assert=require('assert');
const original=Module._load; let work=[];
Module._load=function(x,...args){if(x==='vscode')return {workspace:{get workspaceFolders(){return work.map(p=>({uri:{fsPath:p}}))}},EventEmitter:class{event=()=>{};fire(){};dispose(){}},TreeItem:class{constructor(label,collapsibleState){Object.assign(this,{label,collapsibleState})}},TreeItemCollapsibleState:{None:0,Collapsed:1},ThemeIcon:class{},Uri:{file:p=>({fsPath:p})}};return original.call(this,x,...args)};
const {EdtTreeProvider}=require('./out/edtTreeProvider');
(async()=>{let root=fs.mkdtempSync(path.join(os.tmpdir(),'edt-independent-'));try{for(const [p,n] of [['one','ЗаказыПокупателей'],['two','ВозвратЗаказов']]){let pr=path.join(root,p);fs.mkdirSync(path.join(pr,'src','Catalogs',n,'Вложенная'),{recursive:true});fs.mkdirSync(path.join(pr,'src','CommonModules'),{recursive:true});fs.writeFileSync(path.join(pr,'.project'),`<name>${p}</name>`);fs.writeFileSync(path.join(pr,'src','Catalogs',n,`${n}.mdo`),'<name>obj</name><tabularSections><name>Таблица</name><attributes><name>ГлубокийРеквизит</name></attributes></tabularSections>');fs.writeFileSync(path.join(pr,'src','Catalogs',n,'Вложенная','target.txt'),'секретсодержимого');}work=[root];let p=new EdtTreeProvider(root);async function search(q){p.setFilter(q);let roots=await p.getChildren();function flatten(nodes){return nodes.flatMap(n=>[n.label,...flatten(p.getChildren(n))])}return [roots,flatten(roots)]};let [r,a]=await search('  зАкАз  ');assert.equal(r.length,2);assert(a.includes('ЗаказыПокупателей')&&a.includes('ВозвратЗаказов'));for(let q of ['one','Общие','Справочники','Табличные части','ГлубокийРеквизит','Вложенная','target.txt']){let [roots,labels]=await search(q);assert(roots.length&&labels.some(x=>x.toLowerCase().includes(q.toLowerCase())),q)}assert.equal((await search('секретсодержимого'))[0].length,0);[r,a]=await search('Справочники');assert.deepEqual(a,['one','Справочники','two','Справочники']);assert.equal(p.getTreeItem(p.getChildren(r[0])[0]).collapsibleState,0);p.setFilter('ГлубокийРеквизит');let old=p.getChildren();p.setFilter('target.txt');let latest=p.getChildren();await Promise.all([old,latest]);assert((await search('target.txt'))[1].includes('target.txt'));p.setFilter('target.txt');let pending=p.getChildren();p.setFilter('');await pending;assert.equal((await p.getChildren()).length,2);console.log('PASS: 2 projects, query normalization, node types, content exclusion, category leaves, rapid input/reset');p.dispose()}finally{fs.rmSync(root,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
NODE
```

## Найденные проблемы и блокер

- Подтверждённых дефектов нет; отсутствие дефектов не означает приёмку.
- Блокер проверки: в сессии нет доступного инструмента управления интерактивным интерфейсом Extension Development Host. Запуск `npm test` открывает тестовый host, но не выполняет ручные сценарии UI. Непроверенные части критериев перечислены выше.
- Следующее действие: в интерактивном Extension Development Host выполнить сценарии критериев 1–5 из `analyst.md`, включая файловые события и смену папок; записать реальные шаги и результаты. При несоответствии указать серьёзность, воспроизведение, ожидаемое и фактическое поведение и перевести задачу на доработку.

## Итог

**Заблокирована**: проверки проекта прошли, но ни один критерий целиком не подтверждён; задача не принята.
