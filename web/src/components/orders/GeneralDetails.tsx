import { useId, useState } from 'react'
import { Search } from 'lucide-react'

import type { CatalogueOption, Customer } from '../../lib/types'
import OptionSelect from './OptionSelect'
import type { Form } from './orderForm'

/**
 * Section 1 of New Quotation: who it is for and what the job is.
 *
 * <p>The board's New Customer button stays hidden until the Customers screen
 * exists (BUILD_PLAN step 5).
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

  return (
    <section className="sec" aria-labelledby="nq-s1">
      <div className="sh"><h2 id="nq-s1">General Details</h2></div>

      <div className="fld">
        <label className="lab" htmlFor="nq-customer">Customer</label>
        <div className="cgrp">
          <Search size={16} strokeWidth={2} aria-hidden="true" />
          <input
            id="nq-customer"
            list={listId}
            placeholder="Search for a customer..."
            autoComplete="off"
            value={typed}
            disabled={locked}
            onChange={event => {
              const value = event.target.value
              setTyped(value)
              // Only a name from the list chooses a customer. Anything else
              // leaves the quotation with no customer chosen yet.
              const found = customers.find(
                customer => customer.name.toLowerCase() === value.trim().toLowerCase())
              change(f => ({ ...f, contactId: found?.id ?? null }))
            }}
          />
          <datalist id={listId}>
            {customers.map(customer => <option key={customer.id} value={customer.name} />)}
          </datalist>
        </div>
      </div>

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
            Material <small className="opt">(Optional)</small>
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
    </section>
  )
}
