// Turns bytes on disk into editor text and back without surprising anyone's diff.
// The editor works in "\n"; the original encoding and line ending are kept alongside.

const UTF8_BOM = Buffer.from([0xef, 0xbb, 0xbf]);

function decodeBytes(buf) {
  if (buf.subarray(0, 3).equals(UTF8_BOM)) return { encoding: 'UTF-8 BOM', text: buf.toString('utf8', 3) };
  if (buf.length % 2 === 0 && buf[0] === 0xff && buf[1] === 0xfe) {
    return { encoding: 'UTF-16 LE', text: buf.toString('utf16le', 2) };
  }
  if (buf.length % 2 === 0 && buf[0] === 0xfe && buf[1] === 0xff) {
    return { encoding: 'UTF-16 BE', text: Buffer.from(buf).swap16().toString('utf16le', 2) };
  }
  if (buf.includes(0)) return null; // binary
  try {
    return { encoding: 'UTF-8', text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buf) };
  } catch {
    return { encoding: 'Latin-1', text: buf.toString('latin1') };
  }
}

function decode(buf) {
  const result = decodeBytes(buf);
  if (!result) return null;
  const crlf = (result.text.match(/\r\n/g) || []).length;
  const lf = (result.text.match(/\n/g) || []).length - crlf;
  const cr = (result.text.match(/\r(?!\n)/g) || []).length;
  let eol = '\n';
  if (crlf > lf && crlf >= cr) eol = '\r\n';
  else if (cr > lf) eol = '\r';
  return {
    encoding: result.encoding,
    eol,
    mixedEol: [crlf, lf, cr].filter(Boolean).length > 1,
    text: result.text.replace(/\r\n?/g, '\n'),
  };
}

function encode(text, { encoding = 'UTF-8', eol = '\n' } = {}) {
  const body = eol === '\n' ? text : text.replace(/\n/g, eol);
  switch (encoding) {
    case 'UTF-8 BOM':
      return { encoding, bytes: Buffer.concat([UTF8_BOM, Buffer.from(body, 'utf8')]) };
    case 'UTF-16 LE':
      return { encoding, bytes: Buffer.from('\ufeff' + body, 'utf16le') };
    case 'UTF-16 BE':
      return { encoding, bytes: Buffer.from('\ufeff' + body, 'utf16le').swap16() };
    case 'Latin-1':
      // Someone typed a character Latin-1 can't hold: upgrade instead of mangling it.
      if (/[^\u0000-\u00ff]/.test(body)) return { encoding: 'UTF-8', bytes: Buffer.from(body, 'utf8') };
      return { encoding, bytes: Buffer.from(body, 'latin1') };
    default:
      return { encoding: 'UTF-8', bytes: Buffer.from(body, 'utf8') };
  }
}

module.exports = { decode, encode };
