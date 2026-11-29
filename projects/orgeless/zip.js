/* Tiny zip reader: no libraries needed.
   Reads the central directory, then extracts "stored" and "deflate" entries
   (deflate uses the browser's built-in DecompressionStream). */
(function () {
  'use strict';

  function readEntries(buffer) {
    var dv = new DataView(buffer);
    var u8 = new Uint8Array(buffer);
    var eocd = -1;
    var min = Math.max(0, buffer.byteLength - 22 - 65535);
    for (var i = buffer.byteLength - 22; i >= min; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('That file is not a valid zip archive.');

    var count = dv.getUint16(eocd + 10, true);
    var p = dv.getUint32(eocd + 16, true);
    var decoder = new TextDecoder('utf-8');
    var entries = [];

    for (var n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('The zip directory is damaged.');
      var method = dv.getUint16(p + 10, true);
      var csize = dv.getUint32(p + 20, true);
      var usize = dv.getUint32(p + 24, true);
      var nlen = dv.getUint16(p + 28, true);
      var elen = dv.getUint16(p + 30, true);
      var clen = dv.getUint16(p + 32, true);
      var offset = dv.getUint32(p + 42, true);
      var name = decoder.decode(u8.subarray(p + 46, p + 46 + nlen));
      entries.push({
        name: name, method: method, csize: csize, usize: usize, offset: offset,
        isDir: name.charAt(name.length - 1) === '/'
      });
      p += 46 + nlen + elen + clen;
    }
    return entries;
  }

  async function extract(buffer, entry) {
    var dv = new DataView(buffer);
    var u8 = new Uint8Array(buffer);
    var h = entry.offset;
    if (dv.getUint32(h, true) !== 0x04034b50) throw new Error('A file inside the zip is damaged: ' + entry.name);
    var start = h + 30 + dv.getUint16(h + 26, true) + dv.getUint16(h + 28, true);
    var data = u8.subarray(start, start + entry.csize);

    if (entry.method === 0) return data;
    if (entry.method === 8) {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('This browser cannot unpack compressed zips. Try a current Chrome, Edge, Firefox or Safari.');
      }
      var stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    throw new Error('Unsupported zip compression (method ' + entry.method + ') for ' + entry.name);
  }

  window.ZipReader = { readEntries: readEntries, extract: extract };
})();
