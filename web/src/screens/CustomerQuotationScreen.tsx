import { useQuery } from '@tanstack/react-query'

import SizeGrid from '../components/orders/SizeGrid'
import Workings from '../components/orders/Workings'
import { ringgit } from '../lib/money'
import { data } from '../lib/api/source'

/**
 * What the customer sees when they open the link Admin sent them (FR-2.4).
 *
 * <p>No sign in, no account, and nothing else reachable from here. One link
 * opens one quotation.
 *
 * <p>Everything on this page came from the one reply the server built for a
 * customer. Nothing written for the shop is in it.
 */
export default function CustomerQuotationScreen({ token }: { token: string }) {
  const quotation = useQuery({
    queryKey: ['customer-quotation', token],
    queryFn: () => data.customerQuotation(token),
  })

  if (quotation.isPending) {
    return <p className="quiet centred">Opening the quotation…</p>
  }

  if (quotation.isError) {
    return (
      <div className="paper">
        <p className="notice notice-refused">{(quotation.error as Error).message}</p>
      </div>
    )
  }

  const seen = quotation.data!

  return (
    <div className="paper">
      <header className="paper-top">
        <div>
          <h1>{seen.shop.name}</h1>
          {seen.shop.registrationNumber !== null && (
            <p className="quiet">{seen.shop.registrationNumber}</p>
          )}
          {seen.shop.address !== null && <p className="quiet">{seen.shop.address}</p>}
          {seen.shop.phone !== null && <p className="quiet">{seen.shop.phone}</p>}
        </div>
        <div className="paper-number">
          <p className="label">Quotation</p>
          <p className="number">{seen.number}</p>
        </div>
      </header>

      {seen.validityDatePassed && (
        <p className="notice notice-expired">
          These prices were good until {seen.validUntil} and that date has passed.
          Please ask the shop for a new quotation.
        </p>
      )}

      <section className="paper-about">
        <div>
          <p className="label">For</p>
          <p>{seen.customerName ?? '—'}</p>
        </div>
        <div>
          <p className="label">Job</p>
          <p>{seen.jobTitle}</p>
        </div>
        <div>
          <p className="label">Wanted by</p>
          <p>{seen.dateWanted ?? '—'}</p>
        </div>
        <div>
          <p className="label">Prices good until</p>
          <p>{seen.validUntil ?? '—'}</p>
        </div>
      </section>

      {seen.specifications.length > 0 && (
        <section>
          <h2>For the whole order</h2>
          <ul className="plain">
            {seen.specifications.map(specification => (
              <li key={`${specification.kind}-${specification.name}`}>
                {specification.name}
                <span className="quiet"> — {ringgit(specification.priceSen)} each {specification.chargedPer === 'order' ? '(once for the order)' : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="the-garments">
        <h2 id="the-garments">The garments</h2>
        <SizeGrid groups={seen.garmentGroups} />
        {seen.garmentGroups.some(group => group.note !== null && group.note !== '') && (
          <ul className="plain group-notes">
            {seen.garmentGroups.map((group, at) =>
              group.note !== null && group.note !== ''
                ? (
                    <li key={at}>
                      <span className="quiet">
                        {[group.neck?.name, group.sleeve?.name].filter(Boolean).join(', ') || `Garment ${at + 1}`} —{' '}
                      </span>
                      {group.note}
                    </li>
                  )
                : null,
            )}
          </ul>
        )}
      </section>

      <Workings
        lines={seen.workings}
        pieces={seen.pieces}
        itemSubtotalSen={seen.itemSubtotalSen}
        shippingChargeSen={seen.shippingChargeSen}
        grandTotalSen={seen.grandTotalSen}
      />

      {seen.shop.colourDisclaimer !== null && (
        <p className="quiet paper-foot">{seen.shop.colourDisclaimer}</p>
      )}
    </div>
  )
}
