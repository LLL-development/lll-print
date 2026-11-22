import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import Workings from '../components/orders/Workings'
import { ringgit, senFromTyped, typedFromSen } from '../lib/money'
import { data } from '../lib/api/source'
import type { CatalogueOption, Customer, Order, TypedOrder } from '../lib/types'
import { ClipboardList, Lock, TriangleAlert, X } from 'lucide-react'

import { State } from './OrdersScreen'

/**
 * The order desk: typing one order, and watching the server price it.
 *
 * <p>**Nothing here works a price or a total out.** The form says which cloth,
 * which neck, which sleeve, which sizes and how many, and the server resolves
 * every price and adds everything up. That is why a tampered request cannot
 * change what a customer is charged.
 *
 * <p>Once an order is sent it cannot be changed at all, so the form becomes a
 * read-only copy of what the customer was shown.
 */

interface TypedSize {
  catalogueOptionId: number | null
  quantity: number
  note: string
}

interface TypedGroup {
  neckOptionId: number | null
  sleeveOptionId: number | null
  note: string
  sizes: TypedSize[]
}

interface Form {
  jobTitle: string
  contactId: number | null
  dateWanted: string
  sourceNote: string
  shippingChargeTyped: string
  materialOptionId: number | null
  printingOptionId: number | null
  groups: TypedGroup[]
  charges: { name: string; amountTyped: string }[]
}

function formFrom(order: Order): Form {
  const specification = (kind: string) =>
    order.specifications.find(one => one.kind === kind)?.catalogueOptionId ?? null

  return {
    jobTitle: order.jobTitle,
    contactId: order.contactId,
    dateWanted: order.dateWanted ?? '',
    sourceNote: order.sourceNote ?? '',
    shippingChargeTyped: typedFromSen(order.shippingChargeSen),
    materialOptionId: specification('material'),
    printingOptionId: specification('printing_method'),
    groups: order.garmentGroups.map(group => ({
      neckOptionId: group.neck?.catalogueOptionId ?? null,
      sleeveOptionId: group.sleeve?.catalogueOptionId ?? null,
      note: group.note ?? '',
      sizes: group.sizes.map(size => ({
        catalogueOptionId: size.catalogueOptionId,
        quantity: size.quantity,
        note: size.note ?? '',
      })),
    })),
    charges: order.charges.map(charge => ({
      name: charge.name,
      amountTyped: typedFromSen(charge.amountSen),
    })),
  }
}

function whatToSave(form: Form, version: number): TypedOrder {
  const specifications: TypedOrder['specifications'] = []
  if (form.materialOptionId !== null) {
    specifications.push({ kind: 'material', catalogueOptionId: form.materialOptionId })
  }
  if (form.printingOptionId !== null) {
    specifications.push({ kind: 'printing_method', catalogueOptionId: form.printingOptionId })
  }

  return {
    jobTitle: form.jobTitle.trim(),
    contactId: form.contactId,
    dateWanted: form.dateWanted === '' ? null : form.dateWanted,
    sourceNote: form.sourceNote.trim() === '' ? null : form.sourceNote.trim(),
    shippingChargeSen: senFromTyped(form.shippingChargeTyped),
    onePriceOverrideSen: null,
    specifications,
    garmentGroups: form.groups.map(group => ({
      neckOptionId: group.neckOptionId,
      sleeveOptionId: group.sleeveOptionId,
      note: group.note.trim() === '' ? null : group.note.trim(),
      sizes: group.sizes
        .filter(size => size.catalogueOptionId !== null && size.quantity > 0)
        .map(size => ({
          catalogueOptionId: size.catalogueOptionId,
          quantity: size.quantity,
          note: size.note.trim() === '' ? null : size.note.trim(),
        })),
    })),
    charges: form.charges
      .filter(charge => charge.name.trim() !== '')
      .map(charge => ({
        name: charge.name.trim(),
        amountSen: senFromTyped(charge.amountTyped),
        chargedPer: 'order' as const,
      })),
    version,
  }
}

const NO_OPTIONS: CatalogueOption[] = []

const NO_CUSTOMERS: Customer[] = []

export default function OrderDeskScreen({ orderId }: { orderId: number }) {
  const order = useQuery({ queryKey: ['order', orderId], queryFn: () => data.order(orderId) })
  const catalogue = useQuery({ queryKey: ['catalogue'], queryFn: () => data.catalogue() })
  const customers = useQuery({ queryKey: ['customers'], queryFn: () => data.customers() })

  if (order.isPending) {
    return <p className="quiet">Reading the order…</p>
  }
  if (order.isError) {
    return <p className="notice notice-refused">{(order.error as Error).message}</p>
  }

  const saved = order.data

  // The order the server holds is the truth, and the form below is a copy of it
  // being edited. Keying on the version means that the moment the server
  // answers with a newer one, the form is taken again from that answer rather
  // than from anything this browser still believes.
  return (
    <OrderForm
      key={`${saved.id}-${saved.state}-${saved.version}`}
      saved={saved}
      options={catalogue.data ?? NO_OPTIONS}
      customers={customers.data ?? NO_CUSTOMERS}
    />
  )
}

function OrderForm({
  saved,
  options,
  customers,
}: {
  saved: Order
  options: CatalogueOption[]
  customers: Customer[]
}) {
  const held = useQueryClient()
  const goTo = useNavigate()
  const close = () => goTo('/orders')

  // Escape closes the panel, which is what a panel over a page is expected to
  // do. The list behind it is still there.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') goTo('/orders')
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [goTo])

  const [form, setForm] = useState<Form>(() => formFrom(saved))
  const [refused, setRefused] = useState<string | null>(null)
  const [validUntil, setValidUntil] = useState('')
  const [linkCopied, setLinkCopied] = useState(false)

  const save = useMutation({
    mutationFn: (typed: TypedOrder) => data.saveOrder(saved.id, typed),
    onSuccess: (afterSaving: Order) => {
      setRefused(null)
      held.setQueryData(['order', saved.id], afterSaving)
      void held.invalidateQueries({ queryKey: ['orders'] })
    },
    onError: (notSaved: Error) => setRefused(notSaved.message),
  })

  const send = useMutation({
    mutationFn: (lastDay: string) => data.sendOrder(saved.id, lastDay),
    onSuccess: (afterSending: Order) => {
      setRefused(null)
      held.setQueryData(['order', saved.id], afterSending)
      void held.invalidateQueries({ queryKey: ['orders'] })
    },
    onError: (notSent: Error) => setRefused(notSent.message),
  })

  const byKind = useMemo(() => {
    const kinds: Record<string, CatalogueOption[]> = {}
    for (const option of options) {
      ;(kinds[option.kind] ??= []).push(option)
    }
    return kinds
  }, [options])

  const sent = saved.state !== 'draft'

  function change(how: (form: Form) => Form) {
    setForm(how)
  }

  const customerLink
    = saved.publicToken === null
      ? null
      : `${window.location.origin}${window.location.pathname}#/q/${saved.publicToken}`

  return (
    <div className="panel-back" onMouseDown={event => {
      // Only a click on the dimmed area behind closes it, never one that
      // started inside the panel and happened to finish outside.
      if (event.target === event.currentTarget) close()
    }}>
      <section
        className="panel"
        role="dialog"
        aria-modal="true"
        aria-label={`${saved.number}, ${saved.jobTitle}`}
      >
        <header className="panel-top">
          <div className="panel-title">
            <span className="panel-icon"><ClipboardList size={18} /></span>
            <div>
              <p className="crumb">{saved.number}</p>
              <h2>{saved.jobTitle}</h2>
              <p className="quiet">
                {saved.pieces === 0
                  ? 'Nothing priced yet. Choose the cloth and the printing, then add the garments.'
                  : `${saved.pieces} helai, priced by the server.`}
              </p>
            </div>
          </div>
          <div className="panel-top-right">
            <State state={saved.state} />
            <button type="button" className="as-icon" aria-label="Close this order" onClick={close}>
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="panel-body">
          {refused !== null && (
            <p className="notice notice-refused"><TriangleAlert size={16} />{refused}</p>
          )}

          {sent && (
            <p className="notice notice-locked">
              <Lock size={16} />
              This order has been sent, so it cannot be changed. To change it, make a new
              quotation. What the customer was shown stays exactly as it is.
            </p>
          )}

          <section className="card">
            <h2>The order</h2>

            <label htmlFor="jobTitleField">Job title</label>
            <input
              id="jobTitleField"
              value={form.jobTitle}
              disabled={sent}
              onChange={event => change(f => ({ ...f, jobTitle: event.target.value }))}
            />

            <label htmlFor="customerField">Customer</label>
            <select
              id="customerField"
              value={form.contactId ?? ''}
              disabled={sent}
              onChange={event =>
                change(f => ({
                  ...f,
                  contactId: event.target.value === '' ? null : Number(event.target.value),
                }))}
            >
              <option value="">Not chosen yet</option>
              {customers.map(customer => (
                <option key={customer.id} value={customer.id}>{customer.name}</option>
              ))}
            </select>

            <label htmlFor="dateWantedField">Wanted by</label>
            <input
              id="dateWantedField"
              type="date"
              value={form.dateWanted}
              disabled={sent}
              onChange={event => change(f => ({ ...f, dateWanted: event.target.value }))}
            />

            <label htmlFor="clothField">Cloth</label>
            <OptionPicker
              id="clothField"
              options={byKind.material ?? []}
              chosen={form.materialOptionId}
              disabled={sent}
              nothingChosen="Not chosen yet"
              chips
              onChange={id => change(f => ({ ...f, materialOptionId: id }))}
            />
            <p className="quiet">
              The cloth carries the price of the plainest shirt: roundneck, short sleeve.
              A polo or a long sleeve adds to it.
            </p>

            <label htmlFor="printingField">Type of printing</label>
            <OptionPicker
              id="printingField"
              options={byKind.printing_method ?? []}
              chosen={form.printingOptionId}
              disabled={sent}
              nothingChosen="None"
              chips
              onChange={id => change(f => ({ ...f, printingOptionId: id }))}
            />
          </section>

          <section className="card">
            <div className="section-head">
              <h2>Garment groups</h2>
              {!sent && (
                <button
                  type="button"
                  onClick={() =>
                    change(f => ({
                      ...f,
                      groups: [
                        ...f.groups,
                        { neckOptionId: null, sleeveOptionId: null, note: '', sizes: [] },
                      ],
                    }))}
                >
                  Add a garment
                </button>
              )}
            </div>

            {form.groups.length === 0 && (
              <p className="quiet">
                No garments yet. Add one for each neck and sleeve, then put its sizes
                underneath.
              </p>
            )}

            {form.groups.map((group, groupAt) => (
              <div className="group" key={groupAt}>
                <div className="section-head">
                  <h3>Garment {groupAt + 1}</h3>
                  {!sent && (
                    <button
                      type="button"
                      className="as-link danger"
                      onClick={() =>
                        change(f => ({
                          ...f,
                          groups: f.groups.filter((_, at) => at !== groupAt),
                        }))}
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div className="row">
                  <div className="field">
                    <label htmlFor={`neck-${groupAt}`}>Neck</label>
                    <OptionPicker
                      id={`neck-${groupAt}`}
                      options={byKind.neck ?? []}
                      chosen={group.neckOptionId}
                      disabled={sent}
                      nothingChosen="Not chosen yet"
                      chips
                      onChange={id =>
                        change(f => ({
                          ...f,
                          groups: f.groups.map((one, at) =>
                            at === groupAt ? { ...one, neckOptionId: id } : one),
                        }))}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`sleeve-${groupAt}`}>Sleeve</label>
                    <OptionPicker
                      id={`sleeve-${groupAt}`}
                      options={byKind.sleeve ?? []}
                      chosen={group.sleeveOptionId}
                      disabled={sent}
                      nothingChosen="Not chosen yet"
                      chips
                      onChange={id =>
                        change(f => ({
                          ...f,
                          groups: f.groups.map((one, at) =>
                            at === groupAt ? { ...one, sleeveOptionId: id } : one),
                        }))}
                    />
                  </div>
                </div>

                <label htmlFor={`note-${groupAt}`}>Note</label>
                <input
                  id={`note-${groupAt}`}
                  value={group.note}
                  placeholder="readymade"
                  disabled={sent}
                  onChange={event =>
                    change(f => ({
                      ...f,
                      groups: f.groups.map((one, at) =>
                        at === groupAt ? { ...one, note: event.target.value } : one),
                    }))}
                />

                <table className="list sizes">
                  <thead>
                    <tr>
                      <th>Size</th>
                      <th className="count">How many</th>
                      <th>Name or number</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {group.sizes.map((size, sizeAt) => (
                      <tr key={sizeAt}>
                        <td>
                          <OptionPicker
                            id={`size-${groupAt}-${sizeAt}`}
                            options={byKind.size ?? []}
                            chosen={size.catalogueOptionId}
                            disabled={sent}
                            nothingChosen="Choose"
                            onChange={id =>
                              change(f => ({
                                ...f,
                                groups: f.groups.map((one, at) =>
                                  at === groupAt
                                    ? {
                                        ...one,
                                        sizes: one.sizes.map((each, s) =>
                                          s === sizeAt ? { ...each, catalogueOptionId: id } : each),
                                      }
                                    : one),
                              }))}
                          />
                        </td>
                        <td className="count">
                          <input
                            type="number"
                            min={1}
                            value={size.quantity}
                            disabled={sent}
                            aria-label={`How many of size ${sizeAt + 1}`}
                            onChange={event =>
                              change(f => ({
                                ...f,
                                groups: f.groups.map((one, at) =>
                                  at === groupAt
                                    ? {
                                        ...one,
                                        sizes: one.sizes.map((each, s) =>
                                          s === sizeAt
                                            ? { ...each, quantity: Number(event.target.value) }
                                            : each),
                                      }
                                    : one),
                              }))}
                          />
                        </td>
                        <td>
                          <input
                            value={size.note}
                            disabled={sent}
                            aria-label={`Note on size ${sizeAt + 1}`}
                            onChange={event =>
                              change(f => ({
                                ...f,
                                groups: f.groups.map((one, at) =>
                                  at === groupAt
                                    ? {
                                        ...one,
                                        sizes: one.sizes.map((each, s) =>
                                          s === sizeAt ? { ...each, note: event.target.value } : each),
                                      }
                                    : one),
                              }))}
                          />
                        </td>
                        <td>
                          {!sent && (
                            <button
                              type="button"
                              className="as-link danger"
                              onClick={() =>
                                change(f => ({
                                  ...f,
                                  groups: f.groups.map((one, at) =>
                                    at === groupAt
                                      ? { ...one, sizes: one.sizes.filter((_, s) => s !== sizeAt) }
                                      : one),
                                }))}
                            >
                              Remove
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {!sent && (
                  <button
                    type="button"
                    onClick={() =>
                      change(f => ({
                        ...f,
                        groups: f.groups.map((one, at) =>
                          at === groupAt
                            ? {
                                ...one,
                                sizes: [
                                  ...one.sizes,
                                  { catalogueOptionId: null, quantity: 1, note: '' },
                                ],
                              }
                            : one),
                      }))}
                  >
                    Add a size
                  </button>
                )}
              </div>
            ))}
          </section>

          <section className="card">
            <div className="section-head">
              <h2>Charges on the whole order</h2>
              {!sent && (
                <button
                  type="button"
                  onClick={() =>
                    change(f => ({ ...f, charges: [...f.charges, { name: '', amountTyped: '0.00' }] }))}
                >
                  Add a charge
                </button>
              )}
            </div>

            {form.charges.length === 0 && (
              <p className="quiet">Nothing added. Artwork setup is the usual one.</p>
            )}

            {form.charges.map((charge, chargeAt) => (
              <div className="row" key={chargeAt}>
                <div className="field">
                  <label htmlFor={`charge-name-${chargeAt}`}>What for</label>
                  <input
                    id={`charge-name-${chargeAt}`}
                    value={charge.name}
                    placeholder="Artwork setup"
                    disabled={sent}
                    onChange={event =>
                      change(f => ({
                        ...f,
                        charges: f.charges.map((one, at) =>
                          at === chargeAt ? { ...one, name: event.target.value } : one),
                      }))}
                  />
                </div>
                <div className="field narrow">
                  <label htmlFor={`charge-amount-${chargeAt}`}>RM</label>
                  <input
                    id={`charge-amount-${chargeAt}`}
                    value={charge.amountTyped}
                    inputMode="decimal"
                    disabled={sent}
                    onChange={event =>
                      change(f => ({
                        ...f,
                        charges: f.charges.map((one, at) =>
                          at === chargeAt ? { ...one, amountTyped: event.target.value } : one),
                      }))}
                  />
                </div>
                {!sent && (
                  <button
                    type="button"
                    className="as-link danger"
                    onClick={() =>
                      change(f => ({
                        ...f,
                        charges: f.charges.filter((_, at) => at !== chargeAt),
                      }))}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}

            <label htmlFor="shippingField">Delivery charge, RM</label>
            <input
              id="shippingField"
              value={form.shippingChargeTyped}
              inputMode="decimal"
              disabled={sent}
              onChange={event => change(f => ({ ...f, shippingChargeTyped: event.target.value }))}
            />
          </section>

          <section className="card">
            <Workings
              lines={saved.workings}
              pieces={saved.pieces}
              itemSubtotalSen={saved.itemSubtotalSen}
              shippingChargeSen={saved.shippingChargeSen}
              grandTotalSen={saved.grandTotalSen}
            />

            {/* The save button is on the pinned bar at the foot of the
                panel, where it is in reach however far down the form you are,
                so it is not offered a second time here. */}

            {!sent && (
              <div className="send-panel">
                <h3>Send it to the customer</h3>
                <label htmlFor="validUntilField">Prices good until</label>
                <input
                  id="validUntilField"
                  type="date"
                  value={validUntil}
                  onChange={event => setValidUntil(event.target.value)}
                />
                <p className="quiet">
                  Once sent, the order is locked and you get a link to send the customer.
                </p>
                <button
                  type="button"
                  className="primary wide"
                  disabled={validUntil === '' || send.isPending}
                  onClick={() => send.mutate(validUntil)}
                >
                  {send.isPending ? 'Sending…' : 'Send'}
                </button>
              </div>
            )}

            {customerLink !== null && (
              <div className="send-panel">
                <h3>The customer&rsquo;s link</h3>
                <p className="quiet">
                  Prices good until {saved.validUntil}. Copy this and send it yourself.
                  Nothing is sent for you.
                </p>
                <input readOnly value={customerLink} aria-label="The customer's link" />
                <div className="row">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(customerLink)
                      setLinkCopied(true)
                    }}
                  >
                    {linkCopied ? 'Copied' : 'Copy'}
                  </button>
                  <a className="button" href={customerLink} target="_blank" rel="noreferrer">
                    Open it
                  </a>
                </div>
              </div>
            )}
          </section>
        </div>

        <footer className="panel-foot">
          <div>
            <p className="label">{sent ? 'Total' : 'Total so far'}</p>
            <p className="pinned-figure">{ringgit(saved.grandTotalSen)}</p>
          </div>
          {sent
            ? (
                <button type="button" onClick={close}>Close</button>
              )
            : (
                <button
                  type="button"
                  className="primary"
                  disabled={save.isPending}
                  onClick={() => save.mutate(whatToSave(form, saved.version))}
                >
                  {save.isPending ? 'Saving…' : 'Save and work out the total'}
                </button>
              )}
        </footer>
      </section>
    </div>
  )
}

/**
 * A catalogue choice: the box, and under it the same choices as chips.
 *
 * <p>The chips are one tap instead of opening a list and hunting, which is
 * what the shop does all day for neck, sleeve, cloth and printing. The box
 * stays, so nothing is only reachable by chip.
 *
 * <p>Chips are left off where the choice already sits in a tight row, such as
 * the size on each line of a garment.
 */
function OptionPicker({
  id,
  options,
  chosen,
  disabled,
  nothingChosen,
  onChange,
  chips = false,
}: {
  id: string
  options: CatalogueOption[]
  chosen: number | null
  disabled: boolean
  nothingChosen: string
  onChange: (id: number | null) => void
  chips?: boolean
}) {
  return (
    <>
      <select
        id={id}
        value={chosen ?? ''}
        disabled={disabled}
        onChange={event => onChange(event.target.value === '' ? null : Number(event.target.value))}
      >
        <option value="">{nothingChosen}</option>
        {options.map(option => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>

      {chips && !disabled && options.length > 0 && (
        <div className="taps">
          {options.map(option => (
            <button
              key={option.id}
              type="button"
              className={option.id === chosen ? 'tap chosen' : 'tap'}
              aria-pressed={option.id === chosen}
              // Tapping the one already chosen takes it off again, so a chip
              // can undo itself without reaching for the box.
              onClick={() => onChange(option.id === chosen ? null : option.id)}
            >
              {option.name}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
