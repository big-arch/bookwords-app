const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = file => fs.readFileSync(require.resolve("./" + file));
const baseURI = "https://example.org/bookwords/";

test("the bundled voice produces audible PCM for a word and a sentence without a server", async () => {
  let loads = 0, result;
  const self = {location:new URL(baseURI), postMessage:message => {result = message;}};
  vm.runInNewContext(read("speech-worker.js").toString(), {
    self, URL, TextEncoder, TextDecoder, WebAssembly, fetch:async url => {
      assert.equal(url, baseURI + "vendor/flite.wasm");
      loads++;
      return new Response(read("vendor/flite.wasm"));
    }
  });
  const speak = async data => {
    await self.onmessage({data});
    assert.equal(result.id, data.id);
    assert(!result.error, result.error);
    const wav = Buffer.from(result.wav);
    assert.equal(wav.toString("ascii",0,4),"RIFF");
    assert.equal(wav.readUInt32LE(24),16000);
    assert.equal(wav.readUInt16LE(34),16);
    assert.equal(wav.readUInt32LE(40),wav.length-44);
    let energy = 0;
    for (let i=44; i<wav.length; i+=2) energy += wav.readInt16LE(i)**2;
    assert(Math.sqrt(energy/((wav.length-44)/2)) > 100, "silent audio");
    return (wav.length-44)/32000;
  };
  const word = await speak({id:1,text:"burrow",wasmUrl:baseURI+"vendor/flite.wasm"});
  const phrase = await speak({id:2,text:"A rabbit disappeared into its burrow under the hill."});
  assert(word > .2 && word < 2);
  assert(phrase > word && phrase > 1.5);
  assert.equal(loads,1);
  await self.onmessage({data:{id:3,text:""}});
  assert(result.error);
});

function harness() {
  const voices = [], local = [], timers = new Map(), status = {};
  const window = {
    speechSynthesis:{getVoices:()=>[], speak:u=>voices.push(u), cancel(){}},
    addEventListener(){}, SpeechSynthesisUtterance:class {constructor(text){this.text=text;}}
  };
  const env = {window, document:{baseURI,querySelector:()=>status}, URL, performance,
    SpeechSynthesisUtterance:window.SpeechSynthesisUtterance,
    setTimeout(fn,ms){ timers.set(fn, ms); return fn; }, clearTimeout(fn){ timers.delete(fn); },
    Worker:class {postMessage(data){local.push(data);} terminate(){}}
  };
  vm.runInNewContext(read("speech.js").toString(), env);
  const play = text => window.BookSpeech.play(text, {dataset:{}}, {state:"running"});
  return {voices,local,timers,play,stop:window.BookSpeech.stop};
}

test("a silent system voice or synthesis-failed falls back exactly once", () => {
  for (const reason of ["error","timeout","empty"]) {
    const {voices,local,timers,play}=harness();
    play("It took perseverance.");
    const utterance=voices[0];
    if (reason==="error") utterance.onerror({error:"synthesis-failed"});
    if (reason==="timeout") [...timers.keys()][0]();
    if (reason==="empty") utterance.onend();
    utterance.onerror();
    assert.equal(local.length,1);
    assert.equal(local[0].text,"It took perseverance.");
    play("A rabbit. Кролик.");
    assert(!local[1].text.includes("Кролик"));
    assert.equal(voices.length,1);
  }
});

test("cancelling a previous word cannot play it over the current card", () => {
  const {voices,local,play,stop}=harness();
  play("old");
  play("new");
  voices[0].onerror();
  voices[1].onstart();
  stop();
  voices[1].onerror();
  assert.equal(local.length,0);
});
