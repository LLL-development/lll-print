import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSubmit } from '../../lib/useSubmit'

import { PAGE_NAMES, type Action, type Page } from '../../lib/access'
import { data } from '../../lib/api/source'
import type { Person, TypedPerson } from '../../lib/types'

/**
 * Settings, Staff tab, laid out like canvas-F Settings.html. Only the owner
 * adds staff. Picking Admin or Staff ticks the boxes; changing any box makes
 * it Custom. A blank password on Edit keeps the old one.
 */

const PAGES: Page[] = ['reminders', 'print_jobs', 'documents', 'customers']
const ACTIONS: Action[] = ['view', 'add', 'edit', 'delete']

type Preset = TypedPerson['preset']

/** The board's presets. */
const PRESETS: Record<'admin' | 'staff', { boxes: Record<Page, number[]>; prices: boolean }> = {
  admin: { prices: true, boxes: { reminders: [1, 1, 1, 1], print_jobs: [1, 1, 1, 1], documents: [1, 1, 1, 0], customers: [1, 1, 1, 0] } },
  staff: { prices: false, boxes: { reminders: [1, 0, 0, 0], print_jobs: [1, 0, 1, 0], documents: [0, 0, 0, 0], customers: [0, 0, 0, 0] } },
}

function boxesOf(preset: 'admin' | 'staff'): string[] {
  return PAGES.flatMap(page => ACTIONS.filter((_, at) => PRESETS[preset].boxes[page][at] === 1).map(action => `${page}:${action}`))
}

const ROLE_WORDS: Record<string, string> = { admin: 'Admin', staff: 'Staff', custom: 'Custom' }

/** "Reminders (view), Print Jobs (view, edit), no prices", as the board's Can open column. */
function canOpen(person: Person): string {
  if (person.role === 'owner') {
    return 'Everything, staff and shop settings'
  }
  const pages = PAGES.flatMap(page => {
    const ticked = ACTIONS.filter(action => person.permissions.includes(`${page}:${action}`))
    if (ticked.length === 0) {
      return []
    }
    return [ticked.length === ACTIONS.length ? PAGE_NAMES[page] : `${PAGE_NAMES[page]} (${ticked.join(', ')})`]
  })
  const said = pages.length === 0 ? 'Dashboard only' : pages.join(', ')
  return person.canSeePrices ? said : `${said}, no prices`
}

const EMPTY: TypedPerson = { name: '', username: '', phone: null, password: '', preset: 'staff', canSeePrices: false, permissions: boxesOf('staff') }

export function StaffTab() {
  const held = useQueryClient()
  const people = useQuery({ queryKey: ['staff'], queryFn: () => data.staff() })
  const [editing, setEditing] = useState<Person | 'new' | null>(null)
  const [form, setForm] = useState<TypedPerson>(EMPTY)
  const [refused, setRefused] = useState<string | null>(null)

  function open(person: Person | 'new') {
    setRefused(null)
    setEditing(person)
    setForm(person === 'new' ? EMPTY : {
      name: person.name, username: person.username, phone: person.phone, password: '',
      preset: person.preset ?? 'custom', canSeePrices: person.canSeePrices, permissions: person.permissions,
      version: person.version,
    })
  }

  const save = useSubmit({
    mutationFn: () => (editing === 'new' || editing === null ? data.addStaff(form) : data.changeStaff(editing.id, form)),
    onSuccess: async () => {
      await held.invalidateQueries({ queryKey: ['staff'] })
      await held.invalidateQueries({ queryKey: ['staff-choices'] })
      setEditing(null)
    },
    onError: (notSaved: Error) => setRefused(notSaved.message),
  })

  function pickRole(preset: Preset) {
    setForm(now => (preset === 'custom'
      ? { ...now, preset }
      : { ...now, preset, permissions: boxesOf(preset), canSeePrices: PRESETS[preset].prices }))
  }

  function flip(box: string) {
    setForm(now => ({
      ...now,
      preset: 'custom',
      permissions: now.permissions.includes(box) ? now.permissions.filter(one => one !== box) : [...now.permissions, box],
    }))
  }

  return (
    <div className="pane">
      <div className="sthead">
        <p className="note">Only the owner can add staff. Each person signs in with their own username and only sees what you tick.</p>
        <button type="button" className="primary" onClick={() => open('new')}>Add staff</button>
      </div>
      <div className="stt">
        <div className="sth"><span>Name</span><span>Username</span><span>Role</span><span>Can open</span><span /></div>
        {(people.data ?? []).map(person => (
          <div key={person.id} className="str">
            <b>{person.name}</b>
            <span className="mono">{person.username}</span>
            <span>{person.role === 'owner' ? 'Owner' : ROLE_WORDS[person.preset ?? 'custom']}</span>
            <span className="acc">{canOpen(person)}</span>
            {person.role === 'owner'
              ? <span className="hint2">You</span>
              : <button type="button" className="sbtn" onClick={() => open(person)}>Edit</button>}
          </div>
        ))}
      </div>

      {editing !== null && (
        <div className="stform">
          <h2 className="h3">{editing === 'new' ? 'Add staff' : `Edit ${editing.name}`}</h2>
          <div className="grid2s">
            <div className="fld"><label className="lab" htmlFor="sf-n">Full name</label><input id="sf-n" className="inp" name="staff-full-name" autoComplete="off" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></div>
            <div className="fld"><label className="lab" htmlFor="sf-u">Username</label><input id="sf-u" className="inp" name="staff-login" autoComplete="off" value={form.username} onChange={event => setForm({ ...form, username: event.target.value })} /></div>
            <div className="fld"><label className="lab" htmlFor="sf-p">Phone <small>(optional)</small></label><div className="tel"><span>+60</span><input id="sf-p" className="inp" name="staff-contact-number" type="tel" autoComplete="off" value={form.phone ?? ''} onChange={event => setForm({ ...form, phone: event.target.value })} /></div></div>
            <div className="fld"><label className="lab" htmlFor="sf-pw">Password</label><input id="sf-pw" className="inp" type="password" name="staff-new-password" autoComplete="new-password" placeholder={editing === 'new' ? 'Set a password' : 'Leave blank to keep it'} value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} /></div>
            <div className="fld full">
              <label className="lab" htmlFor="sf-r">Role</label>
              <span className="rsel">
                <select id="sf-r" className="inp" value={form.preset} onChange={event => pickRole(event.target.value as Preset)}>
                  <option value="admin">Admin (most pages)</option>
                  <option value="staff">Staff (production only)</option>
                  <option value="custom">Custom</option>
                </select>
              </span>
              <span className="hint2">Picking a role ticks the boxes below. You can still change any box.</span>
            </div>
          </div>
          <div className="perm">
            <div className="ph2"><span>Page</span><span>View</span><span>Add</span><span>Edit</span><span>Delete</span></div>
            {PAGES.map(page => (
              <div key={page} className="pr">
                <b>{PAGE_NAMES[page]}</b>
                {ACTIONS.map(action => (
                  <label key={action} className="ck">
                    <input
                      type="checkbox"
                      checked={form.permissions.includes(`${page}:${action}`)}
                      onChange={() => flip(`${page}:${action}`)}
                      aria-label={`${PAGE_NAMES[page]} ${action}`}
                    />
                  </label>
                ))}
              </div>
            ))}
          </div>
          <label className="price">
            <input type="checkbox" checked={form.canSeePrices} onChange={() => setForm({ ...form, preset: 'custom', canSeePrices: !form.canSeePrices })} />
            <span><b>Can see prices</b> Off hides prices on quotations, invoices and jobs for this person.</span>
          </label>
          {refused !== null && <p className="refused" role="alert">{refused}</p>}
          <div className="save">
            <button type="button" className="obtn" onClick={() => setEditing(null)}>Cancel</button>
            <button type="button" className="primary" disabled={save.isPending} onClick={() => save.mutate()}>Save staff</button>
          </div>
        </div>
      )}
    </div>
  )
}
