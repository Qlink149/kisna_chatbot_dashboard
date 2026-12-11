import { useState } from 'react'
import { toast } from 'sonner'
import { changePassword } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { MIN_PASSWORD_LENGTH, passwordProblem } from '@/lib/passwordRules'

const EMPTY = { current: '', next: '', confirm: '' }

export function ChangePasswordSheet({ open, onOpenChange }) {
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  function close(nextOpen) {
    if (!nextOpen) { setForm(EMPTY); setError(null) }
    onOpenChange(nextOpen)
  }

  const set = key => e => { setForm(f => ({ ...f, [key]: e.target.value })); setError(null) }

  async function submit(e) {
    e.preventDefault()
    const problem = passwordProblem(form)
    if (problem) { setError(problem); return }
    setSaving(true)
    try {
      await changePassword({ current_password: form.current, new_password: form.next })
      toast.success('Password changed. Use the new password next time you log in.')
      close(false)
    } catch (err) {
      setError(err.message || 'Couldn’t change the password.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={close}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Change password</SheetTitle>
          <SheetDescription>
            At least {MIN_PASSWORD_LENGTH} characters. You stay logged in here; anyone else using this login is signed out.
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field id="cp-current" label="Current password" value={form.current} onChange={set('current')} autoComplete="current-password" />
          <Field id="cp-new" label="New password" value={form.next} onChange={set('next')} autoComplete="new-password" />
          <Field id="cp-confirm" label="New password again" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Change password'}</Button>
            <Button type="button" variant="outline" onClick={() => close(false)} disabled={saving}>Cancel</Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}

function Field({ id, label, ...props }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <Input id={id} type="password" className="bg-white" {...props} />
    </div>
  )
}
