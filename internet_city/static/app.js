import { applyFrame } from "./inventory.js";
import { city } from "./city.js";
const $ = (id) => document.getElementById(id);
const token = location.hash.slice(1) || sessionStorage.getItem("session");
if (location.hash) {
  sessionStorage.setItem("session", token);
  history.replaceState(null, "", "/");
}
let rows = new Map(),
  samples = [],
  frozen = null,
  selected = "",
  seq = -1,
  playing = null,
  recording = true,
  isolated = null,
  view = "flow",
  sort = { key: "app", direction: 1 };
const atlas = city(document.querySelector("canvas"), (key) => {
  selected = key;
  render();
});
const endpoint = (v) =>
  v?.length ? (v[0].includes(":") ? "[" + v[0] + "]" : v[0]) + ":" + v[1] : "—";
function filteredRows(frame) {
  const q = $("search").value.trim().toLowerCase();
  return frame.rows.filter(
    (r) =>
      (!isolated || r.app === isolated) &&
      ($("scope").value === "All" || r.scope === $("scope").value) &&
      ($("proto").value === "All" || r.protocol === $("proto").value) &&
      [r.app, endpoint(r.remote), endpoint(r.local), r.destination || ""].some(
        (value) => value.toLowerCase().includes(q),
      ),
  );
}
function svg(name, attributes = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes))
    node.setAttribute(key, value);
  return node;
}
function drawFlowMap(matches) {
  const map = $("flowMap");
  map.replaceChildren();
  map.setAttribute("viewBox", "0 0 900 650");
  const groups = new Map();
  for (const row of matches) {
    const address = row.remote?.length
      ? endpoint(row.remote)
      : row.destination
        ? "Destination " + row.destination
        : "Listening / unconnected";
    const key = JSON.stringify([row.app, address]);
    const group = groups.get(key) || {
      app: row.app,
      address,
      count: 0,
      protocols: new Set(),
      states: new Set(),
      example: row,
    };
    group.count++;
    group.protocols.add(row.protocol);
    group.states.add(row.state);
    groups.set(key, group);
  }
  const ranked = [...groups.values()].sort(
    (a, b) => b.count - a.count || a.app.localeCompare(b.app),
  );
  if (!ranked.length) {
    const empty = svg("text", {
      x: 450,
      y: 330,
      class: "map-note",
      "text-anchor": "middle",
    });
    empty.textContent = matches.length
      ? "No remote socket relationships in this sample."
      : "No observed sockets match these filters.";
    map.append(empty);
    return;
  }
  const shown = ranked.slice(0, 28);
  const apps = [...new Set(shown.map((g) => g.app))].sort();
  const destinations = [...new Set(shown.map((g) => g.address))].sort();
  const appY = new Map(
    apps.map((name, i) => [
      name,
      92 + ((i + 0.5) * 490) / Math.max(1, apps.length),
    ]),
  );
  const destY = new Map(
    destinations.map((name, i) => [
      name,
      92 + ((i + 0.5) * 490) / Math.max(1, destinations.length),
    ]),
  );
  const edgeGroup = svg("g", { "aria-label": "Grouped socket relationships" });
  for (const group of shown) {
    const y1 = appY.get(group.app),
      y2 = destY.get(group.address);
    const path = svg("path", {
      d: `M 270 ${y1} C 440 ${y1}, 460 ${y2}, 630 ${y2}`,
      class: "flow-edge " + ([...group.protocols][0] || "TCP").toLowerCase(),
      "stroke-width": String(Math.min(8, 1.5 + Math.log2(group.count))),
      tabindex: "0",
      role: "button",
    });
    const title = svg("title");
    title.textContent = `${group.app} → ${group.address} · ${group.count} observed socket${group.count === 1 ? "" : "s"} · ${[...group.protocols].join(", ")} · ${[...group.states].join(", ")}`;
    path.append(title);
    path.addEventListener("click", () => {
      selected = group.example.id;
      render();
    });
    path.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        path.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }
    });
    edgeGroup.append(path);
  }
  map.append(edgeGroup);
  const appHeading = svg("text", { x: 42, y: 86, class: "map-column" });
  appHeading.textContent = "APPLICATIONS";
  map.append(appHeading);
  const destHeading = svg("text", { x: 644, y: 86, class: "map-column" });
  destHeading.textContent = "DESTINATIONS";
  map.append(destHeading);
  for (const [name, y] of appY) {
    const node = svg("g", {
      class: "flow-node app-node",
      tabindex: "0",
      role: "button",
    });
    node.append(
      svg("rect", { x: 30, y: y - 15, width: 240, height: 30, rx: 5 }),
    );
    const text = svg("text", { x: 44, y: y + 4 });
    text.textContent = name.length > 26 ? name.slice(0, 25) + "…" : name;
    node.append(text);
    const choose = () => {
      isolated = name;
      selected = "app " + name;
      render();
    };
    node.addEventListener("click", choose);
    node.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") choose();
    });
    map.append(node);
  }
  for (const [name, y] of destY) {
    const node = svg("g", {
      class: "flow-node destination-node",
      tabindex: "0",
      role: "button",
    });
    node.append(
      svg("rect", { x: 632, y: y - 15, width: 236, height: 30, rx: 5 }),
    );
    const text = svg("text", { x: 644, y: y + 4 });
    text.textContent = name.length > 25 ? name.slice(0, 24) + "…" : name;
    node.append(text);
    const choose = () => {
      const row = matches.find(
        (item) =>
          (item.remote?.length
            ? endpoint(item.remote)
            : item.destination
              ? "Destination " + item.destination
              : "Listening / unconnected") === name,
      );
      if (!row) return;
      $("search").value = "";
      isolated = null;
      selected = "host " + (row.destination || row.remote?.[0] || "");
      render();
    };
    node.addEventListener("click", choose);
    node.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") choose();
    });
    map.append(node);
  }
  if (ranked.length > shown.length) {
    const note = svg("text", {
      x: 450,
      y: 620,
      class: "map-note",
      "text-anchor": "middle",
    });
    note.textContent = `Showing ${shown.length} of ${ranked.length} groups · line width counts sockets, not bandwidth`;
    map.append(note);
  } else {
    const note = svg("text", {
      x: 450,
      y: 620,
      class: "map-note",
      "text-anchor": "middle",
    });
    note.textContent =
      "Click an application, endpoint, or line · line width counts sockets, not bandwidth";
    map.append(note);
  }
}
function drawActivity() {
  const chart = $("activityChart");
  chart.replaceChildren();
  const values = samples.map((frame) => filteredRows(frame).length);
  if (!values.length) return;
  const max = Math.max(1, ...values);
  const points = values
    .map(
      (value, i) =>
        `${values.length === 1 ? 150 : (i * 300) / (values.length - 1)},${46 - (value / max) * 38}`,
    )
    .join(" ");
  chart.append(
    svg("polygon", { points: `0,52 ${points} 300,52`, class: "activity-area" }),
    svg("polyline", { points, class: "activity-line" }),
  );
  $("sampleCount").textContent = `${values.at(-1)} now · peak ${max}`;
  $("sampleOldest").textContent = new Date(
    samples[0].time * 1000,
  ).toLocaleTimeString();
  $("sampleNewest").textContent = new Date(
    samples.at(-1).time * 1000,
  ).toLocaleTimeString();
}
function drawEvents() {
  const end = frozen ? samples.indexOf(frozen) : samples.length - 1;
  const start = Math.max(0, end - 20);
  const observed = [];
  for (let i = start + 1; i <= end; i++) {
    if (
      samples[i].snapshot ||
      samples[i].seq !== samples[i - 1].seq + 1 ||
      samples[i].mode !== samples[i - 1].mode
    )
      continue;
    const before = new Map(samples[i - 1].rows.map((row) => [row.id, row]));
    const after = new Map(samples[i].rows.map((row) => [row.id, row]));
    for (const [id, row] of after) {
      const prior = before.get(id);
      if (!prior)
        observed.push({ kind: "OPEN", row, frame: samples[i], index: i });
      else if (prior.state !== row.state)
        observed.push({
          kind: "STATE",
          row,
          previous: prior.state,
          frame: samples[i],
          index: i,
        });
    }
    for (const [id, row] of before)
      if (!after.has(id))
        observed.push({
          kind: "NO LONGER OBSERVED",
          row,
          frame: samples[i - 1],
          index: i - 1,
        });
  }
  observed.sort((a, b) => b.index - a.index);
  const recent = observed.slice(0, 12);
  const feed = $("eventFeed");
  feed.replaceChildren(
    ...recent.map((event) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "event-entry";
      const when = document.createElement("time");
      when.textContent = new Date(
        event.frame.time * 1000,
      ).toLocaleTimeString();
      const headline = document.createElement("strong");
      headline.textContent = event.kind;
      const detail = document.createElement("span");
      detail.textContent =
        event.kind === "STATE"
          ? `${event.row.app} · ${event.previous} → ${event.row.state} · ${endpoint(event.row.remote)}`
          : `${event.row.app} · ${event.row.protocol} · ${endpoint(event.row.remote)} · ${event.row.state}`;
      button.append(when, headline, detail);
      button.onclick = () => {
        frozen = samples[event.index];
        selected = event.row.id;
        render();
      };
      item.append(button);
      return item;
    }),
  );
  $("eventSummary").textContent = observed.length
    ? `${observed.length} change${observed.length === 1 ? "" : "s"} in recent samples`
    : "No changes observed in recent samples";
}
function drawLedger(matches) {
  const value = (row) =>
    sort.key === "remote" ? endpoint(row.remote) : row[sort.key] || "";
  const sorted = [...matches].sort(
    (a, b) =>
      String(value(a)).localeCompare(String(value(b)), undefined, {
        numeric: true,
      }) * sort.direction,
  );
  const body = $("connectionRows");
  body.replaceChildren(
    ...sorted.slice(0, 500).map((row) => {
      const tr = document.createElement("tr");
      tr.tabIndex = 0;
      for (const text of [
        row.app,
        row.protocol,
        endpoint(row.remote),
        row.state,
        new Date(row.first * 1000).toLocaleTimeString(),
      ]) {
        const cell = document.createElement("td");
        cell.textContent = text;
        tr.append(cell);
      }
      const choose = () => {
        selected = row.id;
        render();
      };
      tr.addEventListener("click", choose);
      tr.addEventListener("keydown", (event) => {
        if (event.key === "Enter") choose();
      });
      return tr;
    }),
  );
  $("ledgerSummary").textContent =
    matches.length > 500
      ? `Showing 500 of ${matches.length} sockets. Search to narrow.`
      : `${matches.length} sampled sockets`;
}
function setView(next) {
  view = next;
  document.querySelector(".atlas").dataset.view = next;
  const cityView = next === "city";
  document.querySelector("canvas").hidden = !cityView;
  document
    .querySelectorAll(".ground-layer, .skyline-layer")
    .forEach((layer) => {
      layer.hidden = !cityView;
    });
  $("flowMap").hidden = next !== "flow";
  $("ledger").hidden = next !== "ledger";
  $("viewTitle").textContent = cityView
    ? "Metropolitan view"
    : next === "flow"
      ? "Connection pathways"
      : "Observed connections";
  for (const [id, value] of [
    ["cityTab", "city"],
    ["flowTab", "flow"],
    ["ledgerTab", "ledger"],
  ])
    $(id).setAttribute("aria-selected", String(next === value));
  render();
}
function render() {
  const f = frozen || samples.at(-1);
  if (!f) return;
  const matches = filteredRows(f);
  atlas.update(matches, selected);
  $("mode").textContent = [
    f.mode === "demo" ? "DEMO MODE" : "LIVE SOURCE",
    frozen ? "REPLAY" : "",
    f.privacy ? "MASKED" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  $("status").textContent =
    f.status +
    " · " +
    new Date(f.time * 1000).toLocaleTimeString() +
    (f.capped ? " · capped at 2,048" : "");
  $("count").textContent = matches.length;
  $("appsCount").textContent = new Set(matches.map((row) => row.app)).size;
  $("destCount").textContent = new Set(
    matches
      .filter((row) => row.remote?.length || row.destination)
      .map((row) =>
        row.remote?.length ? endpoint(row.remote) : row.destination,
      ),
  ).size;
  $("activeCount").textContent = matches.filter(
    (row) => row.state === "ESTABLISHED",
  ).length;
  $("rates").textContent = f.rates
    ? f.rates.map((n) => (n / 1024).toFixed(1)).join(" / ") + " KiB/s"
    : "—";
  $("changeCount").textContent =
    `${f.changes || 0} socket changes in latest sample`;
  $("alert").textContent = f.alert
    ? [
        f.alert.severity +
          " · " +
          new Date(f.alert.time * 1000).toLocaleTimeString(),
        f.alert.reason,
        f.alert.evidence,
        f.alert.applications.join(", "),
        f.alert.limitation,
        f.alert.investigate,
      ].join(" · ")
    : "";
  const list = $("list");
  const reusable = new Map([...list.children].map((b) => [b.dataset.key, b]));
  const next = [];
  for (const r of matches.slice(0, 100)) {
    const b = reusable.get(r.id) || document.createElement("button");
    b.dataset.key = r.id;
    b.textContent = r.app + " · " + r.protocol + " " + endpoint(r.remote);
    b.onclick = () => {
      selected = r.id;
      render();
    };
    next.push(b);
  }
  if (
    next.length !== list.childNodes.length ||
    next.some((b, i) => list.children[i] !== b)
  )
    list.replaceChildren(...next);
  if (!matches.length)
    list.textContent = f.rows.length
      ? "No sockets match these filters."
      : "No visible sockets in this sample.";
  if (matches.length > 100)
    list.append("Showing first 100. Search to narrow the list.");
  drawActivity();
  drawEvents();
  if (view === "flow") drawFlowMap(matches);
  if (view === "ledger") drawLedger(matches);
  const inspected = matches.filter(
    (r) =>
      r.id === selected ||
      "app " + r.app === selected ||
      "host " + (r.destination || r.remote?.[0]) === selected,
  );
  const r = inspected[0];
  $("isolate").hidden = !r && !isolated;
  $("isolate").textContent = isolated
    ? "Show all applications"
    : "Isolate application";
  $("isolate").onclick = () => {
    isolated = isolated ? null : r.app;
    render();
  };
  $("focus").hidden = !r && selected !== "HQ";
  $("focus").onclick = () =>
    atlas.focus(r && selected === r.id ? "app " + r.app : selected);
  $("inspect").textContent =
    selected === "HQ"
      ? "Local computer · center of the observed network namespace."
      : r
        ? (inspected.length > 1
            ? inspected.length + " matching sockets · first example\n"
            : "") +
          [
            r.app + " · PID " + (r.pid ?? "unavailable"),
            r.protocol + " · " + r.state,
            "Name-based category: " + r.category,
            endpoint(r.local) + " → " + endpoint(r.remote),
            r.scope,
            ...(r.queues
              ? ["TCP queues (send / receive): " + r.queues.join(" / ") + " B"]
              : []),
            "First seen " + new Date(r.first * 1000).toLocaleTimeString(),
            f.mode === "demo"
              ? "Synthetic sample"
              : "Source: psutil socket inventory",
          ].join("\n")
        : selected
          ? "Selection absent from this view."
          : "Select a tower, route or socket.";
  if (selected === "HQ") {
    $("selectionSummary").textContent =
      "Local host · host interface counters combine traffic across interfaces and are not per connection.";
  } else if (inspected.length) {
    const states = new Map();
    for (const row of inspected)
      states.set(row.state, (states.get(row.state) || 0) + 1);
    const label = isolated || r.app;
    $("selectionSummary").textContent =
      `${label} · ${inspected.length} visible socket${inspected.length === 1 ? "" : "s"} · ${[...states].map(([state, count]) => `${state} ${count}`).join(" · ")}`;
  } else {
    $("selectionSummary").textContent =
      "Select an application, destination, or socket to narrow the observed relationships.";
  }
  $("timeline").max = Math.max(0, samples.length - 1);
  $("timeline").value = frozen
    ? Math.max(0, samples.indexOf(frozen))
    : samples.length - 1;
  $("pause").textContent = frozen ? "Resume live" : "Pause";
}
function ingest(frame) {
  const sample = applyFrame(rows, seq, frame);
  if (sample) {
    seq = frame.seq;
    samples.push(sample);
    if (samples.length > (recording ? 60 : 1)) samples.shift();
    if (!frozen) render();
  }
}
let retry = 500;
function connect() {
  const ws = new WebSocket("ws://" + location.host + "/stream");
  ws.onopen = () => ws.send(token || "");
  ws.onmessage = (e) => {
    const frame = JSON.parse(e.data);
    retry = 500;
    try {
      ingest(frame);
    } catch {
      ws.close(4000, "Resynchronize");
    }
  };
  ws.onclose = (e) => {
    $("status").textContent =
      e.code === 1008
        ? "Open the private session link printed by the CLI."
        : "Disconnected · reconnecting";
    if (e.code !== 1008) {
      setTimeout(connect, retry);
      retry = Math.min(8000, 2 * retry);
    }
  };
}
function stopPlay() {
  clearInterval(playing);
  playing = null;
  $("play").textContent = "Replay";
}
$("timeline").oninput = () => {
  stopPlay();
  frozen = samples[+$("timeline").value];
  render();
};
$("pause").onclick = () => {
  stopPlay();
  frozen = frozen ? null : samples.at(-1);
  render();
};
$("play").onclick = () => {
  if (playing) {
    stopPlay();
    return;
  }
  if (!samples.length) return;
  const clip = samples.slice();
  let i = Math.max(0, clip.indexOf(frozen));
  frozen = clip[i];
  render();
  $("play").textContent = "Stop";
  playing = setInterval(
    () => {
      if (++i >= clip.length) {
        stopPlay();
        return;
      }
      frozen = clip[i];
      render();
    },
    1000 / parseInt($("speed").value),
  );
};
$("scope").onchange = render;
$("proto").onchange = render;
$("search").oninput = render;
$("cityTab").onclick = () => setView("city");
$("flowTab").onclick = () => setView("flow");
$("ledgerTab").onclick = () => setView("ledger");
for (const button of document.querySelectorAll("[data-sort]"))
  button.onclick = () => {
    const key = button.dataset.sort;
    sort = { key, direction: sort.key === key ? -sort.direction : 1 };
    if (view === "ledger") render();
  };
$("downloadCsv").onclick = () => {
  const frame = frozen || samples.at(-1);
  if (!frame) return;
  const columns = [
    "app",
    "category",
    "pid",
    "protocol",
    "local",
    "remote",
    "state",
    "scope",
    "first",
  ];
  const quote = (value) =>
    '"' + String(value ?? "").replaceAll('"', '""') + '"';
  const content = [
    columns.map(quote).join(","),
    ...filteredRows(frame).map((row) =>
      columns
        .map((key) =>
          quote(
            ["local", "remote"].includes(key) ? endpoint(row[key]) : row[key],
          ),
        )
        .join(","),
    ),
  ].join("\r\n");
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `internet-city-${frame.mode}-connections.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("reset").onclick = atlas.reset;
const preset = localStorage.getItem("city-quality");
if (["Low", "Auto", "High", "Balanced"].includes(preset))
  $("quality").value = preset;
atlas.quality($("quality").value);
$("quality").onchange = () => {
  atlas.quality($("quality").value);
  localStorage.setItem("city-quality", $("quality").value);
};
const guide = document.querySelector("dialog");
$("close").onclick = () => guide.close();
$("history").onchange = () => {
  recording = $("history").checked;
  stopPlay();
  frozen = null;
  samples = samples.slice(-1);
  render();
};
$("clear").onclick = () => {
  stopPlay();
  frozen = null;
  samples = samples.slice(-1);
  render();
};
$("export").onclick = () => {
  const f = frozen || samples.at(-1);
  if (!f) return;
  const u = URL.createObjectURL(
    new Blob([JSON.stringify(f)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = u;
  a.download = "internet-city-" + f.mode + "-sample.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
};
document.addEventListener("keydown", (e) => {
  if (["INPUT", "SELECT", "BUTTON"].includes(e.target.tagName) || guide.open)
    return;
  if (e.key === "/") {
    e.preventDefault();
    $("search").focus();
  }
  if (e.key === "r") atlas.reset();
  if (e.key === " ") {
    e.preventDefault();
    $("pause").click();
  }
});
connect();
async function archiveRequest(path, method = "GET") {
  const res = await fetch(path, {
    method,
    headers: { Authorization: "Bearer " + token },
  });
  if (!res.ok) throw Error("Archive request failed · " + res.status);
  return res.status === 204 ? null : res.json();
}
async function refreshArchive() {
  const catalog = await archiveRequest("/archive");
  $("storage").textContent =
    catalog.samples.length +
    " saved · " +
    Math.ceil(catalog.bytes / 1024) +
    " KiB on disk";
  $("saved").replaceChildren(
    ...catalog.samples.map(
      ([id, t]) => new Option(new Date(t * 1000).toLocaleString(), id),
    ),
  );
}
$("help").onclick = async () => {
  guide.showModal();
  $("archives").hidden = !samples.at(-1)?.archive;
  if (!$("archives").hidden)
    try {
      await refreshArchive();
    } catch (e) {
      $("storage").textContent = e.message;
    }
};
$("load").onclick = async () => {
  if (!$("saved").value) return;
  try {
    const f = await archiveRequest(
      "/archive?id=" + encodeURIComponent($("saved").value),
    );
    stopPlay();
    frozen = { ...f, rows: f.up };
    render();
    guide.close();
  } catch (e) {
    $("storage").textContent = e.message;
  }
};
$("erase").onclick = async () => {
  if (!confirm("Clear saved samples for this mode? Collection will continue."))
    return;
  try {
    await archiveRequest("/archive/clear", "POST");
    await refreshArchive();
  } catch (e) {
    $("storage").textContent = e.message;
  }
};

for (const key of ["apps", "hosts", "roads", "labels"])
  $(key).onchange = () => atlas.layer(key, $(key).checked);
setInterval(() => {
  const s = atlas.stats();
  $("diagnostics").textContent = $("dev").checked
    ? s.fps +
      " draws/s · " +
      s.cost.toFixed(1) +
      " ms draw · " +
      s.nodes +
      " buildings · " +
      s.roads +
      " routes · " +
      (samples.at(-1)?.changes ?? 0) +
      " changes in last sample"
    : "";
}, 1000);

$("picture").onclick = () => {
  const f = frozen || samples.at(-1);
  if (!f) return;
  const ground = document.querySelector(".ground-layer"),
    out = document.createElement("canvas");
  out.width = ground.width;
  out.height = ground.height + 64;
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#132024";
  ctx.fillRect(0, 0, out.width, out.height);
  for (const key of ["ground", "traffic", "skyline"])
    ctx.drawImage(document.querySelector("." + key + "-layer"), 0, 64);
  ctx.fillStyle = "#e1eee7";
  ctx.font = "22px system-ui";
  ctx.fillText("Internet City", 20, 38);
  ctx.font = "13px monospace";
  ctx.fillText(
    [
      f.mode === "demo" ? "DEMO MODE" : "LIVE SOURCE",
      f.privacy ? "MASKED" : "",
      frozen ? "REPLAY" : "",
    ]
      .filter(Boolean)
      .join(" · "),
    180,
    38,
  );
  out.toBlob((blob) => {
    if (!blob) return;
    const u = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = u;
    a.download = "internet-city-" + f.mode + ".png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  });
};
