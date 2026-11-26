import { useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSubmit } from '../lib/useSubmit'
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
  isUnsaved,
  needsDeliveryAddress,
  piecesOf,
  rowsWithoutCollar,
  unsavedQuotation,
  whatToSave,
} from '../components/orders/orderForm'
import type { Form } from '../components/orders/orderForm'
import { Button } from '../components/ui/Button'
import { Confirm } from '../components/ui/Confirm'
import { Modal } from '../components/ui/Modal'
import { notify } from '../lib/notice'
import { ringgit } from '../lib/money'
import { data } from '../lib/api/source'
import { may, me } from '../lib/access'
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

const NOT_SAVED_YET = unsavedQuotation()

/** `orderId` "new" is New Quote's form, which makes nothing on the server until Save Document. */
export default function OrderDeskScreen({ orderId }: { orderId: number | 'new' }) {
  const isNew = orderId === 'new'
  const order = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => data.order(orderId as number),
    enabled: !isNew,
  })
  const catalogue = useQuery({ queryKey: ['catalogue'], queryFn: () => data.catalogue() })
  const customers = useQuery({ queryKey: ['customers'], queryFn: () => data.customers() })
  // Kept here, not in the form: the form is made again from each answer.
  const [justSaved, setJustSaved] = useState(false)
  // "Prices Good Until" is only kept when Send is pressed, so it lives here,
  // where it outlasts the form being made again after each save. It belongs to
  // one order: New Quote's date moves to the draft its first save makes.
  const [validUntil, setValidUntil] = useState<{ of: number | 'new'; day: string }>({ of: orderId, day: '' })
  const day = validUntil.of === orderId ? validUntil.day : ''
  const keepDay = (typed: string) => setValidUntil({ of: orderId, day: typed })

  if (isNew) {
    return (
      <QuotationForm
        key="new"
        saved={NOT_SAVED_YET}
        options={catalogue.data ?? NO_OPTIONS}
        customers={customers.data ?? NO_CUSTOMERS}
        justSaved={false}
        onSaved={answer => {
          setJustSaved(true)
          setValidUntil(was => (was.of === 'new' ? { of: answer.id, day: was.day } : was))
        }}
        validUntil={day}
        changeValidUntil={keepDay}
      />
    )
  }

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
      justSaved={justSaved}
      onSaved={() => setJustSaved(true)}
      validUntil={day}
      changeValidUntil={keepDay}
    />
  )
}

function QuotationForm({
  saved,
  options,
  customers,
  justSaved,
  onSaved,
  validUntil,
  changeValidUntil,
}: {
  saved: Order
  options: CatalogueOption[]
  customers: Customer[]
  justSaved: boolean
  onSaved: (answer: Order) => void
  validUntil: string
  changeValidUntil: (day: string) => void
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
  // Shown next to Send, because the top of the form is out of sight from there.
  const [notSent, setNotSent] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const afterServer = (answer: Order) => {
    setRefused(null)
    held.setQueryData(['order', answer.id], answer)
    void held.invalidateQueries({ queryKey: ['orders'] })
  }

  // New Quote's draft is started by the first Save Document. If that save is
  // then refused, the started draft is kept here and the next Save uses it.
  const started = useRef<Order | null>(null)

  const save = useSubmit({
    mutationFn: async (typed: TypedOrder) => {
      if (!isUnsaved(saved)) {
        return data.saveOrder(saved.id, typed)
      }
      started.current ??= await data.startOrder(typed.jobTitle)
      return data.saveOrder(started.current.id, { ...typed, version: started.current.version })
    },
    onSuccess: (answer: Order) => {
      afterServer(answer)
      onSaved(answer)
      notify(`${answer.number} saved`)
      if (isUnsaved(saved)) {
        goTo(`/orders/${answer.id}`, { replace: true })
      }
    },
    onError: (notSaved: Error) => setRefused(notSaved.message),
  })

  const remove = useSubmit({
    mutationFn: () => data.deleteOrder(saved.id),
    onSuccess: () => {
      // Leave first: clearing the cache for this order while this screen is
      // still watching it would make it refetch the one just deleted, and
      // show "That order is not in this shop." for a moment before closing.
      goTo('/orders')
      void held.invalidateQueries({ queryKey: ['orders'] })
      held.removeQueries({ queryKey: ['order', saved.id] })
    },
    onError: (notDeleted: Error) => setRefused(notDeleted.message),
  })

  const send = useSubmit({
    mutationFn: (lastDay: string) => data.sendOrder(saved.id, lastDay),
    onSuccess: (answer: Order) => {
      afterServer(answer)
      notify(`${answer.number} sent`)
    },
    onError: (refusal: Error) => setNotSent(refusal.message),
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
  const mayDelete = !locked && !isUnsaved(saved) && may(me(), 'documents', 'delete')
  // "Saved" stays until something is typed again.
  const showSaved = justSaved && !locked && !save.isPending && !hasUnsavedChanges(form, saved)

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
    <>
    <Modal
      title={isBrandNew(saved) ? 'New Quotation' : `${saved.number} · ${saved.jobTitle}`}
      what={locked ? undefined : isBrandNew(saved) ? 'Create a custom quotation' : 'Continue this draft quotation'}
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
            {showSaved && <span className="saved" role="status">Saved</span>}
            {mayDelete && (
              <Button
                variant="outline"
                disabled={remove.isPending || save.isPending}
                onClick={() => setDeleting(true)}
              >
                Delete draft
              </Button>
            )}
            {locked
              ? <Button variant="outline" onClick={close}>Close</Button>
              : (
                  <Button
                    disabled={save.isPending || remove.isPending || waitingForCollar}
                    onClick={() => {
                      setRefused(null)
                      save.mutate(toSave())
                    }}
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
        phone={customers.find(one => one.id === saved.contactId)?.phone ?? null}
        form={form}
        locked={locked}
        sending={send.isPending}
        change={setForm}
        validUntil={validUntil}
        changeValidUntil={changeValidUntil}
        notSent={notSent}
        onSend={lastDay => {
          setNotSent(null)
          if (isUnsaved(saved)) {
            setNotSent('Save the document first, then send it.')
            return
          }
          if (saved.jobTitle.trim() === '') {
            setNotSent('Type the job title before sending.')
            return
          }
          // Delivery needs the address; the server refuses the same.
          if (needsDeliveryAddress(form.handOver) && form.deliveryAddress.trim() === '') {
            setNotSent('Type the delivery address before sending.')
            return
          }
          if (needsDeliveryAddress(saved.handOver) && (saved.deliveryAddress ?? '').trim() === '') {
            setNotSent('Save the document first, then send it.')
            return
          }
          send.mutate(lastDay)
        }}
      />

      <section className="sec" aria-labelledby="nq-s7">
        <div className="sh"><h2 id="nq-s7">Terms &amp; Conditions</h2></div>
        <div className="terms">
          <span><b>Shop&rsquo;s standard terms</b> are printed at the bottom of this quotation.</span>
        </div>
      </section>
    </Modal>
      {deleting && (
        <Confirm
          title={`Delete draft ${saved.number}? This cannot be undone.`}
          danger
          confirmLabel="Delete draft"
          onCancel={() => setDeleting(false)}
          onConfirm={() => {
            setDeleting(false)
            setRefused(null)
            remove.mutate()
          }}
        />
      )}
    </>
  )
}
