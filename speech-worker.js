// Offline English speech. Each request gets a fresh Flite instance and a single
// virtual output file. No user-provided paths or native filesystem operations.
"use strict";
let modulePromise;

async function loadFlite(url) {
  if (typeof url !== "string") throw new Error("Missing voice module");
  if (!url.startsWith("data:application/wasm;base64,")) {
    const target = new URL(url);
    if (target.origin !== self.location.origin || !/^https?:$/.test(target.protocol) ||
        !target.pathname.endsWith("/vendor/flite.wasm")) throw new Error("Invalid voice module");
  }
  const response = await fetch(url, {redirect:"error"});
  if (!response.ok) throw new Error("Voice module unavailable");
  return WebAssembly.compile(await response.arrayBuffer());
}

function english(text) {
  if (typeof text !== "string" || text.length > 2400) throw new Error("Invalid text length");
  const clean = text.normalize("NFKD").replace(/\p{Mark}/gu, "")
    .replace(/[‘’]/g, "'").replace(/[–—]/g, " ")
    .replace(/[^a-zA-Z0-9 .,!?':;%-]/g, " ").replace(/\s+/g, " ")
    .replace(/^[^a-zA-Z0-9]+/, "").trim();
  if (!clean || /\S{100}/.test(clean)) throw new Error("Invalid English text");
  return clean;
}

function synthesize(module, text) {
  const encoder = new TextEncoder();
  const args = ["flite", "-voice", "slt", "-t", text, "-o", "voice.wav"].map(arg => encoder.encode(arg + "\0"));
  const badFd = 8, preopen = 3, output = 4;
  let file = new Uint8Array(65536), cursor = 0, length = 0;
  let memory;
  const bytes = () => new Uint8Array(memory.buffer);
  const view = () => new DataView(memory.buffer);
  const exit = new Error("Flite exited");

  const wasi = {
    args_sizes_get(count, total) {
      const data = view();
      data.setUint32(count, args.length, true);
      data.setUint32(total, args.reduce((n, arg) => n + arg.length, 0), true);
      return 0;
    },
    args_get(table, at) {
      const data = view(), heap = bytes();
      for (const arg of args) {
        data.setUint32(table, at, true);
        heap.set(arg, at);
        table += 4;
        at += arg.length;
      }
      return 0;
    },
    clock_time_get(clock, precision, at) {
      view().setBigUint64(at, BigInt(Date.now()) * 1000000n, true);
      return 0;
    },
    fd_prestat_get(fd, at) {
      if (fd !== preopen) return badFd;
      view().setUint32(at, 0, true);
      view().setUint32(at + 4, 1, true);
      return 0;
    },
    fd_prestat_dir_name(fd, at) {
      if (fd !== preopen) return badFd;
      bytes()[at] = 46; // "."
      return 0;
    },
    path_open(fd, flags, path, size, oflags, rights, inheriting, fdflags, out) {
      if (fd !== preopen || new TextDecoder().decode(bytes().subarray(path, path + size)) !== "voice.wav") return badFd;
      view().setUint32(out, output, true);
      return 0;
    },
    fd_fdstat_get(fd, at) {
      if (fd > output) return badFd;
      const data = view();
      bytes().fill(0, at, at + 24);
      data.setUint8(at, fd === output ? 4 : fd === preopen ? 3 : 2);
      data.setBigUint64(at + 8, 0x7fffffffn, true);
      return 0;
    },
    fd_fdstat_set_flags: () => 0,
    fd_close: () => 0,
    fd_read: () => badFd,
    fd_seek(fd, offset, whence, out) {
      if (fd !== output) return badFd;
      const next = Number(offset) + (whence === 2 ? length : whence === 1 ? cursor : 0);
      if (next < 0 || next > length) return 28;
      cursor = next;
      view().setBigUint64(out, BigInt(cursor), true);
      return 0;
    },
    fd_write(fd, vectors, count, written) {
      if (![1, 2, output].includes(fd)) return badFd;
      const data = view(), heap = bytes();
      let total = 0;
      for (let i = 0; i < count; i++) {
        const at = data.getUint32(vectors + i * 8, true);
        const size = data.getUint32(vectors + i * 8 + 4, true);
        if (fd === output) {
          if (cursor + size > 16 * 1024 * 1024) throw new Error("Speech too long");
          if (cursor + size > file.length) {
            const grown = new Uint8Array(Math.max(file.length * 2, cursor + size));
            grown.set(file);
            file = grown;
          }
          file.set(heap.subarray(at, at + size), cursor);
          cursor += size;
          length = Math.max(length, cursor);
        }
        total += size;
      }
      data.setUint32(written, total, true);
      return 0;
    },
    proc_exit(code) {
      if (code) throw new Error("Flite synthesis failed");
      throw exit;
    }
  };
  const instance = new WebAssembly.Instance(module, {wasi_snapshot_preview1:wasi});
  memory = instance.exports.memory;
  try { instance.exports._start(); } catch (error) { if (error !== exit) throw error; }
  const header = new DataView(file.buffer);
  if (length <= 44 || header.getUint32(0) !== 0x52494646 || header.getUint32(8) !== 0x57415645 ||
      header.getUint32(36) !== 0x64617461) throw new Error("Missing WAV output");
  return file.buffer.slice(0, length);
}

self.onmessage = async ({data}) => {
  const {id, text, wasmUrl} = data || {};
  try {
    const sentence = english(text);
    if (!modulePromise) {
      modulePromise = loadFlite(wasmUrl).catch(error => {
        modulePromise = undefined;
        throw error;
      });
    }
    const wav = synthesize(await modulePromise, sentence);
    self.postMessage({id, wav}, [wav]);
  } catch (error) {
    self.postMessage({id, error:error.message || "Speech unavailable"});
  }
};
