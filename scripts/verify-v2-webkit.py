"""Optional Linux interoperability check. Uses only the local WebKitGTK view."""
import hashlib
import json
from pathlib import Path
import sys

import gi
gi.require_version("WebKit2", "4.0")
gi.require_version("Gtk", "3.0")
from gi.repository import GLib, Gtk, WebKit2 as W

source = Path("qa/v2/lab.html").resolve()
out = Path("qa/v2/interop")
out.mkdir(parents=True, exist_ok=True)
version = ".".join(map(str, (W.get_major_version(), W.get_minor_version(), W.get_micro_version())))
external, report, failures = [], [], []
context = W.WebContext.new_ephemeral()
context.set_network_proxy_settings(W.NetworkProxyMode.CUSTOM, W.NetworkProxySettings.new("http://127.0.0.1:1", []))
window = Gtk.OffscreenWindow()
window.set_default_size(390, 844)
view = W.WebView.new_with_context(context)
view.get_settings().set_allow_file_access_from_file_urls(False)
window.add(view)
window.show_all()

check = """
(() => {
  const result = [];
  for(const kind of ["vector","arm"]){
    const host = document.querySelector('[data-vn-scene="'+kind+'"]');
    if(!host || !host.sceneController)throw Error('No runtime: '+kind);
    const {snapshot} = host.sceneController;
    const stage = host.querySelector('[data-stage]');
    const before=snapshot();
    stage.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
    const after=snapshot();
    if(before.x===after.x)throw Error('Unchanged state');
    const error=kind==='arm' ? Math.abs(after.x-after.length*Math.cos(after.angle*Math.PI/180))
      : Math.abs(after.magnitude-Math.hypot(after.x,after.y));
    if(error>1e-8)throw Error('Incorrect calculation');
    stage.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}));
    if(JSON.stringify(snapshot())!==JSON.stringify(before))throw Error('Reset');
    result.push({kind,before,after,error});
  }
  if([...document.images].some(el=>!el.naturalWidth))throw Error('Image failed to load');
  return JSON.stringify({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,result});
})()
"""
def stop(reason):
    failures.append(str(reason))
    Gtk.main_quit()
    return False

def request(_view, _resource, req):
    uri = req.get_uri()
    if uri.startswith(("http:", "https:")):
        external.append(uri[:200])

def executed(widget, data, _user):
    try:
        value = widget.run_javascript_finish(data).get_js_value()
        record = json.loads(value.to_string())
        if record["scrollWidth"] > record["width"] + 2:
            return stop("Unexpected horizontal scroll")
        report.append(record)
    except Exception as exc:
        return stop(exc)
    Gtk.main_quit()

def loaded(widget, event):
    if event == W.LoadEvent.FINISHED:
        widget.run_javascript(check, None, executed, None)

view.connect("load-changed", loaded)
view.connect("resource-load-started", request)
view.connect("web-process-terminated", lambda _, why: stop(why))
view.load_uri(source.as_uri())
GLib.timeout_add_seconds(25, stop, "Timeout")
Gtk.main()
window.destroy()
info = dict(engine="WebKitGTK", version=version, platform=sys.platform,
            method="offscreen file, synthetic keyboard event, network via blocked proxy",
            sha256=hashlib.sha256(source.read_bytes()).hexdigest(), external=external,
            report=report, errors=failures)
(out / "webkitgtk.json").write_text(json.dumps(info, indent=2))
print("WebKitGTK", version, "reports", len(report), "external", external, "failures", failures)
sys.exit(0 if report and not external and not failures else 1)
