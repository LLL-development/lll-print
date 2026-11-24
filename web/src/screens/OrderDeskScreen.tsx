import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'

import GeneralDetails from '../components/orders/GeneralDetails'
import ItemBreakdown from '../components/orders/ItemBreakdown'
import PricingSchedule from '../components/orders/PricingSchedule'
import SendQuotation from '../components/orders/SendQuotation'
import {
  bySize,
  formFrom,
  hasUnsavedChanges,
  isBrandNew,
  piecesOf,
  rowsWithoutCollar,
  whatToSave,
} from '../components/orders/orderForm'
import type { Form } from '../components/orders/orderForm'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { ringgit } from '../lib/money'
import { data } from '../lib/api/source'
import type { CatalogueOption, Customer, Order, TypedOrder } from '../lib/types'

import '../styles/new-quote.css'

/**
 * New Quotation (canvas-F NewQuoteRef.html): typing one quotation, and
 * watching the server price it.
 *
 * <p>**Nothing here works a price or a total out.** The form says which cloth,
 * which collar, which sleeve, which sizes and how many, and the server
 * resolves every price and adds everything up. That is why a tampered request
 * cannot change what a customer is charged.
 *
 * <p>Once a quotation is sent it cannot be changed at all, so the form becomes
 * a read-only copy of what the customer was shown.
 */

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
    return <p className="refused" role="alert">{(order.error as Error).message}</p>
  }

  const saved = order.data

  // The order the server holds is the truth, and the form below is a copy of it
  // being edited. Keying on the version means that the moment the server
  // answers with a newer one, the form is taken again from that answer rather
  // than from anything this browser still believes.
  return (
    <QuotationForm
      key={`${saved.id}-${saved.state}-${saved.version}`}
      saved={saved}
      options={catalogue.data ?? NO_OPTIONS}
      customers={customers.data ?? NO_CUSTOMERS}
    />
  )
}

function QuotationForm({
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

  // New Quote on Customers opens the new draft with that customer chosen;
  // it is saved with the rest when Save is pressed.
  const askedFor = (useLocation().state as { customerId?: number } | null)?.customerId
  const chosenHere = saved.state === 'draft' && saved.contactId === null && askedFor !== undefined
    ? customers.find(one => one.id === askedFor)
    : undefined
  const [form, setForm] = useState<Form>(() => (chosenHere === undefined
    ? formFrom(saved)
    : { ...formFrom(saved), contactId: chosenHere.id }))
  const [refused, setRefused] = useState<string | null>(null)

  const afterServer = (answer: Order) => {
    setRefused(null)
    held.setQueryData(['order', saved.id], answer)
    void held.invalidateQueries({ queryKey: ['orders'] })
  }

  const save = useMutation({
    mutationFn: (typed: TypedOrder) => data.saveOrder(saved.id, typed),
    onSuccess: afterServer,
    onError: (notSaved: Error) => setRefused(notSaved.message),
  })

  const send = useMutation({
    mutationFn: (lastDay: string) => data.sendOrder(saved.id, lastDay),
    onSuccess: afterServer,
    onError: (notSent: Error) => setRefused(notSent.message),
  })

  const byKind = useMemo(() => {
    const kinds: Record<string, CatalogueOption[]> = {}
    for (const option of options) {
      ;(kinds[option.kind] ??= []).push(option)
    }
    return kinds
  }, [options])

  const locked = saved.state !== 'draft'
  const material = (byKind.material ?? []).find(one => one.id === form.materialOptionId)
  const waitingForCollar = rowsWithoutCollar(form) > 0

  // Escape and the close button ask first when something typed is not saved.
  function close() {
    if (!locked && hasUnsavedChanges(form, saved)
      && !window.confirm('You have changes that are not saved. Close and lose them?')) {
      return
    }
    goTo('/orders')
  }

  // Rows are saved in the shop's size order, the same order they are shown in.
  const toSave = () => whatToSave(
    { ...form, rows: bySize(form.rows, byKind.size ?? []).map(({ row }) => row) },
    saved.version)

  return (
    <Modal
      title={isBrandNew(saved) ? 'New Quotation' : `${saved.number} · ${saved.jobTitle}`}
      what={locked ? undefined : 'Create a custom quotation'}
      onClose={close}
      footer={(
        <>
          <div className="tot">
            <b className="tk">Grand Total</b>
            <span className="v">{ringgit(saved.grandTotalSen)}</span>
            <span className="tc">{locked ? 'Inc. add-ons & delivery' : 'Updated when you save'}</span>
            {/* Pieces are a plain count, so they follow the form live, like Total Quantity. */}
            <span className="q">{locked ? saved.pieces : piecesOf(form)} pcs</span>
          </div>
          <div className="dfa">
            {locked
              ? <Button variant="outline" onClick={close}>Close</Button>
              : (
                  <Button
                    disabled={save.isPending || waitingForCollar}
                    onClick={() => save.mutate(toSave())}
                  >
                    {save.isPending ? 'Saving…' : 'Save Document'}
                  </Button>
                )}
          </div>
        </>
      )}
    >
      {(refused !== null || locked) && (
        <div className="sec notes">
          {refused !== null && <p className="refused" role="alert">{refused}</p>}
          {locked && (
            <p className="locked">
              <Lock size={16} strokeWidth={2} aria-hidden="true" />
              This quotation has been sent, so it cannot be changed. To change it, make a new
              quotation.
            </p>
          )}
        </div>
      )}

      <GeneralDetails
        form={form}
        customerName={saved.customerName ?? chosenHere?.name ?? ''}
        customers={customers}
        byKind={byKind}
        locked={locked}
        change={setForm}
      />
      <ItemBreakdown form={form} byKind={byKind} locked={locked} change={setForm} />
      <PricingSchedule
        form={form}
        materialPriceSen={material?.standardPriceSen ?? null}
        locked={locked}
        change={setForm}
      />
      <SendQuotation
        saved={saved}
        form={form}
        locked={locked}
        sending={send.isPending}
        change={setForm}
        onSend={validUntil => send.mutate(validUntil)}
      />

      <section className="sec" aria-labelledby="nq-s7">
        <div className="sh"><h2 id="nq-s7">Terms &amp; Conditions</h2></div>
        <div className="terms">
          <span><b>Shop&rsquo;s standard terms</b> are printed at the bottom of this quotation.</span>
        </div>
      </section>
    </Modal>
  )
}
