import test from 'node:test';
import assert from 'node:assert/strict';
import { preparePhoto } from '../frontend/prepare-photo.js';

test('prepares a selected photo when createImageBitmap is unavailable', async t => {
  const previous = {
    createImageBitmap: globalThis.createImageBitmap,
    Image: globalThis.Image,
    document: globalThis.document,
    createObjectURL: URL.createObjectURL,
    revokeObjectURL: URL.revokeObjectURL
  };
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (key === 'createObjectURL' || key === 'revokeObjectURL') {
        URL[key] = value;
      } else if (value === undefined) {
        delete globalThis[key];
      } else {
        globalThis[key] = value;
      }
    }
  });

  let drawnImage;
  let releasedUrl;
  const output = new Blob(['webp'], {type:'image/webp'});
  globalThis.createImageBitmap = undefined;
  URL.createObjectURL = () => 'blob:photo';
  URL.revokeObjectURL = url => { releasedUrl = url; };
  globalThis.Image = class {
    naturalWidth = 1200;
    naturalHeight = 800;
    async decode() {}
    set src(value) { this.sourceUrl = value; }
  };
  globalThis.document = {
    createElement(name) {
      assert.equal(name, 'canvas');
      return {
        getContext: () => ({drawImage: image => { drawnImage = image; }}),
        toBlob: callback => callback(output)
      };
    }
  };

  const prepared = await preparePhoto({type:'image/png',size:100}, 600);

  assert.equal(prepared, output);
  assert.equal(drawnImage.naturalWidth, 1200);
  assert.equal(releasedUrl, 'blob:photo');
});
