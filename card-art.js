// Offline illustrations. Each row follows the artwork from left to right.
// Only the first (canonical) term gets the built-in example. A saved example always wins.
(function (root) {
  const vocabulary = typeof module !== "undefined" ? require("./art-vocabulary.js") : root.BookArtVocabulary;
  const sheets = {
    study: [
      ["learn|learning|study|studying|learner|student|learned|education|knowledge", "Учёба у окна", "I learn a new word every morning."],
      ["teach|teacher|lesson|classroom|taught|explain|instruction", "Урок в классе", "He likes to teach geography."],
      ["support|help|assistance|assist|cooperation|teamwork|encourage|encouragement|rely on", "Рука помощи", "His support helped me reach the top."],
      ["strategy|strategic|plan|planning|anticipate|chess", "Шахматный ход", "A good strategy takes time to develop."],
      ["doubt|uncertain|uncertainty|unsure|hesitate|hesitation|confusion|confused", "Сомнение", "A sudden doubt stopped her."],
      ["frustration|frustrated|despair|stress|stressed|disappointed|disappointment|exhausted|burnout", "Трудный день", "He tore up the page in frustration."],
      ["kindness|kind|care|empathy|generous|generosity|compassion|gratitude", "Забота", "I will always remember her kindness."],
      ["reward|praise|recognition|award|proud|pride|admire|admiration|medal", "Заслуженная награда", "The medal was a reward for years of work."],
      ["goal|target|purpose|ambition|intention|objective|aim|goals", "Точно в цель", "She set a clear goal for the year."],
      ["solution|solve|problem|puzzle|figure out|understanding|understand", "Последняя деталь", "I finally found a solution to the puzzle."],
      ["agreement|deal|agree|contract|cooperate|trust|partnership|negotiate", "Рукопожатие", "They reached an agreement."],
      ["nurture|cultivate|foster|develop|development|potential|garden|gardener", "Забота о ростках", "Children need time to nurture their talents."],
      ["chapter|page|ink|candle|author|literature", "Книга при свечах", "I read one chapter before bed."],
      ["books|bookcase|bookshelf|tea|stack", "Книги у окна", "There were books all over the room."],
      ["imagination|imagine|dream|dreams|fiction|fantasy|inspiration", "Волшебная книга", "Stories feed the imagination."],
      ["reader|armchair|fireplace|cozy|cosy", "Вечер в библиотеке", "She was an avid reader."]
    ],
    life: [
      ["loss|losses|decline|downturn|financial crisis|recession|crash|panic|stock market crash", "Падение рынка", "A sudden drop in prices caused a loss."],
      ["increase|rise|gain|gains|revenue|accumulate|accumulation|rate of return", "Рост доходов", "We saw an increase in sales."],
      ["security|secure|safety|bank vault|gold|golden|safe deposit box|financial security", "Банковский сейф", "Savings gave her a sense of security."],
      ["luxury|expensive|millionaire|sports car|status|mansion|afford|luxurious", "Дорогая машина", "A sports car is a luxury."],
      ["competition|compete|competitive|rival|rivalry|runner|race|athlete", "Соперники на дорожке", "The competition was intense."],
      ["research|study closely|examine|investigate|detail|analysis|analyze|observe|observation", "Под лупой", "Our research began with a single leaf."],
      ["idea|insight|creative|creativity|innovation|invent|invention|discover|intelligence|brilliant", "Озарение", "An idea came to him in the middle of the night."],
      ["repair|fix|adjust|mechanism|precision|accurate|accuracy|clock", "Мастерская часовщика", "Can you repair this clock?"],
      ["prepare|preparation|store up|squirrel|acorn|prepared|plan ahead", "Запасы на зиму", "We need to prepare for winter."],
      ["protection|protect|shelter|insurance|umbrella|rain|rainy|precaution", "Зонт в дождь", "An umbrella offers protection from the rain."],
      ["consequence|consequences|impact|influence|effect|result|cause|outcome|chain reaction", "Цепная реакция", "Every choice has a consequence."],
      ["survive|survival|adversity|danger|overcome|hardship|cope with|dangerous|wave", "Парусник среди волн", "The crew fought to survive the storm."],
      ["perspective|point of view|viewpoint|outlook|vision|look ahead|binoculars", "Вид с высоты", "The view from the peak gave me a new perspective."],
      ["burden|pressure|overwhelmed|heavy|carry|load|responsibility|weight", "Тяжёлый груз", "He could barely carry the burden."],
      ["key|unlock|access|clue|keyhole", "Золотой ключ", "I found the key to the door."],
      ["question|ask|inquire|inquiry|discussion|conversation|discuss|participate", "Вопрос из зала", "She raised her hand to ask a question."]
    ],
    mind: [
      ["perseverance|persistence|determination|persevere|persist|tenacity", "Подъём в метель", "It took perseverance to reach the summit."],
      ["convince|persuade|persuasion", "Спор над картой", "I tried to convince him to take the safer route."],
      ["vividly|vivid|colourful|colorful|parrot", "Яркий попугай", "I vividly remember the colours of its wings."],
      ["unavoidable|inevitable|inevitably|inescapable|waterfall", "Лодка у водопада", "The current was too strong. The fall was unavoidable."],
      ["growth|grow|growth mindset|seedling|sprout", "Росток в скале", "Even a tiny crack leaves room for growth."],
      ["unalterable|unchangeable|immutable|fixed|fixed mindset|padlock|locked", "Сундук под замком", "He believed that his fate was unalterable."],
      ["thinking|think|thought|mindset|reflect|reflection|ponder", "Размышления при свечах", "He was thinking about the story he had just read."],
      ["highlight|highlighter|emphasize|emphasise", "Маркер на странице", "Highlight the most important sentence."],
      ["effort|struggle|strive|endeavour|endeavor", "Камень на склоне", "It took real effort to move the rock."],
      ["practice|practise|rehearse|violin|rehearsal", "Репетиция со скрипкой", "Daily practice made the difficult passage easier."],
      ["failure|fail|setback|broken|break", "Осколки вазы", "One failure does not mean you should give up."],
      ["success|succeed|achievement|achieve|win|victory|finish", "Финишная лента", "Her success came after years of training."],
      ["challenge|dare|bridge|cross", "Подвесной мост", "Crossing the bridge was my biggest challenge."],
      ["confidence|confident|self-confidence|lion", "Лев на рассвете", "He faced the crowd with quiet confidence."],
      ["focus|concentrate|concentration|attention|eagle", "Взгляд орла", "Keep your focus on the target."],
      ["skill|skills|mastery|craft|potter|ability|talent", "Руки гончара", "Shaping clay is a skill you can learn."]
    ],
    money: [
      ["savings|save money|saving|piggy bank|thrift|frugal", "Монета в копилке", "She kept her savings in a piggy bank."],
      ["wealth|wealthy|treasure|rich|riches", "Сокровища", "His wealth came from a single discovery."],
      ["debt|owe|loan|debts|borrow", "Кошелёк на цепи", "It took five years to pay off the debt."],
      ["spend|buy|pay|purchase|spending|market|price", "Покупка на рынке", "How much did you spend on fruit?"],
      ["budget|allocate|allocation|expenses", "Деньги по банкам", "We set a budget for the week."],
      ["investment|invest|investing|compound interest|compounding|returns", "Дерево из монет", "Their first investment grew over time."],
      ["risk|risky|take a risk|tightrope", "Канатоходец", "He knew the risk of crossing without a net."],
      ["luck|lucky|fortune|clover", "Четырёхлистный клевер", "She kept a clover for good luck."],
      ["patience|patient|wait|fishing|fisherman", "Рыбак у озера", "Fishing takes patience."],
      ["time|hourglass|deadline|time frame", "Песочные часы", "We are running out of time."],
      ["choice|choose|decision|decide|make up your mind|dilemma", "Развилка в лесу", "At the fork in the road, we had a choice."],
      ["freedom|free|independence|independent|escape|release", "Птица на воле", "The bird flew out into freedom."],
      ["change|transform|transformation|butterfly|adapt", "Бабочка и кокон", "The change from caterpillar to butterfly takes time."],
      ["mistake|error|erase|eraser|correct a mistake", "Ластик", "I rubbed out my mistake."],
      ["balance|scales|trade-off|weigh", "Весы", "Try to find a balance between work and rest."],
      ["opportunity|possibility|chance|open door", "Открытая дверь", "The new job gave me an opportunity to travel."]
    ],
    story: [
      ["burrow|rabbit|hole|rabbit hole", "Кролик в норе", "The rabbit hid in its burrow."],
      ["wander|roam|wandering|hike|hiker|trail", "Путник в горах", "I like to wander through the hills."],
      ["cloak|cape|mantle", "Алый плащ", "His cloak kept him warm."],
      ["glimpse|catch a glimpse|catch a glimpse of|peek", "Лиса за шторой", "I caught a glimpse of a fox through the curtains."],
      ["book|read|reading|library", "Книга при свечах", "I opened the book and began to read."],
      ["wizard|sorcerer|magic|magician", "Волшебник", "The wizard held a ball of light."],
      ["king|monarch|crown|throne", "Король на троне", "The king raised his hand."],
      ["whisper|whispering|secret", "Шёпот", "She spoke in a whisper."],
      ["river|stream|flow", "Горная река", "The river flows through the valley."],
      ["castle|fortress|palace", "Замок на вершине", "The castle stood high above the valley."],
      ["forest|woods|woodland|trees", "Солнечный лес", "A narrow path led into the forest."],
      ["house|home|cottage|hut", "Дом в горах", "Warm light filled the little house."],
      ["apple", "Яблоко", "She picked a red apple."],
      ["light|lantern|lamp|glow", "Свет фонаря", "The lantern gave off a warm light."],
      ["shadow|shade", "Длинная тень", "His shadow stretched across the path."],
      ["hill|hilltop", "Дерево на холме", "We climbed the hill at sunset."]
    ],
    detail: [
      ["certain|certainty|sure|definite", "Освещённый путь", "I was certain this was the right path."],
      ["interminable|endless|infinite|never-ending|forever", "Рельсы до горизонта", "The train journey seemed interminable."],
      ["unattainable|unreachable|out of reach|beyond reach", "Груша вне досягаемости", "The goal seemed unattainable at first."],
      ["obstacle|barrier|hurdle|obstruction|obstacles", "Дерево поперёк дороги", "A fallen tree was the only obstacle in our way."],
      ["habit|routine|daily|journal", "Утренний дневник", "Writing every morning became a habit."],
      ["progress|improve|improvement|advance|stairs|staircase", "Ступени вверх", "We made progress one step at a time."],
      ["curiosity|curious|explore|discover|telescope", "Наблюдение за звёздами", "Curiosity led him to study the stars."],
      ["courage|brave|bravery|bold|fearless", "Мышь перед кошкой", "It took courage to face the cat."],
      ["calm|peace|quiet|stillness|tranquil|lake", "Тихое озеро", "The lake was calm at dawn."],
      ["storm|lightning|thunderstorm|turbulence|volatility", "Гроза в море", "A storm was coming."],
      ["memory|remember|recall|memories|reminisce", "Семейное фото", "The photo brought back a happy memory."],
      ["pencil|write|writing", "Карандаш", "I wrote a note in pencil."]
    ],
    atlas: [
      ["sunset","Закат"], ["cat","Кошка"], ["moon","Луна"], ["sunflower","Подсолнух"],
      ["lighthouse","Маяк"], ["city|town","Город"], null, ["sailboat|sail","Парусник"],
      null, ["tiger","Тигр"], ["gate","Ворота"], ["balloon","Воздушный шар"],
      ["flower|flowers","Цветы"], ["aurora|northern lights","Северное сияние"], ["fox","Лиса"], ["mountain|mountains","Горы"]
    ],
    scenes: [
      null, null, null, null, null, ["door","Дверь"], null, null,
      null, null, null, null, ["journey|travel|trip","Путешествие"], null, null, ["money|cash|coins|coin","Монеты"]
    ]
  };

  // Short cues explain the visual metaphor after the learner reveals the answer.
  const cues = {
    perseverance:"Даже в метель он продолжает подъём.",
    convince:"Он показывает на карте, почему его путь лучше.",
    vividly:"Цвета такие яркие, что помнишь каждое перо.",
    unavoidable:"Течение уже несёт лодку к водопаду.",
    growth:"Даже в камне росток нашёл место, чтобы вырасти.",
    unalterable:"Замок закрыт, и ключа больше нет.",
    thinking:"Он отложил книгу и обдумывает прочитанное.",
    highlight:"Яркая полоса выделяет важную строку.",
    effort:"Чтобы сдвинуть камень, нужны все силы.",
    practice:"Она повторяет один и тот же такт каждый день.",
    failure:"Ваза разбилась. Придётся начать заново.",
    success:"После долгих тренировок он финишировал первым.",
    challenge:"Дальше путь идёт по шаткому мосту.",
    confidence:"Лев смотрит вперёд без тени сомнения.",
    focus:"Всё внимание орла приковано к одной точке.",
    skill:"Руки гончара помнят сотни таких движений.",
    savings:"По монете в день, и копилка наполняется.",
    debt:"Долг тянет кошелёк вниз, как тяжёлая гиря.",
    budget:"У каждой банки своё назначение.",
    investment:"Сегодня сажаешь семечко, завтра собираешь плоды.",
    risk:"Один неверный шаг, и можно сорваться.",
    luck:"Найти четыре листочка вместо трёх — редкая удача.",
    patience:"Рыбак ждёт поклёвки уже несколько часов.",
    choice:"Две тропы. По какой пойти?",
    freedom:"Дверца открыта, и птица летит куда хочет.",
    change:"Из куколки появляется бабочка.",
    balance:"Обе чаши весов на одном уровне.",
    opportunity:"За открытой дверью начинается новый путь.",
    glimpse:"Лиса мелькнула в просвете между шторами.",
    certain:"Он точно знает, куда ведёт тропа.",
    interminable:"Рельсы уходят вдаль, и конца им не видно.",
    unattainable:"Груша совсем рядом, но до неё не дотянуться.",
    obstacle:"Путь преградило упавшее дерево.",
    habit:"Каждое утро начинается с кофе и дневника.",
    progress:"С каждой ступенью ты ближе к цели.",
    curiosity:"Ему хочется узнать, что там, среди звёзд.",
    courage:"Мышонок не отступает перед кошкой.",
    calm:"На озере ни одной волны.",
    memory:"Старое фото напоминает о детстве."
  };

  // Generated sheets are not perfectly uniform. Measure each boundary and inset the crop.
  const layouts = {
    detail: [[0,315,631,946,1262], [0,310,606,904,1246]],
    money: [[0,311,624,937,1247], [0,311,624,934,1261]],
    story: [[0,315,624,936,1247], [0,312,631,943,1261]]
  };
  function tile(sheet, index) {
    const [x,y] = layouts[sheet] || [[0,384,768,1152,1536], [0,256,512,768,1024]];
    const col = index % 4, row = Math.floor(index / 4);
    const width = x[col+1]-x[col]-14, height = y[row+1]-y[row]-14;
    return {sheet, index, aspect: width/height,
      rect: [(x[col]+7)/x[4], (y[row]+7)/y[4], width/x[4], height/y[4]]};
  }

  const byTerm = new Map(), choices = [];
  for (const [sheet, rows] of Object.entries(sheets)) {
    rows.forEach((row,index) => {
      if (!row) return;
      const [terms, label, example] = row;
      const keys = terms.split("|");
      const entry = {...tile(sheet,index), id:keys[0], label, example};
      choices.push(entry);
      keys.forEach(key => byTerm.set(key, entry));
    });
  }

  const normalize = text => String(text || "").trim().toLowerCase().replace(/\s+/g, " ");
  // Ambiguous terms should not get an illustration for a different sense.
  const otherSense = {
    light:/л[её]гк|л[её]гок/, book:/брониров|заказ/, patient:/пациент|больн/,
    change:/сдач|мелоч/, certain:/некотор|некий/, practice:/практик[ау] врача/,
    free:/бесплат/, focus:/фокусник/,
    highlight:/событи|момент|изюминк/, fixed:/отремонтир|исправл/,
    fortune:/богат|состоян/, reflection:/отраж/
  };
  function resolve(word) {
    const raw = normalize(word.en);
    const key = raw.replace(/^(?:to|a|an|the) /, "");
    const mismatch = Object.hasOwn(otherSense, key) && otherSense[key].test(normalize(word.ru));
    const automatic = mismatch || raw === "to book" ? null : byTerm.get(key) || byTerm.get(vocabulary.match(word));
    const chosen = byTerm.get(word.art);
    if (word.art !== "cover" && (chosen || automatic)) {
      const scene = chosen || automatic;
      return {...scene, cue:cues[scene.id], example:scene === automatic && key === scene.id ? scene.example : undefined};
    }
    // Unknown words and old "cover" preferences get a reading scene, never an invented definition.
    const variant = Array.from(raw).reduce((n,c) => (n * 31 + c.codePointAt(0)) >>> 0, 0) % 4;
    return {...tile("study",12 + variant), id:"cover", label:"Книжная сцена"};
  }

  const api = {choices, resolve, tile};
  if (typeof module !== "undefined") module.exports = api;
  else root.BookArt = api;
})(typeof window === "undefined" ? globalThis : window);
