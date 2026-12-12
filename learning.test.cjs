const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');

// Run the actual browser data model through localStorage, stopping before DOM event wiring.
const source = fs.readFileSync(require.resolve('./script.js'), 'utf8');
const events = source.indexOf('els.collectionForm.addEventListener');
assert.ok(events > 0, 'Locate the start of the browser event handlers');
const model = new vm.Script(source.slice(0, events), { filename: 'script.js' });
const modes = ['en-ru', 'ru-en', 'spell', 'listen'];
const day = 86400000;

function fixture(...sizes) {
  const collections = sizes.map((size, book) => ({
    id: 'b' + book, name: 'Book ' + book,
    words: Array.from({length: size}, (_, i) => ({
      id: book + '-' + i, en: 'word ' + i, ru: 'слово ' + i, score: 0
    }))
  }));
  const store = new Map([['bookwords.v1', JSON.stringify({ collections })]]);
  let now = new Date(2026, 11, 10, 12).getTime();
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  function restart() {
    const app = {
      Date: Clock, crypto, document: { querySelector: () => null },
      localStorage: { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) }
    };
    model.runInNewContext(app);
    app.queueCloudSync = app.renderDailyGoal = app.renderStars = app.launchStarBurst = () => {};
    return app;
  }
  return { restart, advance: days => { now += days * day; } };
}

test('all quiz score transitions set exact due dates, including zero days', () => {
  const { restart } = fixture(1);
  const app = restart();
  const word = app.getActiveCollection().words[0];
  for (let score = 0; score <= 5; score++) {
    for (const correct of [true, false]) {
      word.score = score;
      app.scheduleWord(word, correct, false);
      const expected = Math.min(5, Math.max(0, score + (correct ? 1 : -1)));
      assert.equal(word.score, expected);
      assert.equal(word.dueAt, app.Date.now() + [0, 1, 2, 4, 7, 14][expected] * day);
    }
  }
  const saved = restart().getActiveCollection().words[0];
  assert.equal(saved.score, word.score);
  assert.equal(saved.dueAt, word.dueAt);
});

test('flashcard grades schedule exactly 0, 1, 4 and 10 days', () => {
  const app = fixture().restart();
  for (const [grade, days] of Object.entries({again: 0, hard: 1, good: 4, easy: 10})) {
    const word = {score: 2};
    app.applyMemoryGrade(word, grade);
    assert.equal(word.dueAt, app.Date.now() + days * day);
  }
});

test('the plan fits the library and offers other books when the current book runs out', () => {
  const empty = fixture(0).restart().getDayPlan();
  assert.equal(empty.total, 0);
  assert.equal(empty.finished, false);
  assert.equal(fixture(7, 8).restart().getDayPlan().total, 40);
  const app = fixture(1, 2).restart();
  const words = app.getActiveCollection().words;
  assert.equal(app.getDayPlan().total, 12);
  for (const mode of modes) app.recordLessonProgress(words[0].id, mode, true);
  const plan = app.getDayPlan();
  assert.equal(plan.completed, 4);
  assert.equal(plan.finished, false);
  assert.equal(app.chooseNextLesson(words, plan.target).needsMix, true);
});

test('mistakes, bonus practice and duplicate answers do not fill the daily plan', () => {
  const { restart } = fixture(3);
  const app = restart();
  app.recordLessonProgress('0-0', 'spell', false);
  app.recordLessonProgress('0-0', 'context', true);
  assert.equal(app.getDayPlan().completed, 0);
  app.recordLessonProgress('0-0', 'spell', true);
  app.recordLessonProgress('0-0', 'spell', true);
  assert.equal(restart().getDayPlan().completed, 1);
});

test('the streak follows consecutive completed days, survives restart and caps at seven', () => {
  const { restart, advance } = fixture(2);
  const app = restart();
  for (let d = 1; d <= 8; d++) {
    assert.equal(app.getDayPlan().completed, 0);
    for (const mode of modes) {
      for (const word of app.getActiveCollection().words) app.recordLessonProgress(word.id, mode, true);
    }
    app.recordLessonProgress('0-0', 'listen', true);
    assert.equal(app.getDayPlan().finished, true);
    assert.equal(restart().createDataSnapshot().streak.stars, Math.min(d, 7));
    advance(1);
  }
  app.recordLessonProgress('0-0', 'spell', true);
  advance(1);
  assert.equal(restart().createDataSnapshot().streak.stars, 0);
});

test('a finished lesson stops offering questions until repeat is chosen', () => {
  const app = fixture(3).restart();
  const book = app.getActiveCollection();
  for (const word of book.words) app.recordLessonProgress(word.id, 'en-ru', true);
  assert.equal(app.getLessonWords(book.words).length, 0);
  app.beginRepeatRound(book);
  assert.equal(app.getLessonWords(book.words).length, 3);
  assert.equal(app.getDayPlan().completed, 3);
});
