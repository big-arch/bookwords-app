// A practice round is local to this dialog. Matching answers do not grade a word.
(() => {
  const dialog = document.createElement("dialog");
  dialog.id = "pairsDialog";
  dialog.className = "pairs-dialog";
  dialog.setAttribute("aria-labelledby", "pairsTitle");
  dialog.setAttribute("aria-describedby", "pairsInstructions");
  dialog.innerHTML = `
    <header>
      <h2 id="pairsTitle">Найди пары</h2>
      <button type="button" class="ghost-button" id="pairsClose" aria-label="Закрыть урок">×</button>
    </header>
    <p id="pairsInstructions"></p>
    <div class="pairs-progress">
      <span id="pairsCount"></span>
      <div class="pairs-track" aria-hidden="true"><i></i></div>
      <span id="pairsErrors"></span>
    </div>
    <div class="pairs-grid"></div>
    <p class="pairs-status" role="status" aria-atomic="true"></p>
    <button type="button" class="primary-button" id="pairsAgain" hidden>Ещё раунд</button>`;
  document.body.append(dialog);

  const grid = dialog.querySelector(".pairs-grid");
  const status = dialog.querySelector(".pairs-status");
  const again = dialog.querySelector("#pairsAgain");
  const close = dialog.querySelector("#pairsClose");
  const instructions = dialog.querySelector("#pairsInstructions");
  const progress = dialog.querySelector(".pairs-progress");
  let selected, found, errors, total;

  function roundWords(words) {
    const usedEn = new Set();
    const usedRu = new Set();
    const pairs = [];
    for (const word of shuffleItems(words)) {
      // Different books can contain the same word or identical translations.
      const en = normalize(word.en || "");
      const ru = normalize(word.ru || "");
      if (!en || !ru || usedEn.has(en) || usedRu.has(ru)) continue;
      usedEn.add(en);
      usedRu.add(ru);
      pairs.push({ en: word.en, ru: word.ru, id: pairs.length });
      if (pairs.length === 5) break;
    }
    return pairs;
  }

  function updateProgress() {
    dialog.querySelector("#pairsCount").textContent = `Найдено ${found} из ${total}`;
    dialog.querySelector("#pairsErrors").textContent = `Ошибок ${errors}`;
    dialog.querySelector(".pairs-track i").style.transform = `scaleX(${found / total})`;
  }

  function tile(pair, lang) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pair-tile";
    button.lang = lang;
    button.textContent = pair[lang];
    button.dataset.pair = pair.id;
    button.setAttribute("aria-pressed", "false");
    return button;
  }

  function startRound() {
    const words = roundWords(getActiveCollection()?.words || []);
    total = words.length;
    found = errors = 0;
    selected = null;
    grid.replaceChildren();
    again.hidden = true;
    status.textContent = "";
    delete status.dataset.result;
    progress.hidden = total < 2;
    if (total < 2) {
      instructions.textContent = "Для игры нужны хотя бы два разных слова с разными переводами. Добавь слова или выбери другую книгу.";
      close.focus();
      return;
    }
    instructions.textContent = "Выбери слово и его перевод. Можно начать с любой стороны.";
    const translations = shuffleItems(words);
    if (translations.every((word, i) => word === words[i])) translations.push(translations.shift());
    words.forEach((word, i) => grid.append(tile(word, "en"), tile(translations[i], "ru")));
    updateProgress();
    grid.firstElementChild.focus();
  }

  function select(button) {
    grid.querySelectorAll(".pair-miss").forEach(tile => tile.classList.remove("pair-miss"));
    delete status.dataset.result;
    if (selected) selected.setAttribute("aria-pressed", "false");
    if (!selected || selected.lang === button.lang) {
      selected = selected === button ? null : button;
      if (selected) selected.setAttribute("aria-pressed", "true");
      status.textContent = selected
        ? selected.lang === "en" ? "Теперь выбери перевод справа." : "Теперь выбери слово слева."
        : "Выбор снят.";
      return;
    }

    if (selected.dataset.pair !== button.dataset.pair) {
      errors++;
      selected.classList.add("pair-miss");
      button.classList.add("pair-miss");
      status.dataset.result = "miss";
      status.textContent = "Эти слова не совпали. Попробуй другую пару.";
    } else {
      found++;
      for (const tile of [selected, button]) {
        tile.dataset.match = found;
        tile.disabled = true;
        tile.removeAttribute("aria-pressed");
      }
      status.dataset.result = "match";
      status.textContent = `Верно! Найдено ${found} из ${total}.`;
      if (found === total) {
        status.textContent = errors ? "Все пары найдены!" : "Все пары найдены без ошибок!";
        again.hidden = false;
        again.focus();
      } else {
        grid.querySelector("button:enabled").focus();
      }
    }
    selected = null;
    updateProgress();
  }

  grid.addEventListener("click", (event) => {
    const tile = event.target.closest("button:enabled");
    if (tile) select(tile);
  });
  grid.addEventListener("keydown", (event) => {
    const direction = { ArrowUp: -2, ArrowDown: 2, ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    const tiles = [...grid.children];
    const start = tiles.indexOf(event.target);
    const horizontal = Math.abs(direction) === 1;
    if (horizontal && (event.target.lang === "en") !== (direction > 0)) return;
    const step = direction < 0 ? -2 : 2;
    let index = (start + direction + tiles.length) % tiles.length;
    for (let row = 0; row < total; row++) {
      if (!tiles[index].disabled) return tiles[index].focus();
      index = (index + step + tiles.length) % tiles.length;
    }
  });

  again.addEventListener("click", startRound);
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => document.dispatchEvent(new Event("bookwords:viewchange")));
  document.addEventListener("click", (event) => {
    if (dialog.open || !event.target.closest("[data-open-pairs]")) return;
    dialog.showModal();
    startRound();
    document.dispatchEvent(new Event("bookwords:viewchange"));
  });
})();
