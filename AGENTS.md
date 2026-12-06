# Правила для агентов

## Коммиты

Сообщения коммитов должны соответствовать спецификации [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>[optional scope]: <description>
```

Текст описания коммита должен быть на русском языке.

Например: `feat: добавить поиск проектов` или `fix(explorer): обработать отсутствующие каталоги`.

## Релизы

### Выпуск версии 1.0.0

- Версия `1.0.0` указана в `package.json` и `package-lock.json`, а выпуск описан в `CHANGELOG.md`.
- Добавлены MIT-лицензия в `LICENSE` и поле `"license": "MIT"` в `package.json`.
- В `package.json` добавлен URL GitHub-репозитория, необходимый `vsce` для обработки относительных ссылок из README.
- Подготовка выпуска сохранена коммитом `475509e` (`chore(release): подготовить версию 1.0.0`), создан локальный тег `v1.0.0`.
- Чтобы опубликовать этот выпуск, отправить ветку и тег: `git push origin master`, затем `git push origin v1.0.0`. После этого создать GitHub Release для тега `v1.0.0` и прикрепить VSIX-файл.

### Порядок следующих выпусков

1. Выбрать следующую версию и синхронно обновить `version` в `package.json` и `package-lock.json`; добавить заметки о выпуске в `CHANGELOG.md`.
2. Убедиться, что в `package.json` заполнены `repository` и `license`, а в корне есть соответствующий файл лицензии. Не заменять лицензию без согласования с владельцем проекта.
3. Проверить изменения командами `npm run compile` и `npm test`.
4. Собрать VSIX командой `npx --yes @vscode/vsce package`. Файл `vscode-extencion-X.Y.Z.vsix` появится в корне проекта.
5. Закоммитить метаданные выпуска с Conventional Commit и русским описанием, например `chore(release): подготовить версию X.Y.Z`.
6. Создать аннотированный тег, совпадающий с версией: `git tag -a vX.Y.Z -m "Релиз X.Y.Z"`.
7. Отправить коммит и тег в GitHub: `git push origin master`, затем `git push origin vX.Y.Z`.
8. На GitHub создать Release для этого тега, добавить заголовок и описание изменений и загрузить соответствующий `.vsix` из корня проекта.

GitHub Release с VSIX распространяет файл для ручной установки в VS Code. Публикация в Visual Studio Marketplace — отдельный процесс, для которого нужен настроенный publisher вместо placeholder `your-publisher-id`.
