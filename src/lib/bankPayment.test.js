import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bankPaymentProblem, normalizeReference, shortfall, todayIST } from './bankPayment.js'

const TODAY = '2026-12-14'
const ok = { reference: 'SBIN526123456789', receivedOn: '2026-12-14', amount: '23600' }

test('a normal payment passes', () => {
  assert.equal(bankPaymentProblem(ok, TODAY), '')
  assert.equal(bankPaymentProblem({ ...ok, amount: '23,200.50' }, TODAY), '')
  assert.equal(bankPaymentProblem({ ...ok, receivedOn: '2026-09-15' }, TODAY), '') // 90 days ago
})

test('bad references are refused', () => {
  for (const reference of ['', '12345', 'UTR 123456', '../x/y/z', 'A'.repeat(41), null]) {
    assert.match(bankPaymentProblem({ ...ok, reference }, TODAY), /reference/)
  }
})

test('dates in the future or too old are refused', () => {
  for (const receivedOn of ['', '14/12/2026', '2026-12-15', '2026-09-14', '2026-13-01']) {
    assert.notEqual(bankPaymentProblem({ ...ok, receivedOn }, TODAY), '', receivedOn)
  }
})

test('bad amounts are refused', () => {
  for (const amount of ['', '0', '-5', 'abc', '100.005', '9999999', null]) {
    assert.match(bankPaymentProblem({ ...ok, amount }, TODAY), /amount/, String(amount))
  }
})

test('references are compared in capitals', () => {
  assert.equal(normalizeReference('  sbin5261 '), 'SBIN5261')
})

test('the shortfall is what TDS took', () => {
  assert.equal(shortfall('23600.000000', '23200'), 400)
  assert.equal(shortfall('23600', '23,600'), 0)
  assert.equal(shortfall('x', '1'), 0)
})

test('todayIST rolls over at midnight in India', () => {
  assert.equal(todayIST(new Date('2026-12-14T18:29:00Z')), '2026-12-14')
  assert.equal(todayIST(new Date('2026-12-14T18:31:00Z')), '2026-12-15')
})
