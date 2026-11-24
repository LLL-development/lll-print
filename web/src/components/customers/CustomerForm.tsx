import { useEffect, useId, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, X } from 'lucide-react'

import { data } from '../../lib/api/source'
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

  useEffect(() => {
    first.current?.focus()
  }, [])

  const blankIsNull = (value: string) => (value.trim() === '' ? null : value.trim())

  const save = useMutation({
    mutationFn: () => {
      const details: CustomerDetails = {
        name: name.trim(),
        phone: blankIsNull(phone),
        email: blankIsNull(email),
        internalNote: blankIsNull(notes),
      }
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
    onError: (notSaved: Error) => setRefused(notSaved.message),
  })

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
            <button type="button" className="x" aria-label="Close" onClick={onClose}>
              <X size={20} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <form
            className="mf"
            onSubmit={event => {
              event.preventDefault()
              save.mutate()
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
                onChange={event => setName(event.target.value)}
              />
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
                  onChange={event => setPhone(event.target.value)}
                />
              </div>
            </div>
            <div className="fld">
              <label className="lab" htmlFor={`${id}-email`}>Email Address <small>(Optional)</small></label>
              <input
                id={`${id}-email`}
                className="inp"
                type="email"
                placeholder="e.g. contact@example.com"
                value={email}
                onChange={event => setEmail(event.target.value)}
              />
            </div>
            <div className="fld">
              <label className="lab" htmlFor={`${id}-notes`}>Internal Notes</label>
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
