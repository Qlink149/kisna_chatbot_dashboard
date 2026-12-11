import { test } from 'node:test'
import assert from 'node:assert/strict'

import { passwordProblem, MIN_PASSWORD_LENGTH } from './passwordRules.js'

const ok = { current: 'old-password', next: 'brand-new-pass', confirm: 'brand-new-pass' }

test('a good form has no problem', () => {
  assert.equal(passwordProblem(ok), null)
})

test('each rule', () => {
  assert.match(passwordProblem({ ...ok, current: '' }), /current password/)
  assert.match(passwordProblem({ ...ok, next: 'short', confirm: 'short' }), new RegExp(`at least ${MIN_PASSWORD_LENGTH}`))
  assert.match(passwordProblem({ ...ok, next: ' '.repeat(12), confirm: ' '.repeat(12) }), /at least/)
  assert.match(passwordProblem({ ...ok, next: 'old-password', confirm: 'old-password' }), /different/)
  assert.match(passwordProblem({ ...ok, confirm: 'something-else' }), /match/)
})
