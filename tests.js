// Verifica as regras de palavras e a leitura dos protocolos sem depender de um broker ativo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detect, keywords } from './config.js';
import { Decoder, frame } from './socket.js';
import { Parser, encode } from './stomp.js';
// Monta um frame com máscara para simular uma mensagem enviada pelo navegador nos testes.
function masked(text, op = 1, fin = true) {
  const b = Buffer.from(text);
  const mask = Buffer.from([1, 2, 3, 4]);
  const h = Buffer.from([(fin ? 128 : 0) | op, 128 | b.length]);
  return Buffer.concat([h, mask, Buffer.from(b.map((v, i) => v ^ mask[i % 4]))]);
}
test('palavras inteiras, caixa e acentos', () => {
  assert.deepEqual(detect('BOMBA bombardeio AÇÃO acao', keywords('bomba,ação,bomba')), [
    'bomba',
    'ação',
  ]);
});
test('configuração inválida é rejeitada', () => {
  for (const x of ['', 'duas palavras', 'a.b', null]) {
    assert.throws(() => keywords(x));
  }
});
test('WebSocket recompõe pacotes fragmentados em bytes', () => {
  const d = new Decoder();
  const out = [];
  for (const b of masked('ação')) {
    out.push(...d.push(Buffer.from([b])));
  }
  assert.equal(out[0].data, 'ação');
});
test('fragmentação WebSocket e ping intercalado', () => {
  const d = new Decoder();
  assert.deepEqual(d.push(masked('oi', 1, false)), []);
  assert.equal(d.push(masked('x', 9))[0].op, 9);
  assert.equal(d.push(masked(' mundo', 0, true))[0].data, 'oi mundo');
});
test('frames sem máscara são recusados', () => {
  assert.throws(() => new Decoder().push(frame('oi')));
});
test('frame de saída representa texto UTF-8', () => {
  const b = frame('ação');
  assert.equal(b[0], 129);
  assert.equal(b[1], Buffer.byteLength('ação'));
});
test('STOMP trata Unicode e múltiplos frames', () => {
  const p = new Parser();
  const out = [];
  const b = Buffer.concat([
    encode('MESSAGE', { subscription: 'a' }, 'ação'),
    encode('RECEIPT', { 'receipt-id': '1' }),
  ]);
  for (const byte of b) {
    out.push(...p.push(Buffer.from([byte])));
  }
  assert.equal(out.length, 2);
  assert.equal(out[0].body, 'ação');
});
