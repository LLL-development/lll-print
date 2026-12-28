-- LLL Print - build step 3: Record payment, and the customer's invoice and
-- tracking pages. Boards: canvas-F RecordPayment.html, InvoiceView.html,
-- TrackOrder.html. Rules: BUILD_PLAN.md.
--
-- Payments already have their own table (V6): any amount, kept as a list.
-- The invoice gets the customer's link. Long and random, so counting up from
-- one invoice to the next reaches nothing (SEC-5). The tracking link is the
-- job's own (V7).

ALTER TABLE invoice
  ADD COLUMN public_token VARCHAR(64) NULL AFTER grand_total_sen,
  ADD CONSTRAINT uq_invoice_public_token UNIQUE (public_token);

-- Invoices made before this get their link now.
UPDATE invoice
SET public_token = REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', '')
WHERE public_token IS NULL;

ALTER TABLE invoice MODIFY COLUMN public_token VARCHAR(64) NOT NULL;
