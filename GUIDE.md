# Ymir Tech Tree guide

An unofficial, bilingual technology tree for Ymir 1.0.0.77. English opens by default. Select **RU** to switch to Russian.

[Open the interactive tree](https://lbvf12321lbvf.github.io/ymir-tech-tree/). Scroll to **Uses** at the bottom of a technology panel for a short practical tip. The site loads its own static files and needs no game installation or player data.

- Pan freely by dragging, using arrow keys or sliding two fingers. Shift + wheel pans vertically. Zoom with the mouse wheel or pinch. Use the miniature map to jump across the tree. At low zoom, hover over a symbol to see its name and category.
- Search by English or Russian name or game key.
- Select a technology to open its details on the full tree. Choose Direct links to show requirements on the left and follow-up technologies on the right. Switch to Full tree or Prerequisites above the diagram.
- Solid arrows show individual prerequisites. Dashed arrows show alternatives within a group. The details panel spells out AND and OR.

## Research costs

Each project shows the researcher class, optimal headcount, base difficulty and required research points. Extra researchers have diminishing returns. Knowledge space shows how much capacity the technology occupies once learned. It comes from the fourth field of the game’s database_techs records, cross-checked against the Knowledge column of the community spreadsheet (Master List). Select a technology to see its base price in coins, required items and any base upkeep.

The Ymir 1.0.0.77 database_projects table supplies 197 project records for 196 technologies. Horseback riding has two alternative projects, using horses or camels. Leadership is matched by its project key because the record has no direct technology ID. The two Palentir gifts have no research price.

## Warriors

Select a material, resource, policy or building in the technology panel to open its reference entry. Buildings open at the listed tier. Use the chevron next to a policy or building to expand its details in the tree.

Select **Warriors** in the toolbar. Search by unit, item or technology in either language. Choose a portrait to inspect base stats, the direct research requirement and equipment quantities per fighter. Select the research under an item to open its technology in the tree. Technology panels link back to the warriors who use each item.

Hover over a stat icon to see its name. The first icon shows Strength from the unit record. Choose **Compare** on a warrior and select another portrait. The first stays pinned while you browse the roster. Use the arrows to swap the two warriors. A dash means the stat does not apply.

**Battle** estimates win chances, mean losses, the 10th–90th percentile loss range and mean survivors. Firing starts at the longer of the two weapon ranges. Enter the **Movement cost** from there to the opponent. Leaving it blank uses the opening range. Zero starts in melee.

Enter the height difference at maximum range. A positive value puts the left side higher and a negative value puts the right side higher. On the assumed uniform slope the difference scales with remaining distance. The shot uses each weapon's own range. Beyond 80% of that range the distance modifier halves base aim. In the installed Ymir 1.0.0.77, the height difference divided by five modifies aim (−5 to +2) and damage (−3 to +3). Distance bands, moving targets, small ranged groups, armor and wounds follow the ordinary attack calculations in that build.

This is an estimate for two groups in the open. The model uses half steps, shooters holding position in range, average ammunition consumption and simultaneous attacks until elimination. It omits path geometry, changes of orders, flanking, charging, cover, formation limits and morale.

**Gear & tech** shares prices across both groups. Camels, spears and padded armor start at 12, 1 and 11. Other defaults use median observed asking prices or, for missing items, stored wealth multiplied by the median price-to-wealth ratio across quoted equipment. Enter a local price, including zero, or clear the field to restore the estimate. The resource reference shows the base wealth contributed by a single properly stored item.

Group totals scale with the number of recruits, based on the installed Ymir 1.0.0.77 unit table and the calculations in stat_unit_price and refresh_form_upkeep. The training component for one regular recruit is ten times the base equipment upkeep. The army adds 0.3 in pay per unit to militia upkeep. The estimates exclude troop overhead, policies, state-owned stock and final in-game rounding. Special entries have no ordinary recruitment quote.

The roster includes 42 combat units and three special entries. The latter have a negative requirement in the game table and are listed separately. Stat names are mapped from the numeric columns of the unit records using the game’s UI terminology. They have not been individually verified in live combat. This unofficial reference uses Ymir portraits, equipment and stat icons from the installed game. These assets belong to their respective owners.

Building rows show dimensions, materials and, when present, storage slots or households. Quantities are the base values for the listed tier.

Expand a tower under Guards or open it in Buildings for combat stats. Values come from the Ymir 1.0.0.77 combat profiles in logs_test.txt. The four Arrow tower profiles match the Watchtower, Wooden, Stone and Heavy towers by armor, toughness, skill, damage and range. The Primitive and Black towers have separate profiles.

## Sources

The game’s database_techs table supplies the technologies and their prerequisite references. The game’s English and Russian txt_techs.txt and txt_ui.txt supply the localized text. Entries without names in either language retain their original keys. The two Palentir gifts have no positive prerequisite ID.

The tree estimates the earliest age with local production. It checks prerequisites, project materials and researcher workplaces, then compares the full material lists of the buildings you can unlock. The earliest viable option wins. Town Hall needs axes (Copper), while the Magistrate needs shovels and planks (Bronze).

A later building with a separate technology requirement does not delay an earlier independent use. For example, Tributes unlocks policies before Bronze working enables the Tax collector. Transaction tracking leads to Council in the Copper Age before the Scribe becomes available. Coinage works through the Currency and Treasury policies in the Bronze Age. The tier IV Merchant and Tavern need iron tools. Map placement carries through required technology chains. Construction materials stay separate from research costs. Arrows show direct research requirements. Trade, discoveries and idea triggers are outside the estimate. The two Palentir gifts have no assigned age.

Mining tools requires Metallurgy and a choice of Bronze working or Iron working. It stays in the Bronze Age. Shield can use Obsidian weapons instead of Spear and stays in the Stone Age. The two later alternatives appear as dashed links pointing back to earlier entries.

The unlock panel lists all 447 records with 573 direct technology requirements across seven game tables covering buildings and terrain, resources and services, policies, units, territory types, formation actions and war goals. Each matching record gets its own row with links to any other required technologies. Tier labels come directly from 182 building records. The panel also lists effects, expansion points and subsequent technologies. Heavy quarrying unlocks Tier IV of the Stonecutter camp and Clay exploitation. Property lists all four Large house tiers. Arch building is required only for Tier IV.

Recruitment requirements are separate from the technologies needed to produce equipment. Materials, training equipment, idea triggers and other conditions can also affect availability. English is used when a Russian string is missing. If neither translation is available, the original key is retained.

The bilingual usage notes summarize game data and contributions to Porcopedia (Ymir Wiki on Fandom, CC BY-NC-SA). The notes are paraphrased and translated. `data/sources.json` records the article title and revision for each wiki-based note, or the game version for notes based solely on game data. Gameplay values come from the game tables.

## Reference

**All** searches names, descriptions and effects in both languages. Filter by type to narrow the results. A technology or warrior card can take you to the tree or roster.

Building cards show base upkeep in coins and administration use for each tier. The tree shows icons for nonzero costs. Salaries and territory adjustments are separate. The two values come from fields 21 and 22 of the Ymir 1.0.0.77 building table, counting from zero.

Select an effect to find services, buildings, policies and technologies that provide it. For example, select Entertainment to see the Tavern and Theater. Each unit of Tavern service covers 40 people at satisfaction quality 1.

Service values come from the Ymir 1.0.0.77 resource table. The field mapping was inferred from the game descriptions and comparisons between services. Fields 47–53 cover culture, education, health, conflict, waste, administration and authority. Fields 65 and 70 cover state power and research points. These are base values. The actual health, education, conflict and waste effects depend on population access. The reference and Needs share consumption data from `data/consumption.json`. Additional service values are in `data/services.json`.

In Reference → Biomes, search for a biome or a resource. The two columns distinguish wild finds from farming or breeding. Select a resource to see the corresponding biomes. A dash means the game tables list no match. Local terrain and water still affect what you find.

Fish are listed for every biome with a shoreline. Small fish spawn along shores, while larger fish depend on local fishing spots (Ymir, New Dawn progress update, 9 November 2025).

## Population needs

Open **Needs** to compare the 45 goods and services assigned to nine needs in the Ymir 1.0.0.77 resource table. Search either language, select a group, or sort by name, people served or satisfaction quality. Set a quantity to see how many people can receive one ration each. The calculation assumes full distribution. The quality score describes satisfaction of that need. The actual Life Quality bonus depends on the population and the rest of its consumption.

The resource table supplies the rations, need and quality fields at zero-based indices 8, 75 and 76. Production uses fields 6 and 7 for workforce and output. Items sharing a material slot are alternatives. The producers include direct building outputs and water sources identified in the game's building descriptions. Special entries such as orc bacon are included. Services with no assigned need are excluded.

## Loading artwork

The tree starts with the common research icons. Hover over a technology or the Warriors button to preload relevant artwork. The roster loads visible portraits and about one extra row. Background preloading is disabled when the browser reports data saver or a 2G connection.

## Development and offline use

With Node.js 22.13 or newer, run `npm run dev` from the repository root and open `http://127.0.0.1:8080/`. This works without installing packages. Use a recent browser with support for JavaScript modules and JSON imports. The source page requires an HTTP server.

For a standalone file, run `npm ci` followed by `npm run offline`. Open `dist/Ymir-Tech-Tree.html` directly from disk. Rebuild it after editing the sources.

See CONTRIBUTING.md for the file map, examples and tests. GitHub Pages serves the root of the main branch directly. Keep the generated offline file out of Git.

## На русском

Вкладка **«Всё»** в справочнике ищет по названиям, описаниям и эффектам на обоих языках. Результаты можно отфильтровать по типу. Из карточки технологии можно перейти к дереву, из карточки воина — к отрядам.

В карточках зданий можно сравнить базовое содержание в монетах и расход администрации по тирам. В дереве значки показывают ненулевые расходы. Зарплаты и поправки на статус территории учитываются отдельно в игре.

Нажмите на эффект, чтобы найти связанные услуги, здания, политики и технологии. Например, «Развлечения» покажут таверну и театр. Единицы услуги таверны хватает на 40 человек при качестве удовлетворения 1. В карточках указаны базовые значения. Влияние на здоровье, образование, конфликты и потери зависит от доступности услуги для населения.

В разделе «Справочник → Биомы» можно искать биом или ресурс. В таблицах отдельно показано, что встречается в природе и что можно выращивать или разводить. Нажмите на ресурс, чтобы посмотреть подходящие биомы. Прочерк означает, что в таблицах игры нет такой связи. Мелкая рыба встречается у берегов водоёмов в любом биоме. Крупная рыба водится лишь на отдельных глубоководных участках.

Боевые характеристики башен можно посмотреть в справочнике зданий или раскрыть в карточке «Стража». Для Тёмной башни откройте её карточку в справочнике. Значения взяты из журнала Ymir 1.0.0.77.

В разделе «Потребности» собраны товары и услуги для девяти потребностей. Нажмите заголовок столбца, чтобы сравнить число порций или качество. Выберите товар и введите количество. Расчёт предполагает, что каждый получит одну порцию. Итоговая прибавка к качеству жизни зависит от обеспеченности населения и других потребностей.

В конце карточки каждой технологии есть «Применение». В основе подсказок лежат данные игры и материалы участников Porcopedia (Ymir Wiki на Fandom, CC BY-NC-SA). Названия статей и номера версий сохранены в `data/sources.json`.

Для локального запуска нужен Node.js версии 22.13 или новее. Выполните `npm run dev` и откройте `http://127.0.0.1:8080/`. Для работы без сервера выполните `npm ci`, затем `npm run offline`. Полученный файл `dist/Ymir-Tech-Tree.html` открывается двойным щелчком. Инструкция для участников проекта есть в CONTRIBUTING.md.

Для проекта показаны профессия, оптимальное число исследователей, базовая сложность и объём работы в очках исследования. Вклад дополнительных работников сверх оптимума снижается. «Объём знаний» показывает, сколько места займёт технология после изучения. В карточке технологии указаны базовая цена в монетах, необходимые предметы и базовое содержание проекта, если оно есть.

В таблице database_projects версии Ymir 1.0.0.77 найдено 197 проектов для 196 технологий. Для верховой езды доступны два варианта, с лошадьми или верблюдами. Проект лидерства сопоставлен по ключу, поскольку в нём нет прямой ссылки на технологию. У двух даров Палентира нет цены исследования.

Неофициальное дерево технологий Ymir 1.0.0.77. Кнопка **RU** переключает интерфейс, названия и описания на русский язык. Поиск работает сразу на двух языках. При сильном отдалении наведите курсор на значок, чтобы увидеть название и категорию. При выборе блока сначала открывается раздел «Анлок». Дерево остаётся на экране. Кнопка «Связи» показывает требования слева и следующие технологии справа. Кнопка «Вся цепочка» показывает всю цепочку требований. В разделе «Анлок» каждая запись показана отдельно, вместе с тиром и ссылками на другие необходимые технологии. Проверены 447 записей из семи таблиц игры и 573 прямых требования к технологиям. Тир указан у 182 построек. «Имущество» требуется для всех четырёх тиров большого дома, а «Строительство арок» только для IV. Если прямое открытие не указано, показаны следующие технологии и описание из игры.

Пунктирные стрелки обозначают альтернативы. Эпоха рассчитывается для собственного производства. Дерево учитывает требования технологий, материалы проекта и рабочие места исследователей. Для каждой постройки проверяется весь список материалов. Из подходящих вариантов выбирается самый ранний. Для ратуши нужны топоры (медный век), для магистрата — лопаты и доски (бронзовый век).

Если у технологии есть самостоятельное применение, здание с отдельным требованием более поздней эпохи не задерживает её. Например, «Налоги» открывают политики ещё до появления сборщика налогов, которому нужна обработка бронзы. «Отслеживание транзакций» ведёт к «Совету» уже в медном веке. Для политики «Чеканка» нужны «Валюта» и «Казначейство». Это бронзовый век. Пилы понадобятся для построек IV тира. Эпоха учитывается дальше по цепочке обязательных технологий. Материалы стройки не входят в цену исследования. Торговля, находки и условия появления идей не учитываются. Два дара Палентира показаны без эпохи.

Нажмите на материал, ресурс, политику или здание в карточке технологии, чтобы открыть запись в справочнике. Для здания сразу выбирается нужный тир. Стрелка вниз рядом с политикой или зданием раскрывает подробности прямо в дереве.

В разделе **«Воины»** можно искать по имени, предмету или технологии на обоих языках. Выберите портрет, чтобы увидеть базовые характеристики, технологию найма и количество предметов на одного бойца. Ссылки под предметами ведут к технологиям производства. Первый значок показывает силу воина. Наведите курсор на значок характеристики, чтобы увидеть название. Нажмите **«Сравнить»** в карточке воина и выберите второй портрет. Первый воин остаётся закреплённым при поиске. Стрелки меняют бойцов местами. Прочерк означает, что характеристика неприменима. Для трёх особых записей с отрицательным значением требования обычный наём не указан. Названия характеристик сопоставлены с числовыми полями по терминологии интерфейса игры. Значения в бою отдельно не проверялись.

В разделе «Анлок» у построек указаны размеры и материалы, а у хранилищ и домов также показаны ячейки хранения или число семей.

Во вкладке **«Битва»** заданы шансы на победу, средние потери, диапазон от 10-го до 90-го процентиля потерь и среднее число выживших. Стрельба начинается на максимальной дальности более дальнобойного отряда. Введите **Movement cost** пути от этой точки до противника. Пустое поле означает стоимость, равную начальной дальности. При нуле бой начинается врукопашную.

Укажите перепад высот на максимальной дальности. Положительное число означает, что выше левый отряд, отрицательное — правый. В модели склон равномерный, поэтому перепад уменьшается пропорционально оставшейся дистанции. У каждого отряда своя дальность стрельбы. На дистанции свыше 80% этой дальности базовая меткость снижается вдвое. В установленной Ymir 1.0.0.77 перепад высот делится на пять и даёт поправку к меткости от −5 до +2 и к урону от −3 до +3. Расчёт учитывает интервалы дальности, движение цели, размер группы стрелков, броню и вероятность смертельной раны по формулам обычной атаки этой версии.

Модель оценивает бой двух групп на открытой местности. Длительность шага принята равной 0,5. Стрелки в пределах дальности останавливаются, боезапас расходуется со средним темпом стрельбы. Отряды атакуют одновременно до гибели одной или обеих сторон. Форма маршрута, смена приказов, фланги, разгон, укрытия, ограничения строя и мораль не учитываются.

Во вкладке **«Экипировка и техи»** цены общие для обоих отрядов. Для верблюдов, копий и стёганых доспехов заданы 12, 1 и 11. Для остальных предметов взяты медианные цены предложений продавцов. Если предложений не было, богатство предмета умножено на медианное отношение цены к богатству для снаряжения с известной ценой. Можно ввести свою цену, включая ноль. Очистка поля возвращает исходную оценку. В справочнике ресурсов показан вклад единицы товара в богатство территории при правильном хранении.

Затраты учитывают численность отряда и рассчитаны по данным Ymir 1.0.0.77. Стоимость обучения равна десятикратному базовому содержанию снаряжения. В регулярной армии добавляется 0,3 на жалованье. Отдельные расходы на отряд, государственные запасы, политики и окончательное округление в игре в оценку не входят. Для особых юнитов без обычного найма показаны прочерки.

The footer uses locally bundled GitHub, Discord and Steam icons from [Simple Icons 13.21.0](https://github.com/simple-icons/simple-icons/tree/13.21.0) ([CC0](https://github.com/simple-icons/simple-icons/blob/13.21.0/LICENSE.md)). Brand names and marks belong to their respective owners.
