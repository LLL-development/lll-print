-- LLL Print - quotations made before Hand over existed.
-- Their hand over was never chosen, so they showed Collect at shop even when
-- the job went by courier. Where the job's hand over is Delivery or a courier
-- (planned, or already sent out), the quotation now says Delivery, and takes
-- the job's delivery address only when it has none of its own.
-- A quotation whose hand over was chosen is left alone. No job row is changed
-- and no column is dropped.

UPDATE quotation
  JOIN job ON job.quotation_id = quotation.id
SET quotation.hand_over = 'delivery',
    quotation.delivery_address = CASE
      WHEN quotation.delivery_address IS NULL OR TRIM(quotation.delivery_address) = ''
        THEN job.delivery_address
      ELSE quotation.delivery_address
    END
WHERE (quotation.hand_over IS NULL OR quotation.hand_over = '')
  AND (job.handover_plan IN ('delivery', 'jt_express', 'lalamove', 'bus', 'other')
    OR job.handed_over_how = 'sent_out');
