/*  Shelf's side inside the Adobe app.
 *
 *  One file for both hosts: After Effects imports into the project and can drop the clip into
 *  the active comp at the playhead; Premiere imports into the project and can drop it on the
 *  active sequence. After Effects cannot accept a drag from a panel at all (Adobe never built
 *  that API), so clicking is the way in, and it is placed exactly where the playhead is.
 */
var Shelf = (function () {

    function isAE() { return (BridgeTalk.appName === "aftereffects"); }

    function esc(s) { return String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"'); }

    function reply(ok, data) {
        return '{"ok":' + (ok ? "true" : "false") + ',"v":"' + esc(data === undefined ? "" : data) + '"}';
    }

    // ---------- After Effects ----------
    function aeFind(path) {                       // already imported? then reuse it
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it instanceof FootageItem && it.file && it.file.fsName === path) return it;
        }
        return null;
    }

    function aeImport(paths, place, binName) {
        var comp = app.project.activeItem;
        var canPlace = place && (comp instanceof CompItem);
        var folder = null;
        if (binName) {
            for (var i = 1; i <= app.project.numItems; i++) {
                var it = app.project.item(i);
                if (it instanceof FolderItem && it.name === binName) { folder = it; break; }
            }
            if (!folder) folder = app.project.items.addFolder(binName);
        }
        var placed = 0, added = 0;
        for (var p = 0; p < paths.length; p++) {
            var f = new File(paths[p]);
            if (!f.exists) continue;
            var item = aeFind(f.fsName);
            if (!item) {
                var io = new ImportOptions(f);
                if (io.canImportAs(ImportAsType.FOOTAGE)) io.importAs = ImportAsType.FOOTAGE;
                item = app.project.importFile(io);
                added++;
                if (folder) item.parentFolder = folder;
            }
            if (canPlace) {
                var layer = comp.layers.add(item);
                layer.startTime = comp.time;        // at the playhead, not at zero
                placed++;
            }
        }
        return reply(true, added + " imported, " + placed + " placed");
    }

    // ---------- Premiere ----------
    function prFindBin(name) {
        var root = app.project.rootItem;
        for (var i = 0; i < root.children.numItems; i++) {
            var c = root.children[i];
            if (c.type === 2 && c.name === name) return c;      // 2 = BIN
        }
        return root.createBin(name);
    }

    function prImport(paths, place, binName) {
        var bin = binName ? prFindBin(binName) : app.project.rootItem;
        var before = bin.children.numItems;
        app.project.importFiles(paths, true, bin, false);
        var added = bin.children.numItems - before;
        var placed = 0;
        if (place) {
            var seq = app.project.activeSequence;
            if (seq) {
                var at = seq.getPlayerPosition();
                for (var i = before; i < bin.children.numItems; i++) {
                    var track = seq.videoTracks[seq.videoTracks.numTracks - 1];
                    try { track.overwriteClip(bin.children[i], at.seconds); placed++; } catch (e) {}
                }
            }
        }
        return reply(true, added + " imported, " + placed + " placed");
    }

    // ---------- what the panel calls ----------
    return {
        host: function () { return reply(true, isAE() ? "AEFT" : "PPRO"); },

        importFiles: function (json) {
            var req;
            try { req = eval("(" + json + ")"); } catch (e) { return reply(false, "bad request"); }
            if (!req || !req.paths || !req.paths.length) return reply(false, "nothing to import");
            var label = "Shelf: import " + req.paths.length + " clip" + (req.paths.length > 1 ? "s" : "");
            try {
                if (isAE()) {
                    app.beginUndoGroup(label);
                    var r = aeImport(req.paths, req.place, req.bin);
                    app.endUndoGroup();
                    return r;
                }
                return prImport(req.paths, req.place, req.bin);
            } catch (e) {
                try { if (isAE()) app.endUndoGroup(); } catch (e2) {}
                return reply(false, e.toString());
            }
        }
    };
})();
