// node --test src/lib/wallet.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  bundlesLeftText,
  isoToEpoch,
  dailyBars,
  debounce,
  durationText,
  formatDay,
  formatIST,
  formatRupees,
  modeLabel,
  relativeTime,
  runwayText,
  statusTotal,
  formatDate,
  formatDateIST,
  formatMonth,
  formatRupeesShort,
  topupMin,
  topupProblem,
  unconfirmedCount,
  walletStatusLabel,
} from './wallet.js'

test('formatRupees uses Indian grouping and two decimals', () => {
  assert.equal(formatRupees('3.5'), '₹3.50')
  assert.equal(formatRupees('100000'), '₹1,00,000.00')
  assert.equal(formatRupees('9488.50'), '₹9,488.50')
  assert.equal(formatRupees(null), '—')
  assert.equal(formatRupees('abc'), '—')
})

test('formatIST shows the time in India, whatever the machine timezone', () => {
  // 2026-11-11 09:30 UTC = 3:00 pm IST
  const t = Date.UTC(2026, 10, 11, 9, 30) / 1000
  assert.match(formatIST(t), /11 Nov/)
  assert.match(formatIST(t), /3:00\s?pm/i)
  assert.equal(formatIST(null), '—')
})

test('formatDay reads the date as a calendar day', () => {
  assert.equal(formatDay('2026-11-01'), '1 Nov')
})

test('durationText and relativeTime', () => {
  assert.equal(durationText(30), '30s')
  assert.equal(durationText(600), '10m')
  assert.equal(durationText(3 * 3600 + 5 * 60), '3h 5m')
  assert.equal(durationText(2 * 86400 + 4 * 3600), '2d 4h')
  const now = 1_800_000_000_000
  assert.equal(relativeTime(now / 1000 - 10, now), 'just now')
  assert.equal(relativeTime(now / 1000 - 300, now), '5m ago')
  assert.equal(relativeTime(null, now), '')
})

test('runwayText', () => {
  assert.equal(runwayText(null), 'Not enough data yet')
  assert.equal(runwayText(0.4), 'Under a day left')
  assert.equal(runwayText(7.74), 'About 7.7 days left')
  assert.equal(runwayText(1), 'About 1 day left')
  assert.equal(runwayText(42.6), 'About 43 days left')
})

test('labels for mode and wallet status', () => {
  assert.equal(modeLabel('shadow'), 'Shadow — counting only, never charged')
  assert.equal(modeLabel('live'), 'Live')
  assert.equal(modeLabel(undefined), 'Unknown')
  assert.equal(walletStatusLabel('PAUSED'), 'Paused')
  assert.equal(walletStatusLabel(null), 'Unknown')
})

test('status counts', () => {
  const by = { SHADOW: 5, PENDING: 2, CHARGED: 10, REJECTED: 1, STUCK: 3 }
  assert.equal(unconfirmedCount(by), 5)
  assert.equal(statusTotal(by), 21)
  assert.equal(unconfirmedCount(undefined), 0)
})

test('formatRupees puts the minus before the rupee sign', () => {
  assert.equal(formatRupees('-13114.5'), '-₹13,114.50')
  assert.equal(formatRupees('1210.72'), '₹1,210.72')
  assert.equal(formatRupees(0), '₹0.00')
})

test('formatRupeesShort and formatDateIST', () => {
  assert.equal(formatRupeesShort(100), '₹100')
  assert.equal(formatRupeesShort('100000'), '₹1,00,000')
  assert.equal(formatRupeesShort('3.5'), '₹3.50')
  assert.match(topupProblem('99'), /₹100$/)
  assert.match(formatDateIST('2026-12-07T06:50:14.926000'), /^7 Dec 2026$/)
  assert.match(formatDateIST(1796627226), /^7 Dec 2026$/)
  assert.equal(formatDateIST(null), '—')
})

test('formatMonth and formatDate', () => {
  assert.equal(formatMonth('2026-10'), 'October 2026')
  assert.equal(formatMonth('bad'), 'bad')
  assert.match(formatDate('2026-09-05'), /^5 Sept? 2026$/)
  assert.equal(formatDate(''), '')
})

test('topupProblem follows the server minimum when it is lowered for a test', () => {
  assert.equal(topupProblem('1', 1), '')
  assert.match(topupProblem('0', 1), /smallest/)
  assert.equal(topupMin({ topup_min_rupees: 1 }), 1)
  assert.equal(topupMin({}), 100)
  assert.equal(topupMin({ topup_min_rupees: 'x' }), 100)
  assert.equal(topupMin({ topup_min_rupees: 0 }), 100)
})

test('topupProblem enforces ₹100 to ₹1,00,000', () => {
  assert.equal(topupProblem('100'), '')
  assert.equal(topupProblem('100000'), '')
  assert.equal(topupProblem('250.50'), '')
  assert.match(topupProblem('99'), /smallest/)
  assert.match(topupProblem('100001'), /largest/)
  assert.match(topupProblem(''), /Enter/)
  assert.match(topupProblem('1e3'), /rupees/)
  assert.match(topupProblem('10.123'), /rupees/)
})

test('dailyBars scales to the busiest day and splits charged / shadow', () => {
  const bars = dailyBars([
    { date: '2026-11-10', bundles: 4, amount_rupees: '14.00', charged: 3, shadow: 1 },
    { date: '2026-11-11', bundles: 2, amount_rupees: '7.00', charged: 0, shadow: 0 },
    { date: '2026-11-12', bundles: 0, amount_rupees: '0.00', charged: 0, shadow: 0 },
  ])
  assert.equal(bars[0].chargedPct, 75)
  assert.equal(bars[0].shadowPct, 25)
  assert.equal(bars[0].otherPct, 0)
  assert.equal(bars[1].otherPct, 50)
  assert.equal(bars[2].chargedPct + bars[2].shadowPct + bars[2].otherPct, 0)
  assert.deepEqual(dailyBars(null), [])
})

test('debounce only fires the last call', async () => {
  const calls = []
  const fn = debounce(v => calls.push(v), 20)
  fn(1); fn(2); fn(3)
  await new Promise(r => setTimeout(r, 50))
  assert.deepEqual(calls, [3])
  fn(4); fn.cancel()
  await new Promise(r => setTimeout(r, 50))
  assert.deepEqual(calls, [3])
})

test('bundlesLeftText turns the balance into bundles and messages', () => {
  assert.equal(bundlesLeftText('46.50', '3.50', 20), '≈ 13 bundles left (up to 260 messages)')
  assert.equal(bundlesLeftText('3.50', '3.50', 20), '≈ 1 bundle left (up to 20 messages)')
  assert.equal(bundlesLeftText('2.00', '3.50', 20), 'less than 1 bundle left')
  assert.equal(bundlesLeftText('-3.50', '3.50', 20), 'no bundles left')
  assert.equal(bundlesLeftText('0', '3.50', 20), 'no bundles left')
  assert.equal(bundlesLeftText(null, '3.50', 20), null)
  assert.equal(bundlesLeftText('100', '0', 20), null)
  assert.equal(bundlesLeftText('100000', '3.50', 20), '≈ 28,571 bundles left (up to 5,71,420 messages)')
})

test('isoToEpoch reads the wallet service timestamps as UTC', () => {
  assert.equal(isoToEpoch('2026-11-18T07:25:33.851000'), 1794986733)
  assert.equal(isoToEpoch('2026-11-18T07:25:33Z'), 1794986733)
  assert.equal(isoToEpoch(null), null)
  assert.equal(isoToEpoch('not a date'), null)
})
