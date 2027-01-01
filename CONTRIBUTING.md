# Contributing to Ymir Tech Tree

Create a branch in your fork and submit a pull request to `main`. Mention the game version or wiki revision for data corrections. Use a screenshot for visual changes. Keep personal saves, game installations, raw exports and generated builds out of commits.

## Where to edit

| Change | Files |
| --- | --- |
| Names, descriptions, knowledge space, prerequisites, effects | `data/technologies.json` |
| Position and category labels | `data/layout.json`, `data/settings.json` |
| Uses in both languages and their origin | `data/uses.json`, `data/sources.json` |
| Research cost, items, difficulty and team | `data/projects.json`, `data/workers.json` |
| Building tiers, resources and other unlocks | `data/buildings.json`, `data/resources.json`, `data/unlocks.json` |
| Consumption, recipes, rations and need categories | `data/consumption.json`, `src/needs.js` |
| Units and equipment | `data/warriors.json` |
| Artwork and shared symbols | `assets/`, `assets/ui.svg`, `data/icons.json` |
| Help and interface labels | `data/guide.json`, `src/ui.js` and the relevant view |
| Tree rules, arrows and panels | `src/tree/` |
| Policy IDs that allow earlier use than building upgrades | `policyBeforeBuildings` in `data/settings.json` |
| Tower combat stats | `combat` on building records in `data/reference.json` |
| Biomes, wild resources, crops and livestock | `data/biomes.json`, `src/biomes.js`, `src/reference-model.js` |
| Comparison, prices and stats | `src/warriors/` |
| Entry point and styling | `index.html`, `src/main.js`, `styles/` |

### Editing biomes

Use resource IDs in each biome record. The resource cards and search index use these same lists. For Ymir 1.0.0.77, `wild` uses the explicit climate slots of `database_tile_objects` and their resource IDs. `farm` uses the cultivation and pasture slots in `database_ressources`. `terrain` covers surface materials and vegetation from `database_climates` and their resource mappings. `bonus` records positive climate modifiers in `database_terrain`. A modifier identifies a preference, and deposits can also occur elsewhere. Keep resources without specific climate data out of these lists.

### Editing a tip

Find the game's `key` in `technologies.json`. Edit the matching `en` and `ru` strings in `uses.json`. Keep the tip short, in plain text. Record the article title and revision number in `sources.json`, or the game version for a game-only tip. This metadata stays out of the panel.

### Editing a technology

Keep numeric game IDs stable. Each group in `requires` contains alternatives. All groups must be satisfied. For example, `[[1], [2, 3]]` means 1 and either 2 or 3. Use `[]` for no prerequisites. The model generates both the arrows and the reverse lists.

Give each new entry a unique `[column, row]` in `layout.json` and a research project in `projects.json` under its numeric ID. Coordinates start at zero. The model computes the earliest age from the requirements. Run the checks to catch misplaced cards. Add the bilingual tip and its source.

Use `need` on the unlocked record to list its required technology IDs. Keep each building tier separate. Item lists use `[resource ID, quantity]` pairs. Artwork paths are relative to the repository root and case-sensitive. To replace an icon without editing JSON, replace the WebP file at its existing path. Both WebP and PNG are supported. Use lossless WebP for small icons and high-quality WebP for portraits.

For each site release, set `updated` in `data/settings.json` to the publication date (YYYY-MM-DD). The `version` field identifies the game build. The import map in `index.html` versions modules and data that must change together. Bump changed files together to avoid stale cached references.

## Checks

Use Node.js 22.13 or later. `npm run dev` starts a local server and `npm run check` validates the data and artwork. Both commands work from a fresh checkout. For browser tests run

```sh
npm ci
npx playwright install chromium
npm test
```

With Microsoft Edge installed, PowerShell users can set `$env:BROWSER_CHANNEL='msedge'` before `npm test` and skip the Chromium download. Tests build the offline file and exercise both versions. Use `npm run format` for code and styles.

## Как внести изменения

Создайте ветку в своей копии репозитория и отправьте pull request в `main`. Для исправлений укажите версию игры или ревизию статьи. Для изменений интерфейса приложите скриншот.

- Для правки «Применения» найдите ключ технологии в `data/technologies.json`. Измените тексты `en` и `ru` в `data/uses.json`. Запишите источник в `data/sources.json`. В карточке отображается только текст.
- Требования задаются в `requires`. Запись `[[1], [2, 3]]` означает, что нужны 1 и одна из технологий 2 или 3. Стрелки строятся автоматически. Координаты в `data/layout.json` идут в порядке «столбец, строка» с нуля.
- Для замены картинки достаточно заменить WebP в `assets/`, сохранив имя файла и регистр букв. Для нового изображения в формате WebP или PNG укажите в данных путь от корня сайта.
- Запустите `npm run check` и проверьте результат через `npm run dev`. Команды для полной проверки приведены выше. Файлы из `dist/` создаются автоматически.
