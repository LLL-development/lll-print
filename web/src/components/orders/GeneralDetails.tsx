import { useId, useState } from 'react'
import { ChevronDown, Plus, Search } from 'lucide-react'

import { CustomerForm } from '../customers/CustomerForm'

import { formatPhone } from '../../lib/phone'
import type { CatalogueOption, Customer, HandoverPlan } from '../../lib/types'
import OptionSelect from './OptionSelect'
import { QUOTATION_HAND_OVER, customersMatching, needsDeliveryAddress } from './orderForm'
import type { Form } from './orderForm'

/**
 * Section 1 of New Quotation: who it is for and what the job is.
 *
 * <p>New Customer opens Add New Customer (canvas-F Contacts.html); the one
 * saved there is chosen for this quotation straight away.
 */
export default function GeneralDetails({
  form,
  customerName,
  customers,
  byKind,
  locked,
  change,
}: {
  form: Form
  /** The customer's name as the server last saved it. */
  customerName: string
  customers: Customer[]
  byKind: Record<string, CatalogueOption[]>
  locked: boolean
  change: (how: (form: Form) => Form) => void
}) {
  const listId = useId()
  const [typed, setTyped] = useState(customerName)
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)

  const found = customersMatching(customers, typed)
  const listOpen = open && !locked && typed.trim() !== '' && form.contactId === null

  function pick(customer: Customer) {
    setTyped(customer.name)
    setOpen(false)
    change(f => ({ ...f, contactId: customer.id }))
  }

  return (
    <section className="sec" aria-labelledby="nq-s1">
      <div className="sh"><h2 id="nq-s1">General Details</h2></div>

      <div className="fld">
        <label className="lab" htmlFor="nq-customer">Customer</label>
        <div className="cfind">
          <div className="cgrp">
            <Search size={16} strokeWidth={2} aria-hidden="true" />
            <input
              id="nq-customer"
              role="combobox"
              aria-expanded={listOpen}
              aria-controls={listId}
              aria-autocomplete="list"
              placeholder="Search for a customer..."
              autoComplete="off"
              value={typed}
              disabled={locked}
              onChange={event => {
                setTyped(event.target.value)
                setOpen(true)
                // Typing over a chosen customer un-chooses them, until one
                // is picked from the list again.
                change(f => (f.contactId === null ? f : { ...f, contactId: null }))
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setOpen(false)}
            />
          </div>
          {listOpen && (
            <ul className="clist" id={listId} role="listbox" aria-label="Customers found">
              {found.length === 0 && <li className="cnone">No customer found</li>}
              {found.map(customer => (
                <li key={customer.id} role="option" aria-selected={customer.id === form.contactId}>
                  <button
                    type="button"
                    // Picking on mouse down, before the box loses focus and
                    // closes the list.
                    onMouseDown={event => {
                      event.preventDefault()
                      pick(customer)
                    }}
                    onClick={() => pick(customer)}
                  >
                    <b>{customer.name}</b>
                    {customer.phone !== null && <span className="mono">{formatPhone(customer.phone)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!locked && (
            <button type="button" className="ncust" onClick={() => setAdding(true)}>
              <Plus size={15} strokeWidth={2.4} aria-hidden="true" />
              New Customer
            </button>
          )}
        </div>
      </div>
      {adding && <CustomerForm onClose={() => setAdding(false)} onSaved={pick} />}

      <div className="fld">
        <label className="lab" htmlFor="nq-job">Job Title / Description</label>
        <input
          id="nq-job"
          className="inp"
          placeholder="e.g. 50x Baju Sukan Tahunan"
          value={form.jobTitle}
          disabled={locked}
          onChange={event => change(f => ({ ...f, jobTitle: event.target.value }))}
        />
      </div>

      <div className="grid2">
        <div className="fld">
          <label className="lab" htmlFor="nq-service">Service Type</label>
          <OptionSelect
            id="nq-service"
            options={byKind.printing_method ?? []}
            chosen={form.printingOptionId}
            nothingChosen="Choose a service"
            disabled={locked}
            onChange={id => change(f => ({ ...f, printingOptionId: id }))}
          />
        </div>
        <div className="fld">
          <label className="lab start" htmlFor="nq-material">
            Material <small className="opt">(optional)</small>
          </label>
          <OptionSelect
            id="nq-material"
            options={byKind.material ?? []}
            chosen={form.materialOptionId}
            nothingChosen="Choose a material"
            disabled={locked}
            onChange={id => change(f => ({ ...f, materialOptionId: id }))}
          />
        </div>
      </div>

      {/* The delivery address belongs to the order: Delivery needs one before Send. The courier is chosen at Sent out. */}
      <div className="grid2">
        <div className="fld">
          <label className="lab" htmlFor="nq-handover">Hand over</label>
          <span className="sel">
            <select
              id="nq-handover"
              value={form.handOver}
              disabled={locked}
              onChange={event => change(f => ({ ...f, handOver: event.target.value as HandoverPlan }))}
            >
              {QUOTATION_HAND_OVER.map(plan => <option key={plan.value} value={plan.value}>{plan.label}</option>)}
            </select>
            <ChevronDown size={14} strokeWidth={2.2} aria-hidden="true" />
          </span>
        </div>
      </div>
      {needsDeliveryAddress(form.handOver) && (
        <div className="fld">
          <label className="lab" htmlFor="nq-address">Delivery address</label>
          <textarea
            id="nq-address"
            className="inp"
            rows={2}
            placeholder="e.g. 12 Jalan Mawar, 43000 Kajang, Selangor"
            value={form.deliveryAddress}
            disabled={locked}
            onChange={event => change(f => ({ ...f, deliveryAddress: event.target.value }))}
          />
        </div>
      )}
    </section>
  )
}
