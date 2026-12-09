/*  Shelf's side inside the Adobe app.
 *
 *  One file for both hosts: After Effects imports into the project and can drop the clip into
 *  the active comp at the playhead; Premiere imports into the project and can drop it on the
 *  active sequence. After Effects cannot accept a drag from a panel at all (Adobe never built
 *  that API), so clicking is the way in, and it is placed exactly where the playhead is.
 *
 *  Everything here reports per file. One clip the host will not read must not take the other
 *  nine down with it, and "it did not work" is not an answer anybody can act on.
 */
var Shelf = (function () {

    function isAE() { return (BridgeTalk.appName === "aftereffects"); }

    /* JSON by hand: ExtendScript has no JSON, and a raw filename carries quotes, backslashes,
       newlines and Hebrew, any of which would hand the panel something it cannot parse. */
    function esc(s) {
        s = String(s);
        var out = "", i, c, code;
        for (i = 0; i < s.length; i++) {
            c = s.charAt(i); code = s.charCodeAt(i);
            if (c === '"' || c === "\\") out += "\\" + c;
            else if (code < 32 || code > 126) out += "\\u" + ("000" + code.toString(16)).slice(-4);
            else out += c;
        }
        return out;
    }
    function q(s) { return '"' + esc(s) + '"'; }
    function list(a) {
        var out = [], i;
        for (i = 0; i < a.length; i++) out.push(q(a[i]));
        return "[" + out.join(",") + "]";
    }
    function fail(msg) { return '{"ok":false,"why":' + q(msg) + "}"; }

    /*  Opening a file by name is the part that goes wrong, and it goes wrong invisibly.
     *
     *  File() treats what it is handed as URI notation, so a name holding % or # or a Hebrew
     *  letter means one thing to the panel, which read it off the disk with Node, and another
     *  thing here. Spelling the name a few ways covers most of it.
     *
     *  What covers the rest is not spelling it at all: ask the folder for its files and match
     *  one. Then the name never has to survive a round trip, because it is the host's own.
     */
    function lastSep(p) {
        var a = String(p).lastIndexOf("/"), b = String(p).lastIndexOf("\\");
        return a > b ? a : b;
    }
    function plain(s) {
        try { s = decodeURI(String(s)); } catch (e) {}
        return String(s).toLowerCase();
    }

    function openFile(raw, uri) {
        var tries = [uri, raw, String(raw).replace(/\//g, "\\"), String(raw).replace(/%/g, "%25")];
        var i, f, dir, nm, folder, kids, k, want;

        for (i = 0; i < tries.length; i++) {
            if (!tries[i]) continue;
            try { f = new File(tries[i]); if (f && f.exists) return f; } catch (e) {}
        }

        // Nothing spelled it right. Let the folder name its own files instead.
        i = lastSep(raw);
        if (i < 0) return null;
        dir = String(raw).substring(0, i);
        nm = String(raw).substring(i + 1);
        want = plain(nm);
        try {
            folder = new Folder(dir);
            if (!folder.exists) folder = new Folder(String(dir).replace(/\//g, "\\"));
            if (!folder.exists && uri) folder = new Folder(String(uri).substring(0, lastSep(uri)));
            if (!folder.exists) return null;
            kids = folder.getFiles();
            for (k = 0; k < kids.length; k++) {
                if (!(kids[k] instanceof File)) continue;
                if (plain(kids[k].name) === want || plain(kids[k].displayName) === want) return kids[k];
            }
        } catch (e2) {}
        return null;
    }

    /* When a clip will not open, say what the host actually saw, not what we assume. "It is not
       on the disk" is a guess, and a wrong one when the panel listed the file a second ago. */
    function why(raw, uri) {
        var i = lastSep(raw), dir = i < 0 ? "" : String(raw).substring(0, i), out = "";
        try { out = "tried " + new File(raw).fsName; } catch (e) { out = "tried " + raw; }
        try {
            var fo = new Folder(dir);
            out += fo.exists ? " | folder ok" : " | folder not found: " + dir;
        } catch (e2) { out += " | folder unreadable"; }
        return out;
    }

    function same(a, b) {
        return String(a).replace(/\\/g, "/").toLowerCase() === String(b).replace(/\\/g, "/").toLowerCase();
    }

    // ---------- After Effects ----------
    function aeFind(file) {                       // already imported? then reuse it
        var i, it;
        for (i = 1; i <= app.project.numItems; i++) {
            it = app.project.item(i);
            try {
                if (it instanceof FootageItem && it.file && same(it.file.fsName, file.fsName)) return it;
            } catch (e) {}
        }
        return null;
    }

    function aeFolder(name) {
        var i, it;
        if (!name) return null;
        for (i = 1; i <= app.project.numItems; i++) {
            it = app.project.item(i);
            if (it instanceof FolderItem && it.name === name) return it;
        }
        return app.project.items.addFolder(name);
    }

    function aeImport(req) {
        var comp = app.project.activeItem;
        var wantPlace = !!req.place;
        var canPlace = wantPlace && (comp instanceof CompItem);
        var folder = aeFolder(req.bin);
        var added = 0, reused = 0, placed = 0, missing = [], failed = [], names = [];
        var i, f, item, io, layer, p;

        for (i = 0; i < req.paths.length; i++) {
            p = req.paths[i];
            f = openFile(p, req.uris ? req.uris[i] : null);
            if (!f) {
                missing.push(String(p).replace(/^.*[\/\\]/, "") + " - " + why(p, req.uris ? req.uris[i] : null));
                continue;
            }
            names.push(f.name);
            try {
                item = aeFind(f);
                if (item) reused++;
                else {
                    io = new ImportOptions(f);
                    if (io.canImportAs(ImportAsType.FOOTAGE)) io.importAs = ImportAsType.FOOTAGE;
                    // A numbered name is a still, not a sequence: say so, or After Effects asks.
                    try { io.sequence = false; } catch (eSeq) {}
                    item = app.project.importFile(io);
                    added++;
                    if (folder) { try { item.parentFolder = folder; } catch (e2) {} }
                }
            } catch (e) {
                failed.push(f.name + " - " + e.toString().replace(/^Error:?\s*/i, ""));
                continue;
            }
            if (canPlace) {
                try {
                    layer = comp.layers.add(item);
                    layer.startTime = comp.time;        // at the playhead, not at zero
                    placed++;
                } catch (e3) {
                    failed.push(f.name + " - " + e3.toString().replace(/^Error:?\s*/i, ""));
                }
            }
        }
        return '{"ok":true,"added":' + added + ',"reused":' + reused + ',"placed":' + placed +
               ',"missing":' + list(missing) + ',"failed":' + list(failed) +
               ',"nocomp":' + (wantPlace && !canPlace ? "true" : "false") + "}";
    }

    // ---------- Premiere ----------
    function prFindBin(name) {
        var root = app.project.rootItem, i, c;
        if (!name) return root;
        for (i = 0; i < root.children.numItems; i++) {
            c = root.children[i];
            if (c.type === 2 && c.name === name) return c;      // 2 = BIN
        }
        return root.createBin(name);
    }

    function prHas(bin, name) {
        var i;
        for (i = 0; i < bin.children.numItems; i++) {
            if (bin.children[i].name === name) return bin.children[i];
        }
        return null;
    }

    function prImport(req) {
        var bin = prFindBin(req.bin);
        var want = [], leaf = [], i, p, nm, had = {}, item, f;
        var missingNow = [];
        for (i = 0; i < req.paths.length; i++) {
            p = String(req.paths[i]);
            f = openFile(p, req.uris ? req.uris[i] : null);
            if (!f) {
                missingNow.push(p.replace(/^.*[\/\\]/, "") + " - " + why(p, req.uris ? req.uris[i] : null));
                continue;
            }
            nm = f.name;
            want.push(f.fsName); leaf.push(nm);          // the host's own spelling, not ours
            if (prHas(bin, nm)) had[nm] = true;
        }
        if (!want.length) {
            return '{"ok":true,"added":0,"reused":0,"placed":0,"missing":' + list(missingNow) +
                   ',"failed":[],"nocomp":false}';
        }
        try { app.project.importFiles(want, true, bin, false); }
        catch (e) { return fail(e.toString()); }

        var added = 0, reused = 0, placed = 0, missing = missingNow, failed = [], landed = [];
        for (i = 0; i < leaf.length; i++) {
            item = prHas(bin, leaf[i]);
            if (!item) { missing.push(leaf[i]); continue; }
            if (had[leaf[i]]) reused++; else added++;
            landed.push(item);
        }

        if (req.place) {
            var seq = app.project.activeSequence;
            if (!seq) {
                return '{"ok":true,"added":' + added + ',"reused":' + reused + ',"placed":0,"missing":' +
                       list(missing) + ',"failed":' + list(failed) + ',"nocomp":true}';
            }
            var at = seq.getPlayerPosition();
            var track = seq.videoTracks[seq.videoTracks.numTracks - 1];
            for (i = 0; i < landed.length; i++) {
                try { track.overwriteClip(landed[i], at.seconds); placed++; }
                catch (e4) { failed.push(landed[i].name + " - " + e4.toString().replace(/^Error:?\s*/i, "")); }
            }
        }
        return '{"ok":true,"added":' + added + ',"reused":' + reused + ',"placed":' + placed +
               ',"missing":' + list(missing) + ',"failed":' + list(failed) + ',"nocomp":false}';
    }

    // ---------- what the panel calls ----------
    return {
        host: function () { return '{"ok":true,"host":' + q(isAE() ? "AEFT" : "PPRO") + "}"; },

        importFiles: function (json) {
            var req;
            try { req = eval("(" + json + ")"); } catch (e) { return fail("bad request"); }
            if (!req || !req.paths || !req.paths.length) return fail("nothing to import");
            var label = "Shelf: import " + req.paths.length + " clip" + (req.paths.length > 1 ? "s" : "");
            var open = false;
            try {
                if (isAE()) {
                    app.beginUndoGroup(label); open = true;
                    var r = aeImport(req);
                    app.endUndoGroup(); open = false;
                    return r;
                }
                return prImport(req);
            } catch (e) {
                if (open) { try { app.endUndoGroup(); } catch (e2) {} }
                return fail(e.toString());
            }
        }
    };
})();
