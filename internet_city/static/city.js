// Project a bounded 3D model into screen space. Depth-sort opaque buildings.
function hash(key) {
  let n = 2166136261;
  for (const ch of key) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
  return n >>> 0;
}
export function city(canvas, select) {
  const screen = canvas.getContext("2d"),
    slots = new Map();
  const ground = document.createElement("canvas"),
    skyline = document.createElement("canvas");
  ground.className = "ground-layer";
  skyline.className = "skyline-layer";
  ground.setAttribute("aria-hidden", "true");
  skyline.setAttribute("aria-hidden", "true");
  canvas.classList.add("traffic-layer");
  canvas.after(ground, skyline);
  let ctx = screen,
    trails = [];
  let angle = 0.64,
    zoom = 1,
    dx = 0,
    dy = 0,
    drag,
    moved,
    nodes = [],
    roads = [],
    hits = [],
    routes = [];
  const layers = { apps: true, hosts: true, roads: true, labels: false };
  let focusTarget = null,
    draws = 0,
    fps = 0,
    report = performance.now(),
    cost = 0;
  let quality = "Auto",
    chosen = "",
    dirty = true,
    previous = 0;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function reset() {
    focusTarget = null;
    angle = 0.64;
    zoom = 1;
    dx = dy = 0;
    dirty = true;
  }
  canvas.onpointerdown = (e) => {
    focusTarget = null;
    drag = [e.clientX, e.clientY];
    moved = false;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    const x = e.clientX - drag[0],
      y = e.clientY - drag[1];
    if (x || y) moved = true;
    if (e.shiftKey) {
      dx += x;
      dy += y;
    } else angle += x * 0.009;
    drag = [e.clientX, e.clientY];
    dirty = true;
  };
  canvas.onpointerup = (e) => {
    drag = null;
    if (moved) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left,
      y = e.clientY - rect.top;
    const hit = hits.findLast((h) => screen.isPointInPath(h.path, x, y));
    if (hit) select(hit.key);
    else {
      screen.lineWidth = 10;
      const road = routes.find((r) => screen.isPointInStroke(r.path, x, y));
      if (road) select(road.key);
    }
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom = Math.min(3, Math.max(0.45, zoom * Math.exp(-e.deltaY * 0.001)));
    dirty = true;
  };
  let lastRows = [];
  function update(rows, selected) {
    dirty ||= chosen !== selected;
    chosen = selected;
    if (
      nodes.length &&
      lastRows.length === rows.length &&
      rows.every((r, i) => r === lastRows[i])
    )
      return;
    dirty = true;
    lastRows = rows;
    const groups = new Map(),
      links = new Map();
    function group(key, type) {
      if (!groups.has(key)) groups.set(key, { key, type, n: 0 });
      groups.get(key).n++;
    }
    for (const r of rows) {
      const a = "app " + r.app;
      group(a, 0);
      const dest = r.destination || r.remote?.[0];
      if (!dest) continue;
      const b = "host " + dest;
      if (b !== "HQ") group(b, 1);
      const key = JSON.stringify([a, b]);
      links.set(key, { a, b, key: r.id });
    }
    const active = [...groups.values()]
      .sort((a, b) => b.n - a.n || a.key.localeCompare(b.key))
      .slice(0, 60);
    const keys = new Set(active.map((g) => g.key));
    for (const k of slots.keys()) if (!keys.has(k)) slots.delete(k);
    const used = new Set(slots.values());
    for (const g of active) {
      if (!slots.has(g.key)) {
        const seed = hash(g.key);
        let i = (seed % 8) * 8 + (Math.floor(seed / 8) % 4) + g.type * 4;
        while (used.has(i)) i = (i + 1) % 64;
        used.add(i);
        slots.set(g.key, i);
      }
      const i = slots.get(g.key);
      g.x = ((i % 8) - 3.5) * 2;
      g.z = (Math.floor(i / 8) - 3.5) * 2;
    }
    nodes = [...active, { key: "HQ", x: 0, z: 0, type: 2, n: 1 }];
    const byKey = new Map(nodes.map((g) => [g.key, g]));
    roads = [...links.values()]
      .filter((l) => byKey.has(l.a) && byKey.has(l.b))
      .slice(0, 180)
      .map((l) => ({ ...l, a: byKey.get(l.a), b: byKey.get(l.b) }));
  }
  function draw(t) {
    requestAnimationFrame(draw);
    if (document.hidden || canvas.hidden) return;
    if (t - report >= 1000) {
      fps = Math.round((draws * 1000) / (t - report));
      draws = 0;
      report = t;
    }
    const low = quality === "Low" || (quality === "Auto" && cost > 12);
    if (
      !dirty &&
      (motion.matches || !roads.length || t - previous < (low ? 32 : 15))
    )
      return;
    const start = performance.now();
    previous = t;
    draws++;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr =
        quality === "Low"
          ? 0.65
          : Math.min(devicePixelRatio, quality === "High" ? 2 : 1);
    function composite() {
      screen.setTransform(1, 0, 0, 1, 0, 0);
      screen.clearRect(0, 0, canvas.width, canvas.height);
      screen.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!motion.matches) {
        screen.fillStyle = "#b4e1c6";
        for (const { a, b, phase } of trails) {
          const f = (t / 4700 + phase) % 1;
          screen.fillRect(
            a[0] + (b[0] - a[0]) * f,
            a[1] + (b[1] - a[1]) * f,
            2.5,
            2.5,
          );
        }
      }
      screen.setTransform(1, 0, 0, 1, 0, 0);

      cost = 0.85 * cost + 0.15 * (performance.now() - start);
    }
    if (!dirty) {
      composite();
      return;
    }
    dirty = false;
    if (
      canvas.width !== Math.round(w * dpr) ||
      canvas.height !== Math.round(h * dpr)
    ) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    for (const layer of [ground, skyline])
      if (layer.width !== canvas.width || layer.height !== canvas.height) {
        layer.width = canvas.width;
        layer.height = canvas.height;
      }
    ctx = ground.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const atmosphere = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      5,
      w * 0.5,
      h * 0.45,
      Math.max(10, w * 0.72),
    );
    atmosphere.addColorStop(0, "#293c40");
    atmosphere.addColorStop(0.58, "#15252b");
    atmosphere.addColorStop(1, "#0c171e");
    ctx.fillStyle = atmosphere;
    ctx.fillRect(0, 0, w, h);
    const unit = Math.min(w / 24, h / 15) * zoom,
      c = Math.cos(angle),
      s = Math.sin(angle);
    if (focusTarget) {
      const tx = -(focusTarget.x * c - focusTarget.z * s) * unit,
        ty = -(focusTarget.x * s + focusTarget.z * c) * unit * 0.45;
      const k = motion.matches ? 1 : 0.15;
      dx += (tx - dx) * k;
      dy += (ty - dy) * k;
      dirty = Math.abs(dx - tx) + Math.abs(dy - ty) > 0.4;
    }
    const depth = (x, z) => x * s + z * c;
    const p = (x, z, y = 0) => [
      w * 0.5 + dx + (x * c - z * s) * unit,
      h * 0.56 + dy + (depth(x, z) * 0.45 - y * 0.88) * unit,
    ];
    function path(points, close = false) {
      const v = new Path2D();
      points.forEach(([x, y], i) => (i ? v.lineTo(x, y) : v.moveTo(x, y)));
      if (close) v.closePath();
      return v;
    }
    function poly(points, color) {
      const v = path(points, true);
      ctx.fillStyle = color;
      ctx.fill(v);
      return v;
    }
    function line(points, color, width) {
      const v = path(points);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(v);
      return v;
    }
    const rim = [
      [-9, -9],
      [9, -9],
      [9, 9],
      [-9, 9],
    ];
    for (let i = 0; i < 4; i++) {
      const a = rim[i],
        b = rim[(i + 1) % 4];
      poly([p(...a), p(...b), p(...b, -0.24), p(...a, -0.24)], "#14232a");
    }
    poly(
      rim.map((corner) => p(...corner)),
      "#22373a",
    );
    for (let i = -8; i <= 8; i += 2) {
      for (const points of [
        [p(i, -9), p(i, 9)],
        [p(-9, i), p(9, i)],
      ]) {
        line(points, "#17282e", Math.max(2, unit * 0.18));
        ctx.setLineDash([2, 7]);
        line(points, "#74938b77", 0.75);
        ctx.setLineDash([]);
      }
    }
    for (const g of nodes) {
      if ((g.type === 0 && !layers.apps) || (g.type === 1 && !layers.hosts))
        continue;
      const { x, z } = g;
      poly(
        [
          p(x - 0.63, z - 0.63),
          p(x + 0.63, z - 0.63),
          p(x + 1.08, z + 0.9),
          p(x - 0.2, z + 0.9),
        ],
        "#101e2577",
      );
      poly(
        [
          p(x - 0.76, z - 0.76),
          p(x + 0.76, z - 0.76),
          p(x + 0.76, z + 0.76),
          p(x - 0.76, z + 0.76),
        ],
        "#405452",
      );
    }
    routes = [];
    hits = [];
    trails = [];
    for (const r of layers.roads ? roads : []) {
      const a = p(r.a.x, r.a.z),
        b = p(r.b.x, r.b.z);
      routes.push({ key: r.key, path: line([a, b], "#4f746f", 1.4) });
      trails.push({ a, b, phase: (hash(r.key) % 100) / 100 });
    }
    ctx = skyline.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const g of nodes.sort((a, b) => depth(a.x, a.z) - depth(b.x, b.z))) {
      if ((g.type === 0 && !layers.apps) || (g.type === 1 && !layers.hosts))
        continue;
      const palette = [
        ["#336466", "#1e454c", "#7faea3"],
        ["#745748", "#53423b", "#bf987d"],
        ["#b78b48", "#86663b", "#f4ce8c"],
      ][g.type];
      const full =
        g.type === 2 ? 2.9 : 0.65 + Math.min(3.6, Math.log2(1 + g.n) * 0.5);
      function block(radius, base, top) {
        const corners = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a, b]) => [g.x + a * radius, g.z + b * radius]);
        const floor = corners.map((v) => p(...v, base)),
          roof = corners.map((v) => p(...v, top));
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          if (
            depth(...corners[i]) + depth(...corners[j]) <=
            2 * depth(g.x, g.z)
          )
            continue;
          hits.push({
            key: g.key,
            path: poly([floor[i], floor[j], roof[j], roof[i]], palette[i % 2]),
          });
          if (top - base > 0.28) {
            const count = low ? 2 : 4,
              step = low ? 0.36 : 0.25;
            for (let y = base + 0.14; y < top - 0.06; y += step) {
              const a = p(...corners[i], y),
                b = p(...corners[j], y);
              const windows = new Path2D();
              for (let k = 0; k < count; k++) {
                const f = (k + 0.18) / count,
                  end = (k + 0.68) / count;
                windows.moveTo(
                  a[0] + (b[0] - a[0]) * f,
                  a[1] + (b[1] - a[1]) * f,
                );
                windows.lineTo(
                  a[0] + (b[0] - a[0]) * end,
                  a[1] + (b[1] - a[1]) * end,
                );
              }
              ctx.strokeStyle = g.type === 0 ? "#99e3d3aa" : "#ecd1a0a0";
              ctx.lineWidth = 1.25;
              ctx.stroke(windows);
            }
          }
        }
        hits.push({
          key: g.key,
          path: poly(roof, g.key === chosen ? "#e5fff1" : palette[2]),
        });
      }
      block(0.63, 0, 0.18);
      if (g.type === 1) {
        block(0.52, 0.18, full * 0.7);
        block(0.42, full * 0.7, full);
        block(0.23, full, full + 0.13);
      } else if (g.type === 2) {
        block(0.62, 0.18, 0.72);
        block(0.45, 0.72, 1.65);
        block(0.31, 1.65, full);
        block(0.19, full, full + 0.24);
      } else {
        block(0.5, 0.18, full * 0.45);
        block(0.41, full * 0.45, full);
        block(0.29, full, full + 0.24);
      }
      if (layers.labels && g.type !== 2) {
        const [x, y] = p(g.x, g.z, full + 0.4);
        ctx.fillStyle = "#e3eee9";
        ctx.font = "11px system-ui";
        ctx.fillText(g.key.slice(0, 32), x, y);
      }
      if (g.type === 2) {
        line([p(0, 0, full), p(0, 0, full + 1)], "#e4bc76", 2);
        const [x, y] = p(0, 0, full + 1);
        ctx.fillStyle = "#f5d397";
        ctx.font = "11px monospace";
        ctx.fillText("HQ", x + 5, y);
      }
    }
    composite();
  }
  new ResizeObserver(() => (dirty = true)).observe(canvas);
  requestAnimationFrame(draw);
  return {
    update,
    reset,
    stats: () => ({ fps, cost, nodes: nodes.length, roads: roads.length }),
    layer(key, value) {
      layers[key] = value;
      dirty = true;
    },
    focus(key) {
      focusTarget = nodes.find((g) => g.key === key);
      dirty = true;
    },
    quality(value) {
      quality = value;
      dirty = true;
    },
  };
}
