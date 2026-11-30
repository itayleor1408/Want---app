// Lets the Research page ask this extension for the inbox where the browser has no externally_connectable (Safari).
// Runs only on the Research app's own address (see manifest.json). The page can list the inbox, clear what it saved, and tell the extension its address.
window.addEventListener('message', async e => {
  const d = e.data; if (e.source !== window || !d || d.research !== 'req' || !d.msg) return;
  if (!['ping', 'list', 'ack', 'appUrl'].includes(d.msg.op)) return;
  let res; try { res = await chrome.runtime.sendMessage(Object.assign({}, d.msg, { ext: 1 })) } catch (err) { res = { error: String(err) } }
  window.postMessage({ research: 'res', id: d.id, res }, '*');
});
