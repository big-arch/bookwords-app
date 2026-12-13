// Extra spellings, inflections, expressions and Russian senses for the local art catalog.
// Each entry is a whole dictionary term, not a substring or a guessed word stem.
(function (root) {
  const groups = {
    learn: "learning new things|learnt|study hard|учиться|учить|обучение|учеба|образование|знание|знания|ученик|студент",
    teach: "teaching|teachers|преподавать|обучать|преподавание|учитель|преподаватель|объяснять|урок",
    support: "supported|supportive|поддержка|помощь|помогать|поддерживать|сотрудничество|взаимопомощь",
    strategy: "strategies|стратегия|стратегии|план|планирование|шахматы",
    doubt: "doubts|doubtful|сомневаться|сомнение|сомнения|неуверенность|неопределенность|колебаться",
    frustration: "frustrating|discouraged|разочарование|разочарованный|стресс|отчаяние|выгорание",
    kindness: "compassionate|доброта|забота|благодарность|сострадание|сочувствие|щедрость",
    reward: "rewarding|rewarded|награждать|награда|признание|гордость|хвалить|похвала|вознаграждение",
    goal: "aiming|set a goal|целиться|цель|цели|поставить цель|мишень|намерение|стремление",
    solution: "solutions|problem solving|головоломка|решить задачу|решение проблемы|разобраться|понимание",
    agreement: "agreed|reach an agreement|согласие|соглашение|договор|сделка|договориться|партнерство|доверие",
    nurture: "developing|developed|развивать|развитие|потенциал|взращивать|культивировать|садовник",
    chapter: "chapters|глава книги|страница|свеча|литература",
    imagination: "imaginative|воображение|представлять|мечтать|мечта|вдохновение|фантазия",
    loss: "lose money|потеря|потери|убыток|убытки|потерять деньги|спад|рецессия|кризис|паника",
    increase: "increased|growing income|прирост|увеличение|увеличивать|рост доходов|накопление|выручка",
    security: "защищенность|финансовая безопасность|безопасность|золото|сейф",
    luxury: "luxurious lifestyle|роскошь|роскошный|дорогостоящий|миллионер|особняк|статус",
    competition: "competing|competitor|конкуренция|соревнование|соревноваться|соперник|гонка|бегун",
    research: "researcher|examination|изучать|исследование|исследовать|наблюдение|анализ|анализировать",
    idea: "ideas|innovative|идея|изобретение|озарение|инновация|творчество|интеллект|изобретать",
    repair: "repaired|починить|ремонтировать|ремонт|исправлять|точность|механизм",
    prepare: "preparing|подготовка|подготовиться|готовиться|белка|желудь",
    protection: "protected|защита|защищать|страховка|страхование|зонт|дождь|убежище",
    consequence: "effects|последствия|последствие|эффект|влияние|результат|причина|цепная реакция",
    survive: "survived|overcoming|выживание|выжить|опасность|преодолевать|трудности|справляться|волна",
    perspective: "viewpoints|перспектива|точка зрения|кругозор|бинокль|взгляд на жизнь",
    burden: "тяжесть|груз|бремя|ноша|давление|ответственность|нести",
    key: "unlocked|ключ|подсказка|разгадка|отпереть|доступ",
    question: "questions|ask a question|вопрос|вопросы|спрашивать|задать вопрос|обсуждать|обсуждение",
    perseverance: "perseveres|persevered|persevering|persists|persisted|persisting|persistent|persistently|" +
      "determined|tenacious|resilience|resilient|endurance|grit|willpower|keep going|stick with it|" +
      "sticking with it|don't give up|never give up|push through|keep trying|carry on trying|" +
      "настойчивость|упорство|упорный|упорно|настойчивый|настойчиво|стойкость|целеустремленность|" +
      "целеустремленный|сила воли|выносливость|проявлять настойчивость|не сдаваться|продолжать попытки",
    convince: "convinces|convincing|convincingly|persuades|persuaded|persuading|persuasive|talk someone into|" +
      "win someone over|make a case for|" +
      "убеждать|убедить|переубедить|убеждать кого-либо|уговаривать|уговорить|склонить к своему мнению|" +
      "убедительный|убедительно",
    vividly: "vividness|vivid colours|vivid colors|brightly coloured|brightly colored|parrots|" +
      "ярко|красочно|яркий|красочный|разноцветный|яркость|яркие краски|попугай",
    unavoidable: "unavoidably|inescapably|inevitability|cannot be avoided|can't be avoided|waterfalls|" +
      "неизбежный|неизбежно|неизбежность|неминуемый|неминуемо|неотвратимый|неотвратимо|невозможно избежать|" +
      "водопад",
    growth: "grows|growing|grew|grown|grow up|grew up|grown up|personal growth|personal development|" +
      "self development|development|developing|flourish|flourishing|thrive|thriving|seedlings|sprouts|sprouted|" +
      "sprouting|" +
      "рост|расти|вырасти|взрослеть|личностный рост|личное развитие|развитие|развиваться|саморазвитие|" +
      "мышление роста|установка на рост|установка на развитие|росток|прорастать",
    unalterable: "unchanging|unalterably|irrevocable|unchanged|inflexible|rigid mindset|set in stone|lock up|" +
      "padlocks|" +
      "неизменный|неизменяемый|неизменно|нерушимый|не подлежащий изменению|фиксированное мышление|" +
      "установка на данность|установка на заданность|навесной замок|запертый|под замком",
    thinking: "thinks|thoughts|mindsets|thoughtful|thoughtfully|thought process|way of thinking|mindset shift|" +
      "critical thinking|introspection|insight|reasoning|consider|considering|considered|contemplate|" +
      "contemplating|contemplation|pondering|pondered|think about|think over|think through|give it some thought|" +
      "rethink|reconsider|have second thoughts|reflect on|" +
      "мышление|образ мышления|мысль|мысли|думать|подумать|размышлять|размышление|размышления|обдумывать|" +
      "обдумать|задуматься|задумчивый|вдумчивый|задумчиво|переосмыслить|умозаключение|ход мыслей|самоанализ",
    highlight: "highlighted|highlighting|underline|underlined|underlining|emphasis|emphasized|emphasised|" +
      "emphasizing|emphasising|put emphasis on|draw attention to|" +
      "выделить|выделять|подчеркнуть|подчеркивать|акцентировать|акцентировать внимание|обратить внимание на|" +
      "маркер|текстовыделитель",
    effort: "efforts|make an effort|made an effort|making an effort|make every effort|put in effort|" +
      "put in the effort|hard work|work hard|working hard|worked hard|struggles|struggled|struggling|striving|" +
      "strived|strove|striven|strive for|exertion|exert oneself|" +
      "усилие|усилия|старание|стараться|стремиться|бороться|прилагать усилия|приложить усилия|приложить усилие|" +
      "прилагать усилие|упорный труд|тяжелая работа|трудиться|изо всех сил",
    practice: "practiced|practised|practicing|practising|deliberate practice|rehearsed|rehearsing|rehearsals|" +
      "training|repeat|repetition|violins|violinist|" +
      "практика|практиковаться|упражняться|тренироваться|тренировка|повторение|репетиция|репетировать|скрипка|" +
      "скрипач|скрипачка",
    failure: "failures|fails|failed|failing|setbacks|defeat|unsuccessful|fall short|broke into pieces|shattered|" +
      "break into pieces|" +
      "неудача|неудачи|провал|потерпеть неудачу|терпеть неудачу|провалиться|потерпеть поражение|поражение|" +
      "остаться ни с чем|разбить|разбитый|осколки",
    success: "successes|successful|successfully|succeeds|succeeded|succeeding|achieves|achieved|achieving|" +
      "achievements|accomplish|accomplished|accomplishment|accomplishments|win a race|won|winner|winning|" +
      "victories|finish line|cross the finish line|reach a goal|achieve a goal|" +
      "успех|успехи|успешный|успешно|преуспеть|добиться успеха|достижение|достижения|добиваться|достичь цели|" +
      "победа|победить|побеждать|победитель|выиграть|выигрывать|финиш",
    challenge: "challenges|challenging|take on a challenge|accept a challenge|face a challenge|" +
      "rise to the challenge|step out of your comfort zone|bridges|rope bridge|crossing a bridge|" +
      "вызов|вызовы|испытание|испытания|трудная задача|сложная задача|бросить вызов|принять вызов|" +
      "принимать вызов|выйти из зоны комфорта|мост|подвесной мост",
    confidence: "confidently|self confident|self assurance|self assured|self belief|believe in yourself|" +
      "believe in oneself|lions|" +
      "уверенность в себе|уверенный в себе|самоуверенность|вера в себя|верить в себя|уверенно|лев",
    focus: "focused|focussed|focusing|focussing|focus on|focused on|concentrate on|concentrating|" +
      "concentrated attention|pay attention|pay attention to|undivided attention|eagles|" +
      "внимание|концентрация внимания|сосредоточенность|сосредоточиться|сосредоточиться на|сосредотачиваться|" +
      "сосредоточенный|сконцентрироваться|уделять внимание|орел",
    skill: "skillful|skilful|skilled|abilities|capability|capabilities|expertise|competence|proficiency|talents|" +
      "talented|gifted|aptitude|craftsmanship|pottery|" +
      "навык|навыки|умение|умения|способность|способности|мастерство|искусный|умелый|талант|талантливый|" +
      "одаренный|одаренность|квалификация|ремесло|гончар",

    savings: "save up|save up for|saving up|saved up|save for a rainy day|set money aside|put money aside|" +
      "rainy day fund|emergency fund|frugality|thrifty|saving money|save more|" +
      "копить|накопить|откладывать деньги|отложить деньги|сберегать|сбережения|накопления|накопить денег|" +
      "экономить|экономить деньги|бережливый|бережливость|копилка|финансовая подушка",
    wealth: "wealthier|wealthiest|richer|richest|prosperity|prosperous|affluent|affluence|build wealth|" +
      "building wealth|get rich|getting rich|stay rich|staying rich|accumulate wealth|wealth accumulation|" +
      "net worth|treasures|treasure chest|" +
      "богатство|богатый|богатеть|разбогатеть|состоятельный|благосостояние|процветание|достаток|" +
      "накопление богатства|чистая стоимость активов|сокровище|сокровища",
    debt: "indebted|indebtedness|in debt|get into debt|pay off debt|pay off a loan|paid off a loan|owe money|" +
      "owes|owed|borrowed|borrowing|borrow money|loans|mortgage|credit card debt|" +
      "долг|долги|в долг|быть в долгах|задолженность|долговая нагрузка|кредит|заем|ссуда|ипотека|брать в долг|" +
      "занять деньги|одолжить у кого-либо|погасить долг|погасить кредит",
    spend: "spends|spent money|spend money|buying|buys|bought|pay for|paying for|paid for|purchases|purchased|" +
      "purchasing|shopping|afford|can afford|salesperson|" +
      "тратить|потратить|тратить деньги|расходовать|платить|оплачивать|заплатить|купить|покупать|покупка|" +
      "покупки|цена|торговля|покупатель|продавец",
    budget: "budgeting|budgets|set a budget|on a budget|household budget|expense|expenditure|expenditures|" +
      "spending plan|cost of living|allocated|allocating|diversify|diversification|asset allocation|" +
      "бюджет|семейный бюджет|составлять бюджет|расходы|траты|затраты|распределять средства|" +
      "распределение средств|распределение активов|диверсификация",
    investment: "investments|investor|investors|invested|invests|invest in|invest money|investing money|" +
      "reinvest|reinvestment|compound returns|compounded interest|rate of return|return on investment|dividend|" +
      "dividends|portfolio|investment portfolio|asset|assets|capital gains|profit|profits|profitable|" +
      "profitability|long term investing|" +
      "инвестиция|инвестиции|инвестор|инвестировать|вкладывать деньги|вложение|вложения|проценты|" +
      "проценты по депозиту|сложный процент|сложные проценты|проценты по вкладу|доходность|прибыль|прибыльный|" +
      "дивиденды|инвестиционный портфель|активы|прирост капитала",
    risk: "risks|risking|risked|take risks|take a chance|take chances|taking risks|taking a risk|risk taking|" +
      "risk tolerance|risk management|danger|dangerous|uncertainty|uncertain|precarious|walk a tightrope|" +
      "риск|риски|рискованный|рискованно|рисковать|рискнуть|идти на риск|готовность к риску|опасность|опасный|" +
      "неопределенность|канатоходец",
    luck: "luckily|fortunate|fortunately|good luck|stroke of luck|fortunate coincidence|pure luck|by chance|" +
      "four leaf clover|" +
      "удача|удачный|удачливый|везение|везучий|повезло|к счастью|счастливая случайность|" +
      "по счастливой случайности|клевер|четырехлистный клевер",
    patience: "patiently|waiting|waited|wait for|be patient|wait patiently|delayed gratification|" +
      "delay gratification|fishermen|" +
      "терпение|терпеливый|терпеливо|ждать|ожидать|дождаться|набраться терпения|отложенное удовольствие|" +
      "отсроченное вознаграждение|рыбалка|рыбак",
    time: "timing|time horizon|over time|in the long run|in the short run|long term|short term|long run|" +
      "short run|lifetime|meanwhile|eventually|duration|deadlines|time limit|run out of time|take time|" +
      "takes time|spend time|waste time|" +
      "время|со временем|в течение долгого времени|срок|сроки|крайний срок|продолжительность|долгосрочный|" +
      "краткосрочный|в долгосрочной перспективе|тратить время|песочные часы",
    choice: "choices|chooses|chose|chosen|choosing|choose between|decisions|decision making|make a decision|" +
      "made a decision|making a decision|make a choice|make up my mind|make up one's mind|make up his mind|" +
      "make up her mind|deciding|decided|alternative|alternatives|turning point|crossroads|" +
      "выбор|выбирать|выбрать|принятие решений|принять решение|принимать решение|решиться|определиться|" +
      "альтернатива|дилемма|поворотный момент|развилка|перепутье",
    freedom: "financial freedom|financial independence|autonomy|liberty|break free|set free|escaped|escaping|" +
      "liberation|independently|" +
      "свобода|свободный|свободно|независимость|независимый|финансовая независимость|финансовая свобода|" +
      "самостоятельность|освободить|освобождение|освободиться|сбежать|вырваться на свободу",
    change: "changes|changed|changing|changeable|transforming|transformed|adaptation|adaptable|adaptability|" +
      "adapted|adapting|evolve|evolving|metamorphosis|butterflies|" +
      "изменение|изменения|изменить|измениться|меняться|менять|перемена|перемены|преобразование|превращаться|" +
      "превратиться|превращение|адаптация|адаптироваться|приспособиться|бабочка",
    mistake: "mistakes|errors|make a mistake|made a mistake|make mistakes|learn from mistakes|" +
      "learn from your mistakes|learn from one's mistakes|correct mistakes|miscalculation|erase a mistake|" +
      "ошибка|ошибки|допустить ошибку|ошибиться|ошибаться|совершить ошибку|учиться на ошибках|" +
      "учиться на своих ошибках|исправить ошибку|ластик|стереть",
    balance: "balanced|balancing|trade offs|tradeoff|tradeoffs|equilibrium|weigh up|weigh the pros and cons|" +
      "strike a balance|find a balance|" +
      "весы|равновесие|взвесить все за и против|сбалансированный|найти баланс|сохранять равновесие|взвешивать|" +
      "взвесить|компромисс",
    opportunity: "opportunities|possibilities|potential|chances|seize an opportunity|take advantage of|" +
      "open up opportunities|opportunity to learn|" +
      "возможность|возможности|шанс|потенциал|перспектива|воспользоваться возможностью|открывать возможности",

    burrow: "rabbits|burrows|bunny|нора|норка кролика|кролик|кроличья нора",
    wander: "wandered|wanders|wanderer|wandering around|roamed|roaming|hiked|hiking|hikers|" +
      "бродить|странствовать|скитаться|забрести|пеший поход|путник",
    cloak: "cloaks|hooded cloak|плащ|накидка|мантия",
    glimpse: "glimpsed|glimpsing|caught a glimpse of|catch sight of|glance|" +
      "беглый взгляд|взглянуть мельком|мельком увидеть|увидеть мельком|мельком|промелькнуть",
    book: "reader|readers|libraries|read a book|open a book|книга|книги|читать|чтение|читатель|библиотека",
    wizard: "wizards|sorcerers|wizardry|magical|волшебник|маг|чародей|волшебство|магия",
    king: "kings|monarchs|royalty|король|короли|монарх|корона|трон",
    whisper: "whispers|whispered|in a whisper|secrets|шепот|шептать|прошептать|шепотом|тайна|секрет",
    river: "rivers|riverbank|brook|река|реки|речка|ручей|течение реки",
    castle: "castles|fortresses|palaces|крепость|дворец|старинный замок",
    forest: "forests|pine forest|tree|лес|леса|дерево|деревья|роща|чаща",
    house: "houses|homes|cottages|huts|дом|дома|домик|хижина|коттедж",
    apple: "apples|red apple|яблоко|яблоки",
    light: "lanterns|lamps|lamplight|candlelight|фонарь|лампа|свет|свечение|свет фонаря",
    shadow: "shadows|тень|тени",
    hill: "hills|hillside|холм|холмы|склон холма",
    certain: "certainly|definitely|surely|for sure|for certain|be sure|be certain|" +
      "определенно|несомненно|наверняка|быть уверенным",
    interminable: "endlessly|eternity|eternal|infinitely|limitless|boundless|" +
      "бесконечный|бесконечно|бесконечность|безграничный|бескрайний|вечность|нескончаемый",
    unattainable: "inaccessible|out of one's reach|beyond my reach|" +
      "недостижимый|недосягаемый|вне досягаемости|не дотянуться",
    obstacle: "barriers|hurdles|roadblock|roadblocks|hindrance|impediment|hindrances|impediments|" +
      "overcome obstacles|" +
      "препятствие|препятствия|барьер|помеха|преграда|преграды|препона|преодолеть препятствия",
    habit: "habits|habitual|daily routine|self discipline|form a habit|develop a habit|build a habit|" +
      "привычка|привычки|распорядок дня|утренний ритуал|самодисциплина|привычный|выработать привычку|дневник",
    progress: "progressing|make progress|making progress|improvements|improves|improving|improved|" +
      "self improvement|get better|move forward|moving forward|step by step|gradually|" +
      "прогресс|продвижение вперед|добиваться прогресса|улучшить|улучшать|улучшаться|улучшение|" +
      "совершенствоваться|самосовершенствование|шаг за шагом|постепенно|лестница|ступени",
    curiosity: "curiously|inquisitive|exploration|exploring|explored|discovery|discoveries|discovered|" +
      "любопытство|любопытный|любознательность|любознательный|исследовать|исследование|открытие|телескоп",
    courage: "courageous|courageously|bravely|fearlessness|face your fears|take courage|" +
      "смелость|мужество|храбрость|отвага|смелый|храбрый|смело|отважный|бесстрашный",
    calm: "calmly|calmness|calm down|peaceful|peace of mind|serenity|tranquility|tranquillity|lakes|" +
      "спокойствие|спокойный|спокойно|успокоиться|покой|умиротворение|душевное спокойствие|безмятежность|тишина|" +
      "озеро",
    storm: "storms|stormy|thunderstorms|volatile|market volatility|" +
      "шторм|буря|гроза|молния|волатильность|нестабильность",
    memory: "remembers|remembered|remembering|recalled|recollection|recollections|nostalgia|childhood memories|" +
      "in retrospect|" +
      "память|помнить|запомнить|вспомнить|вспоминать|воспоминание|воспоминания|ностальгия",
    pencil: "pencils|wrote|written|writes|карандаш|карандаши|писать|написать",
    sunset: "sunsets|dusk|закат|заход солнца",
    cat: "cats|kitten|kittens|кот|кошка|кошки|котенок",
    moon: "moonlight|full moon|луна|лунный свет|полнолуние",
    sunflower: "sunflowers|подсолнух|подсолнечник",
    lighthouse: "lighthouses|маяк",
    city: "cities|towns|город|города",
    sailboat: "sailboats|sailing boat|парусник|парусная лодка",
    tiger: "tigers|тигр|тигры",
    gate: "gates|ворота|калитка",
    balloon: "balloons|hot air balloon|воздушный шар",
    flower: "blossom|blossoms|цветок|цветы|цветение",
    aurora: "aurora borealis|северное сияние|полярное сияние",
    fox: "foxes|лиса|лисица",
    mountain: "mountain range|summit|mountaintop|гора|горы|вершина|горная вершина",
    door: "doors|doorway|дверь|двери|дверной проем",
    journey: "journeys|trips|travels|travelling|traveling|travelled|traveled|путешествие|путешествовать|поездка",
    money: "currency|income|earnings|salary|wages|earn money|make money|personal finance|financial resources|" +
      "деньги|наличные|монета|монеты|валюта|денежные средства|доход|доходы|зарплата|заработок|" +
      "зарабатывать деньги"
  };

  function normalize(text) {
    return String(text || "").toLowerCase().replace(/ё/g, "е")
      .replace(/[’‘]/g, "'").replace(/[-‐‑]/g, " ").replace(/\s+/g, " ").trim();
  }
  const terms = new Map();
  for (const [id, aliases] of Object.entries(groups)) {
    terms.set(id, id);
    for (const alias of aliases.split("|")) terms.set(normalize(alias), id);
  }

  // Do not infer the sense of a polysemous English entry if the supplied
  // Russian gloss does not confirm it (e.g. "light" meaning "лёгкий").
  const ambiguous = new Set([
    "light", "book", "highlight", "change", "certain", "practice", "focus",
    "balance", "asset", "assets", "grit", "won", "gate", "gifted", "trips",
    "considered", "training", "timing", "highlighted", "shadow", "budget"
  ]);

  function match(word) {
    const raw = normalize(word?.en);
    if (!raw || raw === "to book") return null;
    const key = raw.replace(/^(?:to|a|an|the) /, "");
    const term = terms.get(key);
    const meanings = String(word.ru || "").split(/[,;|/\n]/).map(normalize)
      .filter(value => /[а-я]/.test(value));
    const senses = new Set(meanings.map(value => terms.get(value)).filter(Boolean));
    // A translation from another sense or two incompatible glosses should never
    // force a picture. A single exact Russian gloss can rescue an unknown term.
    if (senses.size > 1 || (term && senses.size && !senses.has(term))) return null;
    if (senses.size) return senses.values().next().value;
    if (meanings.length && ambiguous.has(key)) return null;
    return term || null;
  }

  const api = {match};
  if (typeof module !== "undefined") module.exports = api;
  else root.BookArtVocabulary = api;
})(typeof window === "undefined" ? globalThis : window);
