const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const {match} = require("./art-vocabulary.js");
const {choices} = require("./card-art.js");

test("extra vocabulary points to real scenes for growth and finance", () => {
  const scenes = new Set(choices.map(scene => scene.id));
  for (const [en, expected] of [
    ["persevered", "perseverance"], ["sticking with it", "perseverance"],
    ["make an effort", "effort"], ["put in the effort", "effort"],
    ["have second thoughts", "thinking"], ["turning point", "choice"],
    ["challenges", "challenge"], ["take on a challenge", "challenge"],
    ["self-discipline", "habit"], ["learn from your mistakes", "mistake"],
    ["compound returns", "investment"], ["put money aside", "savings"],
    ["paid off a loan", "debt"], ["to take risks", "risk"],
    ["financial independence", "freedom"], ["diversification", "budget"],
    ["net worth", "wealth"], ["save up", "savings"], ["pay off debt", "debt"],
    ["TO   MAKE up one’s mind", "choice"], ["decision‑making", "choice"],
    ["a  kitten", "cat"], ["bought", "spend"], ["the foxes", "fox"]
  ]) {
    assert(scenes.has(expected), expected);
    assert.equal(match({en}), expected, en);
  }
});

test("Russian synonyms match whole glosses, including ё and multiple translations", () => {
  for (const [en, ru, expected] of [
    ["doggedness", "непоколебимость, настойчивость; упорство", "perseverance"],
    ["highlight a passage", "ПОДЧЁРКИВАТЬ", "highlight"],
    ["nest egg", "накопления / сбережения", "savings"],
    ["interest", "проценты", "investment"],
    ["fiscal autonomy", "финансовая\u00a0 независимость", "freedom"],
    ["to attain one's goal", "достичь цели", "success"],
    ["the  eagle", "орёл", "focus"],
    ["currency notes", "деньги\nналичные", "money"],
    ["book", "книга", "book"], ["light", "свет", "light"]
  ]) assert.equal(match({en,ru}), expected, en);
});

test("unknown terms, partial matches and incompatible meanings stay unmatched", () => {
  for (const [en, ru] of [
    ["kingdom"], ["delight"], ["bookcase"], ["swordfish"], ["overtaking"],
    ["constructor"], ["__proto__"], ["to book"], ["light", "лёгкий"],
    ["change", "сдача"], ["highlight", "главное событие"], ["book", "забронировать"],
    ["interest", "интерес"],
    ["patient", "пациент"], ["free", "бесплатный"], ["grit", "песок"],
    ["wealth", "долг"], ["banks", "деньги; река"], ["notion", "неудачник"],
    ["burnout", "истощение сил"], ["counterfeit", "фальшивые деньги"]
  ]) assert.equal(match({en,ru}), null, en);
  assert.equal(match(null),null);
});

test("the standalone browser script also works without network APIs", () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(require.resolve("./art-vocabulary.js"), "utf8"), {window});
  assert.equal(window.BookArtVocabulary.match({en:"making progress"}), "progress");
});
