// The globe is a second way into the same flashcards. Only local illustrations
// go into the canvas. A canvas-only projection uses the same layout without WebGL.
(() => {
  const byId = id => document.getElementById(id);
  const orbit = byId("orbit"), canvas = byId("globe"), stage = canvas.parentNode;
  const gallery = byId("gallery"), caption = byId("orbitCaption");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const key = "bookwords.ambientMotion.v1";
  const TAU = Math.PI * 2;
  let enabled = localStorage.getItem(key) !== "off";
  let paused = false, visible = true, words = [], chosen = 0;
  let width = 1, height = 1, ratio = 1, down, hover, frame, lastTime = 0;
  let rotation = -.06, tilt = .06, velocity = 0, selection = null;
  let renderer, scene, camera, ctx, group, ray, pointer;
  let pictures = [], tiles = [], wordKey = "";
  const sheets = [new Image(), new Image()];
  const mobile = matchMedia("(max-width: 700px)");
  const motion = () => enabled && !reduce.matches;
  const spin = () => motion() && !paused && !down && !hover && !selection;
  const drawable = () => visible && !document.hidden && words.length &&
    !byId("todayView").hidden && !document.querySelector("dialog[open]:not(#gallery)");
  const pauseIcon = '<path d="M9 5v14m6-14v14" stroke-width="3"/>';
  const playIcon = '<path d="m7 4 12 8-12 8Z" fill="currentColor"/>';
  function settings() {
    const on = motion();
    document.documentElement.classList.toggle("motion-off", !on);
    const button = byId("motionToggle");
    button.title = reduce.matches ? "Анимации отключены в системе" : on ? "Выключить анимации" : "Включить анимации";
    button.disabled = reduce.matches;
    button.setAttribute("aria-pressed", String(on));
    button.setAttribute("aria-label", button.title);
    button.innerHTML = '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h4l3-8 5 16 3-8h5"/>' + (on ? '' : '<path d="M3 3l18 18"/>') + '</svg>';
    const pause = byId("orbitPause");
    pause.hidden = !on;
    pause.title = paused ? "Вращать шар" : "Остановить вращение";
    pause.setAttribute("aria-label", pause.title);
    pause.innerHTML = '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true">' + (paused ? playIcon : pauseIcon) + '</svg>';
    if (!on || paused) velocity = 0;
    requestPaint();
  }
  byId("motionToggle").onclick = () => {
    enabled = !enabled;
    localStorage.setItem(key, enabled ? "on" : "off");
    settings();
  };
  reduce.addEventListener("change", settings);
  byId("orbitPause").onclick = () => { paused = !paused; selection = null; settings(); };
  function expand() {
    if (gallery.open) return gallery.close();
    gallery.append(orbit);
    gallery.showModal();
    byId("expandOrbit").setAttribute("aria-label", "Свернуть");
    byId("expandOrbit").title = "Свернуть";
    canvas.focus();
    resize();
  }
  byId("expandOrbit").onclick = expand;
  gallery.onclose = () => {
    byId("todayView").append(orbit);
    byId("expandOrbit").setAttribute("aria-label","На весь экран");
    byId("expandOrbit").title = "На весь экран";
    if (!byId("todayView").hidden) byId("expandOrbit").focus({preventScroll:true});
    resize();
  };
  function openWord(index) {
    if (!words.length) return;
    if (gallery.open) gallery.close();
    cardIndex = index;
    renderCard(getActiveCollection());
    setActiveTab("cards");
    byId("flashcard").querySelector(".reveal-button")?.focus({preventScroll:true});
  }
  byId("shuffle").onclick = () => openWord(words.length < 2 ? 0 :
    (chosen + 1 + Math.floor(Math.random() * (words.length - 1))) % words.length);
  function createBackend() {
    let gl = null;
    if (window.THREE) {
      try { gl = canvas.getContext("webgl2", {alpha:true, antialias:true}); } catch {}
    }
    if (gl) {
      renderer = new THREE.WebGLRenderer({canvas, context:gl, alpha:true, antialias:true});
      renderer.setClearColor(0, 0);
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(28, 1, .1, 30);
      camera.position.z = 4.7;
      group = new THREE.Group();
      scene.add(group);
      ray = new THREE.Raycaster();
      pointer = new THREE.Vector2();
      canvas.addEventListener("webglcontextrestored", requestPaint);
      canvas.dataset.engine = "three";
    } else {
      ctx = canvas.getContext("2d");
      canvas.dataset.engine = "canvas";
    }
  }

  function makePicture(index, word = "") {
    const surface = document.createElement("canvas");
    surface.width = 288;
    surface.height = 166;
    const c = surface.getContext("2d");
    c.beginPath();
    c.roundRect(1, 1, 286, 164, 16);
    c.clip();
    c.fillStyle = ["#7b533b","#434355","#28594c","#645483"][index % 4];
    c.fillRect(0, 0, 288, 166);
    const atlas = sheets[Math.floor(index / 16)];
    if (atlas.naturalWidth) {
      const w = atlas.naturalWidth / 4, h = atlas.naturalHeight / 4;
      c.drawImage(atlas, index % 4 * w + 5, Math.floor(index % 16 / 4) * h + 18, w - 10, h - 36, 0, 0, 288, 166);
    }
    if (word) {
      c.fillStyle = "rgba(8,7,15,.47)";
      c.fillRect(0, 0, 288, 166);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "bold 52px Onest, Arial, sans-serif";
      c.shadowBlur = 9;
      c.shadowColor = "#100812";
      c.fillStyle = "#fffdf5";
      c.fillText(word.length > 16 ? word.slice(0, 15) + "…" : word, 144, 83, 253);
    }
    c.strokeStyle = "rgba(255,255,255,.3)";
    c.lineWidth = 4;
    c.stroke();
    const picture = {surface};
    if (renderer) {
      picture.map = new THREE.CanvasTexture(surface);
      picture.map.colorSpace = THREE.SRGBColorSpace;
    }
    pictures.push(picture);
    return picture;
  }

  function build() {
    group?.clear();
    for (const t of tiles) {
      t.mesh?.geometry.dispose();
      t.mesh?.material.dispose();
    }
    for (const p of pictures) p.map?.dispose();
    pictures = [];
    tiles = [];
    hover = selection = null;
    chosen = 0;
    caption.textContent = "";
    if (!words.length) return;
    if (!renderer && !ctx) createBackend();
    const photos = Array.from({length:32}, (_, i) => makePicture(i));
    const labels = new Map();
    for (let row = -6; row <= 6; row++) {
      const lat = row * .228, ring = Math.cos(lat);
      const count = Math.max(3, Math.round(16 * ring));
      for (let j = 0; j < count; j++) {
        const col = j - Math.floor(count / 2);
        const lon = (col + (row % 2) * .33) * TAU / count;
        const index = tiles.length % words.length;
        const art = (col * 7 + row * 5 + Math.abs(row) * 8 + 328) % 32;
        let picture = photos[art];
        if (Math.abs(row) < 5 && (col + row * 2) % 5 === 0) {
          const word = words[index].en;
          const match = illustratedWords.indexOf(normalize(word));
          if (!labels.has(word)) labels.set(word, makePicture(match >= 0 ? match : art, word));
          picture = labels.get(word);
        }
        const tile = {lat, lon, ring, index, picture, w: TAU * ring / count * .914, h:.20};
        if (renderer) {
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(tile.w, tile.h),
            new THREE.MeshBasicMaterial({map:picture.map, transparent:true, alphaTest:.2}));
          mesh.position.set(ring * Math.sin(lon), Math.sin(lat), ring * Math.cos(lon));
          mesh.lookAt(mesh.position.clone().multiplyScalar(2));
          mesh.userData.tile = tile;
          group.add(mesh);
          tile.mesh = mesh;
        }
        tiles.push(tile);
      }
    }
    resize();
  }
  function refresh() {
    const book = getActiveCollection();
    const next = book?.words || [];
    const signature = JSON.stringify([book?.id, next.map(w => [w.id,w.en])]);
    words = next;
    orbit.hidden = !words.length;
    byId("todayView").classList.toggle("without-orbit", !words.length);
    if (wordKey !== signature) {
      wordKey = signature;
      build();
    }
    requestPaint();
  }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    if (!width || !height) return;
    ratio = Math.min(window.devicePixelRatio || 1, 1.8);
    if (renderer) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width,height,false);
      camera.aspect = width/height;
      camera.fov = 360 / Math.PI * Math.atan(.233 / Math.min(1,camera.aspect));
      camera.updateProjectionMatrix();
    } else if (ctx) {
      canvas.width = width * ratio;
      canvas.height = height * ratio;
    }
    requestPaint();
  }
  function requestPaint() {
    if (!frame && drawable()) frame = requestAnimationFrame(draw);
  }
  function draw(time) {
    frame = 0;
    if (!drawable() || !width || !height) return;
    const dt = Math.min(60, time - lastTime);
    if (spin() && dt < 32) return requestPaint();
    lastTime = time;
    if (spin()) {
      rotation += (.000105 + velocity) * dt;
      velocity *= Math.pow(.92,dt/16);
    }
    const lean = tilt + (spin() ? .018 * Math.sin(rotation*2) : 0);
    const st = Math.sin(lean), ct = Math.cos(lean);
    const size = Math.min(width,height);
    for (const t of tiles) {
      const lon = t.lon + rotation, y = Math.sin(t.lat), z = t.ring * Math.cos(lon);
      t.depth = z * ct + y * st;
      const active = t === hover || t === selection;
      const fade = active ? 1 : Math.min(1,Math.max(0,(t.depth - .16) * 1.5));
      if (renderer) {
        t.mesh.visible = fade > 0;
        t.mesh.material.opacity = fade;
        t.mesh.scale.setScalar(active ? 1.1 : 1);
      } else {
        const scale = size / (.466 * (4.7 - t.depth));
        t.x = width/2 + t.ring * Math.sin(lon)*scale;
        t.y = height/2 - (y*ct - z*st)*scale;
        t.tw = scale * t.w * Math.max(.1,Math.cos(lon)) * (active?1.1:1);
        t.th = scale * t.h * t.ring * (active?1.1:1);
        t.skew = Math.sin(lon)*y;
        t.fade = fade;
      }
    }
    if (renderer) {
      group.rotation.set(lean, rotation, -.075, "ZXY");
      renderer.render(scene,camera);
    } else if (ctx) {
      ctx.setTransform(ratio,0,0,ratio,0,0);
      ctx.clearRect(0,0,width,height);
      for (const t of tiles) {
        if (t.fade <= 0) continue;
        ctx.save();
        ctx.globalAlpha = t.fade;
        ctx.translate(t.x,t.y);
        ctx.transform(1, .04, t.skew, 1, 0, 0);
        ctx.drawImage(t.picture.surface,-t.tw/2,-t.th/2,t.tw,t.th);
        ctx.restore();
      }
    }
    if (spin()) requestPaint();
  }
  function hit(e) {
    const box = canvas.getBoundingClientRect();
    const x = e.clientX-box.left, y = e.clientY-box.top;
    if (!renderer) return tiles.find(t => t.fade > .1 && Math.abs(x-t.x) < t.tw/2 && Math.abs(y-t.y) < t.th/2);
    pointer.set(x / box.width * 2 - 1, 1 - y / box.height * 2);
    ray.setFromCamera(pointer,camera);
    return ray.intersectObjects(group.children,false).find(result => result.object.visible)?.object.userData.tile;
  }
  function point(t) {
    hover = t;
    if (t) chosen = t.index;
    caption.textContent = t ? words[chosen].en + "  ↗" : "";
    canvas.style.cursor = t ? "pointer" : "grab";
    requestPaint();
  }
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    down = {x:e.clientX,y:e.clientY, start:rotation, tilt, moved:false};
    canvas.setPointerCapture(e.pointerId);
    velocity = 0;
    selection = null;
  };
  canvas.onpointermove = e => {
    if (!down) {
      if (e.pointerType === "mouse") point(hit(e));
      return;
    }
    const dx = e.clientX-down.x, dy = e.clientY-down.y;
    if (!down.moved && Math.hypot(dx,dy)<5) return;
    down.moved = true;
    const next = down.start + dx * 3 / width;
    velocity = motion() && !paused ? Math.max(-.004,Math.min(.004,(next-rotation)/28)) : 0;
    rotation = next;
    tilt = Math.max(-.75,Math.min(.75, down.tilt+dy*2/height));
    point(null);
    canvas.style.cursor = "grabbing";
  };
  canvas.onpointerup = e => {
    const tapped = down && !down.moved && hit(e);
    down = null;
    point(null);
    if (tapped) openWord(tapped.index);
  };
  canvas.onpointercancel = () => { down = null; point(null); };
  canvas.onpointerleave = () => { if (!down) point(null); };
  canvas.onkeydown = e => {
    if ([" ", "Enter"].includes(e.key)) { e.preventDefault(); openWord(chosen); }
    if (!["ArrowLeft","ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const i = (chosen + (e.key==="ArrowRight" ? 1 : -1) + words.length) % words.length;
    selection = tiles.find(t => t.index === i && Math.abs(t.lat)<.5) || tiles.find(t => t.index === i);
    chosen = i;
    if (selection) { rotation = -selection.lon; tilt = selection.lat; }
    caption.textContent = words[chosen].en + "  ↗";
    requestPaint();
  };
  canvas.onblur = () => { selection = null; point(null); };
  document.addEventListener("bookwords:collection",refresh);
  document.addEventListener("visibilitychange",requestPaint);
  new ResizeObserver(resize).observe(stage);
  new MutationObserver(requestPaint).observe(document.body,{attributes:true,attributeFilter:["open","hidden"],subtree:true});
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; requestPaint(); }).observe(stage);
  document.addEventListener("pointermove", e => {
    if (!motion() || mobile.matches || document.body.classList.contains("is-studying")) return;
    const panel = e.target.closest(".glow-panel");
    if (!panel) return;
    const b = panel.getBoundingClientRect();
    panel.style.setProperty("--x", e.clientX-b.left+"px");
    panel.style.setProperty("--y", e.clientY-b.top+"px");
  }, {passive:true});
  settings();
  refresh();
  sheets[0].src = "assets/atlas.webp";
  sheets[1].src = "assets/scenes.webp";
  Promise.allSettled(sheets.map(image => image.decode())).then(() => { if (words.length) build(); });
})();
