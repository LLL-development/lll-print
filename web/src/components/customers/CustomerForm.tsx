import { useEffect, useId, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSubmit } from '../../lib/useSubmit'
import { Check, X } from 'lucide-react'

import { data } from '../../lib/api/source'
import { RefusedByTheServer } from '../../lib/api/server'
import { customerProblems, type CustomerProblems } from '../../lib/customerCheck'
import type { Customer, CustomerDetails } from '../../lib/types'
import '../../styles/customers.css'

/**
 * Add New Customer, laid out like the popup on canvas-F Contacts.html. With a
 * customer given it is Edit customer, the same form filled in.
 *
 * <p>The board shows "+60" beside the phone; it is only a label, and the
 * number is kept as it is typed, like the numbers already saved. The server
 * asks for a phone or an email.
 */
export function CustomerForm({
  editing,
  onClose,
  onSaved,
}: {
  editing?: Customer
  onClose: () => void
  onSaved?: (saved: Customer) => void
}) {
  const id = useId()
  const first = useRef<HTMLInputElement>(null)
  const held = useQueryClient()
  const [name, setName] = useState(editing?.name ?? '')
  const [phone, setPhone] = useState(editing?.phone ?? '')
  const [email, setEmail] = useState(editing?.email ?? '')
  const [notes, setNotes] = useState(editing?.internalNote ?? '')
  const [refused, setRefused] = useState<string | null>(null)
  const [problems, setProblems] = useState<CustomerProblems>({})

  useEffect(() => {
    first.current?.focus()
  }, [])

  const blankIsNull = (value: string) => (value.trim() === '' ? null : value.trim())

  const details = (): CustomerDetails => ({
    name: name.trim(),
    phone: blankIsNull(phone),
    email: blankIsNull(email),
    // The delivery address belongs to the order now; an address already saved is kept as it is.
    address: editing?.address ?? null,
    internalNote: blankIsNull(notes),
  })

  const save = useSubmit({
    mutationFn: (details: CustomerDetails) => {
      return editing === undefined
        ? data.addCustomer(details)
        : data.changeCustomer(editing.id, details, editing.version ?? 0)
    },
    onSuccess: async (saved: Customer) => {
      await held.invalidateQueries({ queryKey: ['customers'] })
      await held.invalidateQueries({ queryKey: ['customer-history'] })
      onSaved?.(saved)
      onClose()
    },
    onError: (notSaved: Error) => {
      // A refusal naming fields is shown beside them, not as one line.
      const fields = notSaved instanceof RefusedByTheServer ? notSaved.fields : {}
      const named: CustomerProblems = {}
      for (const field of ['name', 'phone', 'email'] as const) {
        if (fields[field] !== undefined) {
          named[field] = fields[field]
        }
      }
      setProblems(named)
      setRefused(Object.keys(named).length > 0 ? null : notSaved.message)
    },
  })

  const problemOf = (field: keyof CustomerProblems) => problems[field] === undefined
    ? undefined
    : <p id={`${id}-${field}-problem`} className="ferr" role="alert">{problems[field]}</p>

  // A field's error goes as soon as what is typed is fine. Phone and email are
  // checked together, since one of the two is enough.
  const recheck = (typed: Partial<CustomerDetails>) => setProblems(now => {
    if (Object.keys(now).length === 0) {
      return now
    }
    const still = customerProblems({ ...details(), ...typed })
    const kept: CustomerProblems = {}
    for (const field of Object.keys(now) as (keyof CustomerProblems)[]) {
      if (still[field] !== undefined) {
        kept[field] = still[field]
      }
    }
    return kept
  })
  const describedBy = (field: keyof CustomerProblems) => problems[field] === undefined
    ? undefined
    : `${id}-${field}-problem`

  const title = editing === undefined ? 'Add New Customer' : 'Edit customer'

  return (
    <div className="cus">
      <div className="ov">
        <div
          className="mdl"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${id}-title`}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              onClose()
            }
          }}
        >
          <div className="mh">
            <h2 id={`${id}-title`}>{title}</h2>
            <button type="button" className="x" title="Close" aria-label="Close" onClick={onClose}>
              <X size={20} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <form
            className="mf"
            noValidate
            onSubmit={event => {
              event.preventDefault()
              setRefused(null)
              const typed = details()
              const found = customerProblems(typed)
              setProblems(found)
              if (Object.keys(found).length === 0) {
                save.mutate(typed)
              }
            }}
          >
            <div className="fld">
              <label className="lab" htmlFor={`${id}-name`}>Customer Name</label>
              <input
                ref={first}
                id={`${id}-name`}
                className="inp"
                placeholder="e.g. Cikgu Aminah / Kelab Bola SK Losong"
                value={name}
                aria-invalid={problems.name !== undefined}
                aria-describedby={describedBy('name')}
                onChange={event => {
                  setName(event.target.value)
                  recheck({ name: event.target.value })
                }}
              />
              {problemOf('name')}
            </div>
            <div className="fld">
              <label className="lab" htmlFor={`${id}-phone`}>Phone Number</label>
              <div className="tel">
                <span>+60</span>
                <input
                  id={`${id}-phone`}
                  className="inp"
                  inputMode="tel"
                  placeholder="e.g. 012 345 6789"
                  value={phone}
                  aria-invalid={problems.phone !== undefined}
                  aria-describedby={describedBy('phone')}
                  onChange={event => {
                    setPhone(event.target.value)
                    recheck({ phone: blankIsNull(event.target.value) })
                  }}
                />
              </div>
              {problemOf('phone')}
            </div>
            <div className="fld">
              <label className="lab" htmlFor={`${id}-email`}>Email Address <small>(optional)</small></label>
              <input
                id={`${id}-email`}
                className="inp"
                type="email"
                placeholder="e.g. contact@example.com"
                value={email}
                aria-invalid={problems.email !== undefined}
                aria-describedby={describedBy('email')}
                onChange={event => {
                  setEmail(event.target.value)
                  recheck({ email: blankIsNull(event.target.value) })
                }}
              />
              {problemOf('email')}
            </div>
            <div className="fld">
              <label className="lab" htmlFor={`${id}-notes`}>Internal Notes <small>(optional)</small></label>
              <textarea
                id={`${id}-notes`}
                className="inp"
                rows={3}
                placeholder="e.g. Prefers EYELAT, orders every school sports day"
                value={notes}
                onChange={event => setNotes(event.target.value)}
              />
            </div>
            {refused !== null && <p className="refused" role="alert">{refused}</p>}
            <div className="mbtns">
              <button type="button" className="obtn" onClick={onClose}>Cancel</button>
              <button type="submit" className="primary" disabled={save.isPending}>
                <Check size={16} strokeWidth={2.6} aria-hidden="true" />
                Save Customer
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
