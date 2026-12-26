import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerNumero, fmt } from '../src/lib/numeros.js';

test('lê número com vírgula decimal ou ponto de milhar', () => {
  assert.equal(lerNumero('72,5'), 72.5);
  assert.equal(lerNumero('72.5'), 72.5);
  assert.equal(lerNumero('1.900'), 1900);
  assert.equal(lerNumero(' 80 '), 80);
});

test('texto vazio ou inválido vira null', () => {
  assert.equal(lerNumero(''), null);
  assert.equal(lerNumero('abc'), null);
  assert.equal(lerNumero(null), null);
});

test('formata no padrão brasileiro', () => {
  assert.equal(fmt(1240), '1.240');
  assert.equal(fmt(1.5, 1), '1,5');
  assert.equal(fmt(2, 2), '2');
});

test('variação de peso com sinal, e nada quando arredonda para zero', async () => {
  const { fmtVariacao } = await import('../src/lib/numeros.js');
  assert.equal(fmtVariacao(89.2 - 90), '−0,8 kg');
  assert.equal(fmtVariacao(1.26), '+1,3 kg');
  assert.equal(fmtVariacao(0.04), null);
  assert.equal(fmtVariacao(-0.04), null);
});
