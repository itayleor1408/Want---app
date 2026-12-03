// TakeReview panel for Premiere Pro (UXP). Talks to the TakeReview app on this computer (127.0.0.1 only).
const ppro = require("premierepro");
const PORTS = [47821, 47822, 47823, 47824, 47825];
let base = null, busy = false, importing = new Set();
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function log(msg, cls) {
  const d = document.createElement("div"); if (cls) d.className = cls;
  d.textContent = new Date().toLocaleTimeString().slice(0, 5) + "  " + msg;
  const box = $("#log"); box.insertBefore(d, box.firstChild);
  while (box.children.length > 8) box.removeChild(box.lastChild);
}

// ---------- connection to the TakeReview app ----------
async function call(path, body) {
  const r = await fetch(base + path, body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
}
async function find() {
  for (const p of PORTS) {
    try {
      const r = await fetch(`http://127.0.0.1:${p}/bridge`);
      const j = await r.json();
      if (j.app === "TakeReview") { base = `http://127.0.0.1:${p}`; return j; }
    } catch (e) { /* not this port */ }
  }
  base = null; return null;
}
async function tick() {
  let st = null;
  try { st = base ? await call("/bridge") : await find(); } catch (e) { base = null; }
  const c = $("#conn");
  if (!st) {
    c.textContent = "Open the TakeReview app to connect"; c.className = "conn bad";
    $("#send").disabled = true; $("#videos").innerHTML = '<div class="empty">Not connected.</div>';
  } else {
    c.textContent = `Connected · TakeReview ${st.version}`; c.className = "conn ok";
    $("#send").disabled = busy;
    renderVideos(st);
    // "Send to Premiere" pressed in TakeReview: bring it in right away
    for (const p of st.pending) if (!importing.has(p.id)) bringBack(p.id, p.title);
  }
  setTimeout(tick, 2000);
}
function renderVideos(st) {
  const box = $("#videos");
  const pend = new Set(st.pending.map(p => p.id));
  const vids = st.videos.filter(v => v.lines > 0).slice(0, 8);
  if (!vids.length) { box.innerHTML = '<div class="empty">No reviewed videos yet.</div>'; return; }
  box.innerHTML = vids.map(v => `<div class="vrow ${pend.has(v.id) ? "pending" : ""}">
      <div class="t"><b>${esc(v.title)}</b><span>${v.working ? "Still transcribing…" : `${v.kept} kept · ${v.decided} of ${v.lines} lines decided`}</span></div>
      <button data-id="${v.id}" ${v.kept && !importing.has(v.id) ? "" : "disabled"}>${importing.has(v.id) ? "Working…" : "Bring in"}</button></div>`).join("");
  box.querySelectorAll("button[data-id]").forEach(b => b.addEventListener("click", () => {
    const v = vids.find(x => x.id === +b.dataset.id); bringBack(v.id, v.title);
  }));
}

// ---------- 1. send the selected clips ----------
async function collectClips(items, out, depth) {
  for (const item of items) {
    const clip = ppro.ClipProjectItem.cast(item);
    if (clip) {
      try {
        if ((await clip.getContentType()) === ppro.Constants.ContentType.MEDIA) {
          const p = await clip.getMediaFilePath();
          if (p) out.push(p);
        }
      } catch (e) { /* not a media clip (sequence, graphic) */ }
      continue;
    }
    const bin = ppro.FolderItem.cast(item);
    if (bin && depth < 6) await collectClips(await bin.getItems(), out, depth + 1);
  }
  return out;
}
async function send() {
  if (busy || !base) return;
  busy = true; $("#send").disabled = true;
  try {
    const project = await ppro.Project.getActiveProject();
    if (!project) throw new Error("Open a project first.");
    const sel = await ppro.ProjectUtils.getSelection(project);
    const items = sel ? await sel.getItems() : [];
    if (!items.length) throw new Error("Select clips or a bin in the Project panel first.");
    const paths = [...new Set(await collectClips(items, [], 0))];
    if (!paths.length) throw new Error("The selection has no video or audio clips.");
    // name the video after the selected bin, else after the first clip's bin, else the project
    let name = "";
    if (items.length === 1 && ppro.FolderItem.cast(items[0])) name = items[0].name;
    else { try { const parent = items[0].getParentBin(); if (parent && parent.name && parent.name !== "Root") name = parent.name; } catch (e) { } }
    if (!name) name = project.name ? String(project.name).replace(/\.prproj$/i, "") : "From Premiere";
    const r = await call("/bridge/send", { name, paths });
    log(`Sent ${paths.length} clip${paths.length === 1 ? "" : "s"} to TakeReview (“${name}”).`, "ok");
    return r;
  } catch (e) {
    log(e.message || String(e), "err");
  } finally { busy = false; $("#send").disabled = !base; }
}

// ---------- 2. bring the review back ----------
async function findBin(parent, name) {
  const items = await parent.getItems();
  for (const it of items) { const b = ppro.FolderItem.cast(it); if (b && it.name === name) return b; }
  return null;
}
async function ensureBin(project, parent, name) {
  let bin = await findBin(parent, name);
  if (bin) return bin;
  project.lockedAccess(() => {
    project.executeTransaction(ca => { ca.addAction(parent.createBinAction(name, false)); }, "TakeReview: create bin");
  });
  bin = await findBin(parent, name);
  if (!bin) throw new Error(`Could not create the “${name}” bin.`);
  return bin;
}
async function allClips(folder, out, depth) {
  for (const it of await folder.getItems()) {
    const clip = ppro.ClipProjectItem.cast(it);
    if (clip) { try { out.push({ item: it, path: await clip.getMediaFilePath() }); } catch (e) { } continue; }
    const bin = ppro.FolderItem.cast(it);
    if (bin && depth < 8) await allClips(bin, out, depth + 1);
  }
  return out;
}
const norm = p => String(p || "").replace(/\\/g, "/").toLowerCase();
async function bringBack(id, title) {
  if (importing.has(id)) return;
  importing.add(id);
  try {
    const project = await ppro.Project.getActiveProject();
    if (!project) throw new Error("Open a project first.");
    log(`Bringing in “${title}”…`);
    const ex = await call("/bridge/export", { video_id: id });
    const root = await project.getRootItem();
    const trBin = await ensureBin(project, root, "TakeReview");
    const ok = await project.importFiles([ex.path], true, ppro.ProjectItem.cast(trBin), false);
    if (!ok) throw new Error("Premiere did not accept the sequence file.");
    // move fully rejected recordings into TakeReview › Rejected (undoable, nothing is deleted)
    let moved = 0;
    if (ex.rejected.length) {
      const want = new Set(ex.rejected.map(norm));
      const clips = (await allClips(root, [], 0)).filter(c => want.has(norm(c.path)));
      if (clips.length) {
        const rej = await ensureBin(project, trBin, "Rejected");
        project.lockedAccess(() => {
          project.executeTransaction(ca => { for (const c of clips) ca.addAction(rej.createMoveItemAction(c.item, rej)); }, "TakeReview: move rejected clips");
        });
        moved = clips.length;
      }
    }
    // open the new sequence
    try {
      const seqs = await project.getSequences();
      const seq = seqs.filter(s => s.name === ex.sequence).pop();
      if (seq) await project.openSequence(seq);
    } catch (e) { }
    const extra = [ex.reshoot ? `${ex.reshoot} re-shoot marker${ex.reshoot === 1 ? "" : "s"}` : "", moved ? `${moved} rejected clip${moved === 1 ? "" : "s"} moved` : "", ex.open ? `${ex.open} line${ex.open === 1 ? "" : "s"} not reviewed yet (left out)` : ""].filter(Boolean).join(" · ");
    log(`“${ex.sequence}”: ${ex.kept} take${ex.kept === 1 ? "" : "s"}${extra ? " · " + extra : ""}.`, "ok");
    await call("/bridge/done", { video_id: id, ok: true, message: extra });
  } catch (e) {
    log(e.message || String(e), "err");
    try { await call("/bridge/done", { video_id: id, ok: false, message: e.message || String(e) }); } catch (x) { }
  } finally { importing.delete(id); }
}

$("#send").addEventListener("click", send);
tick();
