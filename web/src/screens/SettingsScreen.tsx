import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSubmit } from '../lib/useSubmit'
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'

import { StaffTab } from '../components/settings/StaffTab'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHead } from '../components/ui/PageHead'
import { data } from '../lib/api/source'
import { senFromTyped, typedFromSen } from '../lib/money'
import type { AddOnRule, Settings, ShopDetails } from '../lib/types'
import '../styles/settings.css'

/**
 * Settings, laid out like canvas-F Settings.html: Shop details, Production
 * stages and Pricing rules. Only the owner opens it; the server refuses
 * anybody else.
 *
 * <p>The add-on rules are kept for the
 * quotation; the server does not price them on a quotation yet.
 */

type Tab = 'shop' | 'flow' | 'price' | 'staff'

const TABS: [Tab, string][] = [
  ['shop', 'Shop details'],
  ['flow', 'Production stages'],
  ['price', 'Pricing rules'],
  ['staff', 'Staff'],
]

export default function SettingsScreen() {
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => data.settings() })
  const [tab, setTab] = useState<Tab>('shop')

  return (
    <div className="set set-page">
      <PageHead title="Shop Settings" what="Shop details, production stages, pricing rules and staff" />

      {settings.isPending && <EmptyState>Reading the settings...</EmptyState>}
      {settings.isError && <EmptyState>{(settings.error as Error).message}</EmptyState>}

      {settings.data !== undefined && (
        <section className="sheet" aria-label="Settings">
          <div className="tabs" role="tablist" aria-label="Settings sections">
            {TABS.map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
                {label}
              </button>
            ))}
          </div>
          {tab === 'shop' && <ShopTab key={settings.data.shop.version} found={settings.data} />}
          {tab === 'flow' && <StagesTab found={settings.data} />}
          {tab === 'price' && <PricingTab found={settings.data} />}
          {tab === 'staff' && <StaffTab />}
        </section>
      )}
    </div>
  )
}

/** Saving puts the server's answer straight into the page, so it always shows what was kept. */
function useSave<T>(save: (asked: T) => Promise<Settings>) {
  const held = useQueryClient()
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null)
  const mutation = useSubmit({
    mutationFn: save,
    onSuccess: answer => {
      held.setQueryData(['settings'], answer)
      void held.invalidateQueries({ queryKey: ['deposit-percent'] })
      setSaid({ ok: true, text: 'Saved.' })
    },
    onError: (notSaved: Error) => setSaid({ ok: false, text: notSaved.message }),
  })
  const note = said === null ? null : (
    <p className={said.ok ? 'saved' : 'refused'} role={said.ok ? 'status' : 'alert'}>{said.text}</p>
  )
  return { mutation, note, clear: () => setSaid(null) }
}

function ShopTab({ found }: { found: Settings }) {
  const [shop, setShop] = useState<ShopDetails>(found.shop)
  const { mutation, note, clear } = useSave((asked: ShopDetails) => data.saveShop(asked))

  function field(key: keyof ShopDetails) {
    return {
      value: (shop[key] ?? '') as string,
      onChange: (event: { target: { value: string } }) => {
        clear()
        setShop(now => ({ ...now, [key]: event.target.value }))
      },
    }
  }

  return (
    <div className="pane">
      <div className="grid2s">
        <div className="fld full"><label className="lab" htmlFor="st-name">Shop name</label><input id="st-name" className="inp" {...field('name')} /></div>
        <div className="fld"><label className="lab" htmlFor="st-ssm">SSM no. <small>(optional)</small></label><input id="st-ssm" className="inp" placeholder="e.g. 202301012345" {...field('registrationNumber')} /></div>
        <div className="fld"><label className="lab" htmlFor="st-ph">Phone / WhatsApp</label><div className="tel"><span>+60</span><input id="st-ph" className="inp" placeholder="e.g. 12 345 6789" {...field('phone')} /></div></div>
        <div className="fld"><label className="lab" htmlFor="st-em">Email <small>(optional)</small></label><input id="st-em" className="inp" placeholder="e.g. hello@yourshop.my" {...field('email')} /></div>
        <div className="fld full"><label className="lab" htmlFor="st-ad">Address</label><textarea id="st-ad" className="inp" rows={2} placeholder="e.g. 12 Jalan Bunga, 50000 Kuala Lumpur" {...field('address')} /></div>
        <h2 className="h3 full">Bank details for invoices</h2>
        <div className="fld"><label className="lab" htmlFor="st-bk">Bank</label><input id="st-bk" className="inp" placeholder="e.g. Maybank" {...field('bankName')} /></div>
        <div className="fld"><label className="lab" htmlFor="st-an">Account name</label><input id="st-an" className="inp" placeholder="e.g. Your Shop Sdn Bhd" {...field('bankAccountName')} /></div>
        <div className="fld full"><label className="lab" htmlFor="st-ac">Account no.</label><input id="st-ac" className="inp" placeholder="e.g. 512345678901" {...field('bankAccountNumber')} /></div>
        <h2 className="h3 full">Terms on quotations and invoices</h2>
        <div className="fld full"><label className="lab sr" htmlFor="st-tc">Terms</label><textarea id="st-tc" className="inp" rows={4} {...field('terms')} /></div>
      </div>
      <div className="save">
        {note}
        <button type="button" className="primary" disabled={mutation.isPending} onClick={() => mutation.mutate(shop)}>Save</button>
      </div>
    </div>
  )
}

function StagesTab({ found }: { found: Settings }) {
  const [service, setService] = useState(found.services[0] ?? '')
  const [lists, setLists] = useState<Record<string, string[]>>(found.stages)
  const [typed, setTyped] = useState('')
  const { mutation, note, clear } = useSave(
    ({ name, labels }: { name: string; labels: string[] }) => data.saveStages(name, labels))

  if (found.services.length === 0) {
    return <div className="pane"><p className="note">Add a service to the catalogue first.</p></div>
  }

  const stages = lists[service] ?? []
  const setStages = (next: string[]) => {
    clear()
    setLists(now => ({ ...now, [service]: next }))
  }
  const move = (from: number, to: number) => {
    const next = [...stages]
    const [one] = next.splice(from, 1)
    next.splice(to, 0, one)
    setStages(next)
  }
  const add = () => {
    if (typed.trim() !== '') {
      setStages([...stages, typed.trim()])
      setTyped('')
    }
  }

  return (
    <div className="pane">
      <div className="svc" role="group" aria-label="Service">
        {found.services.map(name => (
          <button
            key={name}
            type="button"
            aria-pressed={service === name}
            onClick={() => {
              clear()
              setService(name)
            }}
          >
            {name}<span>{(lists[name] ?? []).length}</span>
          </button>
        ))}
      </div>
      <p className="note">Stages for <b>{service}</b>, in order. A new job copies these stages. Jobs already made keep their own stages.</p>
      <div className="slist">
        {stages.map((name, at) => (
          <div key={`${service}-${at}`} className="srow2">
            <span className="sno">{at + 1}</span>
            <input
              className="sinp"
              aria-label="Stage name"
              value={name}
              onChange={event => setStages(stages.map((one, i) => (i === at ? event.target.value : one)))}
            />
            <button type="button" className={at === 0 ? 'ib2 off' : 'ib2'} title="Move up" aria-label="Move up" disabled={at === 0} onClick={() => move(at, at - 1)}>
              <ArrowUp size={16} strokeWidth={2} aria-hidden="true" />
            </button>
            <button type="button" className={at === stages.length - 1 ? 'ib2 off' : 'ib2'} title="Move down" aria-label="Move down" disabled={at === stages.length - 1} onClick={() => move(at, at + 1)}>
              <ArrowDown size={16} strokeWidth={2} aria-hidden="true" />
            </button>
            <button type="button" className="ib2 del" title="Delete stage" aria-label="Delete stage" onClick={() => setStages(stages.filter((_, i) => i !== at))}>
              <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      <div className="addrow">
        <input
          className="sinp"
          aria-label="New stage name"
          placeholder="New stage, e.g. Ironing"
          value={typed}
          onChange={event => setTyped(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              add()
            }
          }}
        />
        <button type="button" className="obtn" onClick={add}>Add stage</button>
      </div>
      <p className="note">After the last stage the job goes to <b>Sent out</b> or <b>Ready for collection</b>.</p>
      <div className="save">
        {note}
        <button type="button" className="primary" disabled={mutation.isPending} onClick={() => mutation.mutate({ name: service, labels: stages })}>
          Save stages
        </button>
      </div>
    </div>
  )
}

interface TypedRule extends Omit<AddOnRule, 'priceSen'> {
  price: string
}

function PricingTab({ found }: { found: Settings }) {
  const [deposit, setDeposit] = useState(String(found.depositPercent))
  const [rules, setRules] = useState<TypedRule[]>(
    found.rules.map(({ priceSen, ...rest }) => ({ ...rest, price: typedFromSen(priceSen) })))
  const { mutation, note, clear } = useSave(
    ({ percent, kept }: { percent: number; kept: AddOnRule[] }) => data.savePricing(percent, kept))

  const change = (at: number, how: Partial<TypedRule>) => {
    clear()
    setRules(now => now.map((rule, i) => (i === at ? { ...rule, ...how } : rule)))
  }

  return (
    <div className="pane">
      <div className="dep">
        <div className="fld">
          <label className="lab" htmlFor="st-dep">Deposit</label>
          <div className="pc">
            <input id="st-dep" inputMode="numeric" value={deposit} onChange={event => { clear(); setDeposit(event.target.value) }} />
            <b>%</b>
          </div>
        </div>
        <p className="note">Fills Deposit on every new quotation. You can still change it on the quotation.</p>
      </div>
      <div>
        <h2 className="h3">Add-ons</h2>
        <p className="note" style={{ marginTop: 4 }}>When an item&rsquo;s text has a keyword, the add-on is added for that item&rsquo;s pieces.</p>
      </div>
      <div className="rules">
        <div className="rh"><span>Add-on name</span><span>Price</span><span>Charge</span><span>Keywords</span><span>Look in</span><span /></div>
        {rules.map((rule, at) => (
          <div key={at} className="rr">
            <input className="sinp" aria-label="Add-on name" value={rule.name} onChange={event => change(at, { name: event.target.value })} />
            <span className="money2">RM<input aria-label="Price" inputMode="decimal" value={rule.price} onChange={event => change(at, { price: event.target.value })} /></span>
            <select aria-label="Charge" value={rule.chargedPer} onChange={event => change(at, { chargedPer: event.target.value as AddOnRule['chargedPer'] })}>
              <option value="piece">Per piece</option>
              <option value="order">Once per order</option>
            </select>
            <input className="sinp" aria-label="Keywords, comma separated" value={rule.keywords} onChange={event => change(at, { keywords: event.target.value })} />
            <select aria-label="Look in" value={rule.lookIn} onChange={event => change(at, { lookIn: event.target.value as AddOnRule['lookIn'] })}>
              <option value="any">Any field</option>
              <option value="variant">Variant</option>
              <option value="size">Size</option>
              <option value="notes">Notes</option>
              <option value="material">Material</option>
            </select>
            <button type="button" className="ib2 del" title="Delete add-on" aria-label="Delete add-on" onClick={() => { clear(); setRules(now => now.filter((_, i) => i !== at)) }}>
              <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      <div>
        <button
          type="button"
          className="obtn"
          onClick={() => { clear(); setRules(now => [...now, { name: '', price: '0.00', chargedPer: 'piece', keywords: '', lookIn: 'any' }]) }}
        >
          Add add-on
        </button>
      </div>
      <div className="save">
        {note}
        <button
          type="button"
          className="primary"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate({
            percent: Number(deposit.replace(/[^0-9]/g, '') || '0'),
            kept: rules.map(({ price, ...rest }) => ({ ...rest, priceSen: senFromTyped(price) })),
          })}
        >
          Save rules
        </button>
      </div>
    </div>
  )
}
