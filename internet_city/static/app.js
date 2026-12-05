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
  isolated = null;
const atlas = city(document.querySelector("canvas"), (key) => {
  selected = key;
  render();
});
const endpoint = (v) =>
  v?.length ? (v[0].includes(":") ? "[" + v[0] + "]" : v[0]) + ":" + v[1] : "—";
function render() {
  const f = frozen || samples.at(-1);
  if (!f) return;
  const q = $("search").value.trim().toLowerCase();
  const matches = f.rows.filter(
    (r) =>
      (!isolated || r.app === isolated) &&
      ($("scope").value === "All" || r.scope === $("scope").value) &&
      ($("proto").value === "All" || r.protocol === $("proto").value) &&
      [r.app, endpoint(r.remote), endpoint(r.local)].some((s) =>
        s.toLowerCase().includes(q),
      ),
  );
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
  $("rates").textContent = f.rates
    ? f.rates.map((n) => (n / 1024).toFixed(1)).join(" / ") + " KiB/s"
    : "—";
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
