/**
 * PhotopeaBridge
 * --------------
 * Talks to a hidden Photopea <iframe> over postMessage and exposes a small,
 * promise-based API: open a PSD, drop an image into a Smart Object layer,
 * recolor a Solid Color Fill layer, export a flattened PNG.
 *
 * Photopea runs scripts one at a time and streams back the result of every
 * statement, finishing with the literal string "done". This class queues
 * requests so only one script is in flight at once, and resolves each
 * request's promise once its "done" arrives.
 */

// Helper injected into every script so we can address nested layers with a
// simple "Group>Subgroup>Layer Name" path instead of Photoshop's flat
// getByName-on-immediate-children API.
const PP_HELPERS = `
function ppFindByPath(root, path){
  var parts = path.split('>');
  var layers = root.layers;
  var target = null;
  for (var p = 0; p < parts.length; p++) {
    target = null;
    for (var i = 0; i < layers.length; i++) {
      if (layers[i].name === parts[p]) { target = layers[i]; break; }
    }
    if (!target) return null;
    if (p < parts.length - 1) {
      if (!target.layers) return null;
      layers = target.layers;
    }
  }
  return target;
}
function ppHexToRgb(hex){
  hex = hex.replace('#','');
  return {
    r: parseInt(hex.substring(0,2),16),
    g: parseInt(hex.substring(2,4),16),
    b: parseInt(hex.substring(4,6),16)
  };
}
`;

class PhotopeaBridge {
  constructor(iframe) {
    this.iframe = iframe;
    this.queue = [];
    this.ready = false;
    window.addEventListener("message", (e) => this._onMessage(e));
  }

  /** Wait for the embedded Photopea app to actually be alive and scriptable. */
  waitUntilReady(timeoutMs = 60000) {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const poll = () => {
        if (this.ready) return resolve();
        if (Date.now() - start > timeoutMs) {
          return reject(new Error("Photopea took too long to start."));
        }
        try {
          this.iframe.contentWindow.postMessage("app.echoToOE('__pp_ready__');", "*");
        } catch (e) {
          /* iframe not attached yet, keep polling */
        }
        setTimeout(poll, 400);
      };
      poll();
    });
  }

  _onMessage(e) {
    if (!this.iframe || e.source !== this.iframe.contentWindow) return;
    const data = e.data;

    if (data === "__pp_ready__" && !this.ready) {
      this.ready = true;
      return;
    }

    const current = this.queue[0];
    if (!current) return;

    if (data === "done") {
      this.queue.shift();
      current.resolve(current.buffer);
      this._pump();
      return;
    }
    current.buffer.push(data);
  }

  _pump() {
    if (this.queue.length === 0) return;
    const next = this.queue[0];
    if (next.sent) return;
    next.sent = true;
    this.iframe.contentWindow.postMessage(next.script, "*");
  }

  /** Send a raw script, resolves with an array of everything Photopea echoed back before "done". */
  run(script) {
    return new Promise((resolve, reject) => {
      this.queue.push({ script, buffer: [], sent: false, resolve, reject });
      this._pump();
    });
  }

  /** Open a PSD by public URL as the active document. */
  async openDocument(url) {
    await this.run(`app.open(${JSON.stringify(url)}, null, false); app.echoToOE('opened');`);
  }

  /** Replace a Smart Object layer's contents with an uploaded image (data URL), scaled to cover. */
  async replaceSmartObject(path, dataUrl) {
    const script = `
${PP_HELPERS}
(function(){
  var layer = ppFindByPath(app.activeDocument, ${JSON.stringify(path)});
  if (!layer) { app.echoToOE(JSON.stringify({error:'layer_not_found', path:${JSON.stringify(path)}})); return; }
  app.activeDocument.activeLayer = layer;
  executeAction(stringIDToTypeID('placedLayerEditContents'));
  var soDoc = app.activeDocument;
  var W = soDoc.width, H = soDoc.height;
  app.open(${JSON.stringify(dataUrl)}, null, true);
  var img = soDoc.activeLayer;
  var b = img.bounds;
  var iw = b[2] - b[0], ih = b[3] - b[1];
  var scale = Math.max(W / iw, H / ih) * 100;
  img.resize(scale, scale, AnchorPosition.MIDDLECENTER);
  b = img.bounds;
  var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  img.translate(W / 2 - cx, H / 2 - cy);
  soDoc.flatten();
  soDoc.save();
  soDoc.close();
  app.echoToOE(JSON.stringify({ok:true, path:${JSON.stringify(path)}}));
})();
`;
    const result = await this.run(script);
    return this._checkForError(result);
  }

  /** Recolor a Solid Color Fill layer. */
  async setSolidColor(path, hexColor) {
    const script = `
${PP_HELPERS}
(function(){
  var layer = ppFindByPath(app.activeDocument, ${JSON.stringify(path)});
  if (!layer) { app.echoToOE(JSON.stringify({error:'layer_not_found', path:${JSON.stringify(path)}})); return; }
  app.activeDocument.activeLayer = layer;
  var c = ppHexToRgb(${JSON.stringify(hexColor)});
  function s2t(s){ return app.stringIDToTypeID(s); }
  var ref = new ActionReference();
  ref.putEnumerated(s2t('contentLayer'), s2t('ordinal'), s2t('targetEnum'));
  var desc = new ActionDescriptor();
  desc.putReference(s2t('null'), ref);
  var colorDesc = new ActionDescriptor();
  colorDesc.putDouble(s2t('red'), c.r);
  colorDesc.putDouble(s2t('grain'), c.g);
  colorDesc.putDouble(s2t('blue'), c.b);
  var contentDesc = new ActionDescriptor();
  contentDesc.putObject(s2t('color'), s2t('RGBColor'), colorDesc);
  desc.putObject(s2t('using'), s2t('solidColorLayer'), contentDesc);
  executeAction(s2t('set'), desc, DialogModes.NO);
  app.echoToOE(JSON.stringify({ok:true, path:${JSON.stringify(path)}}));
})();
`;
    const result = await this.run(script);
    return this._checkForError(result);
  }

  /** Export the current document as a flattened PNG, returns an object URL. */
  async exportPNG() {
    const result = await this.run(`app.activeDocument.saveToOE('png');`);
    const buf = result.find((r) => r instanceof ArrayBuffer);
    if (!buf) throw new Error("Photopea did not return an image.");
    const blob = new Blob([buf], { type: "image/png" });
    return URL.createObjectURL(blob);
  }

  _checkForError(result) {
    for (const item of result) {
      if (typeof item === "string" && item.startsWith("{")) {
        try {
          const parsed = JSON.parse(item);
          if (parsed.error) throw new Error(`Layer not found: "${parsed.path}"`);
          return parsed;
        } catch (e) {
          if (e instanceof SyntaxError) continue;
          throw e;
        }
      }
    }
    return null;
  }
}
