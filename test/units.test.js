const test = require('node:test');
const assert = require('node:assert/strict');
const { decode, encode } = require('../src/main/codec.js');

const rules = import('../src/renderer/rules.js');

test('files round-trip byte for byte', () => {
  const samples = [
    Buffer.from('a\nb\n'),
    Buffer.from('a\r\nb\r\n'),
    Buffer.from('a\rb\r'),
    Buffer.from('🎅 é\n'),
    Buffer.from(''),
    Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('bom\r\n')]),
    Buffer.from('\ufeffwide é\r\n', 'utf16le'),
    Buffer.from('\ufeffwide é\r\n', 'utf16le').swap16(),
    Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x0a]), // "café" in Latin-1
  ];
  for (const bytes of samples) {
    const file = decode(bytes);
    assert.ok(!file.text.includes('\r'));
    assert.deepEqual(encode(file.text, file).bytes, bytes, file.encoding);
  }
});

test('binary files are refused, mixed endings are reported', () => {
  assert.equal(decode(Buffer.from([1, 0, 2, 3])), null);
  assert.equal(decode(Buffer.from('a\r\nb\nc\r\n')).mixedEol, true);
});

test('Latin-1 is upgraded rather than corrupted', () => {
  const out = encode('café 🎄', { encoding: 'Latin-1' });
  assert.equal(out.encoding, 'UTF-8');
  assert.equal(out.bytes.toString('utf8'), 'café 🎄');
});

test("Santa's list", async () => {
  const { review } = await rules;
  const ids = (text, lang) => review(text, lang).naughty.map((n) => n.id);
  assert.deepEqual(ids('var a = b == c;\n', 'JavaScript'), ['var', 'eqeq']);
  assert.deepEqual(ids('const a = b === c && d !== e && f >= g;\n', 'JavaScript'), []);
  assert.deepEqual(ids('DELETE FROM toys;\nDELETE FROM toys WHERE broken = 1;\n', 'SQL'), ['no-where']);
  assert.deepEqual(ids("UPDATE t SET a = 'x; where'; -- where\n", 'SQL'), ['no-where']);
  assert.deepEqual(ids('{"a": 1,}\n', 'JSON'), ['json']);
  assert.deepEqual(ids('<img src="a.png">\n', 'HTML'), ['img-alt']);
  assert.equal(review('const a = 1;\n', 'JavaScript').verdict.level, 'nice');
  assert.equal(review('', 'JSON').verdict, null);
  const json = '{\n  "a": oops\n}\n';
  assert.equal(json.slice(0, review(json, 'JSON').naughty[0].pos).split('\n').length, 2);
});

test('broken JSON is pinned to the right spot', async () => {
  const { jsonErrorPosition } = await rules;
  // The caret marks where the trouble starts.
  for (const marked of ['{"a": ^oops}', '{"a": 1,^}', '[1, 2^', '[1 ^2]', '{^a: 1}', '{"a" ^1}', '{} ^x', '[1,^]', '["ok", ^"bad\n"]', '[^01]', '[[1}'.replace('}', '^}')]) {
    const text = marked.replace('^', '');
    assert.throws(() => JSON.parse(text));
    assert.equal(jsonErrorPosition(text), marked.indexOf('^'), marked);
  }
});

test('countdown', async () => {
  const { countdownLabel } = await rules;
  assert.equal(countdownLabel(new Date(2026, 11, 24, 23, 59)), '1 sleep until Christmas');
  assert.equal(countdownLabel(new Date(2026, 11, 25, 8)), 'Merry Christmas!');
  assert.equal(countdownLabel(new Date(2026, 11, 26)), '364 sleeps until Christmas');
});
