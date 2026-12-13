// Prefer a local English system voice. If speech fails or never starts, play
// the same text with the bundled Flite voice. Only one request owns playback.
(function (root) {
  let current = null, serial = 0, worker = null, nativeFailed = false;
  let messageTimer, idleTimer;
  const status = document.querySelector("#speechStatus");

  function message(text, hideAfter = 0) {
    clearTimeout(messageTimer);
    status.hidden = !text;
    status.textContent = text;
    if (hideAfter) messageTimer = setTimeout(() => message(""), hideAfter);
  }

  function stop() {
    const job = current;
    current = null;
    message("");
    if (!job) return;
    clearTimeout(job.watchdog);
    clearTimeout(job.notice);
    if (job.button) delete job.button.dataset.speaking;
    if (job.utterance) root.speechSynthesis.cancel();
    job.source?.stop();
  }

  function failure(job) {
    if (job !== current) return;
    stop();
    message("Не удалось включить звук. Проверь разрешение на воспроизведение и нажми ещё раз.", 5500);
  }

  function disposeWorker() {
    worker?.terminate();
    worker = null;
  }

  function localVoice(job) {
    if (job !== current || job.engine === "local") return;
    job.engine = "local";
    clearTimeout(job.watchdog);
    if (job.utterance) {
      job.utterance = null;
      root.speechSynthesis.cancel();
    }
    if (!job.context) return failure(job);
    clearTimeout(idleTimer);
    job.notice = setTimeout(() => message("Подготавливаю голос…"), 450);
    job.watchdog = setTimeout(() => {
      disposeWorker();
      failure(job);
    }, 35000);
    try {
      let wasmUrl;
      if (!worker) {
        worker = new Worker(root.bookWordsWorker || "./speech-worker.js?v=35");
        worker.onerror = () => {
          disposeWorker();
          if (current?.engine === "local") failure(current);
        };
        worker.onmessage = receiveAudio;
        wasmUrl = root.bookWordsVoice || new URL("./vendor/flite.wasm", document.baseURI).href;
      }
      worker.postMessage({id:job.id, text:job.text, wasmUrl});
    } catch {
      disposeWorker();
      failure(job);
    }
  }

  async function receiveAudio({data}) {
    const job = current;
    if (!job || job.id !== data.id) return;
    if (data.error) {
      disposeWorker();
      return failure(job);
    }
    clearTimeout(job.watchdog);
    idleTimer = setTimeout(disposeWorker, 120000);
    try {
      const buffer = await job.context.decodeAudioData(data.wav);
      if (job !== current) return;
      if (job.context.state !== "running") {
        await Promise.race([job.context.resume(), new Promise(resolve => setTimeout(resolve, 1200))]);
      }
      if (job !== current) return;
      if (job.context.state !== "running") return failure(job);
      clearTimeout(job.notice);
      message("");
      const source = job.source = job.context.createBufferSource();
      source.buffer = buffer;
      source.connect(job.context.destination);
      source.onended = () => {
        source.disconnect();
        if (job === current) {
          job.source = null;
          stop();
        }
      };
      if (job.button) job.button.dataset.speaking = "playing";
      source.start();
    } catch { failure(job); }
  }

  function play(text, button, context) {
    stop();
    // A bilingual note can contain the translation. Read its English part only.
    const english = String(text || "").replace(/[\p{Script=Cyrillic}]+/gu, " ")
      .replace(/\s+/g," ").replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9.!?]+$/g,"").trim();
    if (!english) return message("Добавь английский текст для озвучки.", 3500);
    const job = current = {id:++serial, text:english, button, context};
    if (button) button.dataset.speaking = "loading";
    // Resume while the tap still counts as a user gesture, before any download.
    if (context && context.state !== "running") context.resume().catch(() => {});
    const synth = root.speechSynthesis;
    if (!synth || !root.SpeechSynthesisUtterance || nativeFailed) return localVoice(job);
    try {
      const voices = synth.getVoices();
      const local = voices.filter(v => v.localService && /^en([-_]|$)/i.test(v.lang));
      if (voices.length && !local.length) return localVoice(job);
      const voice = local.find(v => /^en[-_]US$/i.test(v.lang)) || local[0];
      const utterance = job.utterance = new SpeechSynthesisUtterance(english);
      utterance.lang = voice?.lang || "en-US";
      if (voice) utterance.voice = voice;
      utterance.rate = .88;
      const retry = () => {
        if (job !== current || !job.utterance) return;
        nativeFailed = true;
        localVoice(job);
      };
      utterance.onstart = () => {
        if (job !== current || !job.utterance) return;
        job.started = performance.now();
        clearTimeout(job.watchdog);
        // Some engines start but never finish. Release the button on a stalled voice.
        job.watchdog = setTimeout(retry, Math.max(8000, english.length * 240 + 3000));
        if (button) button.dataset.speaking = "playing";
      };
      utterance.onerror = retry;
      utterance.onend = () => {
        if (job !== current || !job.utterance) return;
        if (job.started == null || performance.now() - job.started < 65) return retry();
        job.utterance = null;
        stop();
      };
      job.watchdog = setTimeout(retry, 1600);
      if (synth.paused) synth.resume();
      synth.speak(utterance);
    } catch { localVoice(job); }
  }
  root.BookSpeech = {play, stop};
  root.addEventListener("pagehide", stop);
})(window);
