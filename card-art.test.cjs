const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const art = require("./card-art.js");

test("art matches complete terms and explicitly supported phrases", () => {
  for (const [en,id] of [
    ["thinking","thinking"], ["Highlight","highlight"], [" to   convince ", "convince"],
    ["a burrow","burrow"], ["the king","king"], ["fixed mindset","unalterable"],
    ["make up your mind","choice"], ["interminable","interminable"],
    ["kingdom","cover"], ["delight","cover"], ["bookcase","cover"],
    ["constructor","cover"], ["__proto__","cover"]
  ]) assert.equal(art.resolve({en}).id,id,en);
});

test("a conflicting meaning cannot supply the wrong illustration or sample sentence", () => {
  for (const [en,ru] of [["light","лёгкий"],["book","забронировать"],["patient","пациент"],
    ["change","сдача"],["free","бесплатный"],["highlight","главное событие"]]) {
    const match = art.resolve({en,ru});
    assert.equal(match.id,"cover");
    assert.equal(match.example,undefined);
  }
  assert.equal(art.resolve({en:"light",ru:"свет"}).id,"light");
  assert.equal(art.resolve({en:"to book"}).id,"cover");
});

test("manual choice survives serialization and automatic mode can be restored", () => {
  const word = {en:"thinking",ru:"мышление",art:"growth"};
  const result = art.resolve(JSON.parse(JSON.stringify(word)));
  assert.equal(result.id,"growth");
  assert.equal(result.example,undefined);
  assert.equal(art.resolve({...word,art:"cover"}).initials,"T");
  for (const value of ["", undefined, "<img>", "unknown-sheet"]) {
    assert.equal(art.resolve({...word,art:value}).id,"thinking");
  }
  assert.equal(art.resolve({en:"going to"}).initials,"GT");
  assert.equal(art.resolve({en:"persuade"}).example,undefined);
});

test("each illustration is available offline and its crop stays inside its own sheet", () => {
  const css = fs.readFileSync(require.resolve("./cards.css"),"utf8");
  const sw = fs.readFileSync(require.resolve("./sw.js"),"utf8");
  const ids = new Set();
  for (const {sheet, id, index, rect, example} of art.choices) {
    assert(!ids.has(id));
    ids.add(id);
    assert.equal(art.resolve({en:id}).id,id);
    if (example) assert(example.toLowerCase().includes(id),id);
    assert(index>=0 && index<16);
    const [x,y,w,h]=rect;
    assert(x>=0 && y>=0 && w>0 && h>0 && x+w<=1 && y+h<=1);
    assert(fs.existsSync(require.resolve("./assets/"+sheet+".webp")));
    assert(css.includes('url("assets/'+sheet+'.webp")'));
    assert(sw.includes('"./assets/'+sheet+'.webp"'));
  }
  for(const file of ["cards.css","card-art.js"]) assert(sw.includes('"./'+file+'"'));
});
