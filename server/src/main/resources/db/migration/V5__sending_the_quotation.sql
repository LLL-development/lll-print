-- LLL Print - module 1, third showing: sending the quotation to the customer.
-- The link the customer opens, and the dates the rest of the lifecycle writes.
-- SDD section 4, "The order and its quotation" and "The customer's copy, and
-- the link". FR-2.3, FR-2.4, FR-2.5, FR-2.6, FR-2.7, SEC-5, SEC-9a.
--
-- Every column here is one of the ones the SDD already names on `quotation`.
-- They are added in one go rather than one per step, because a migration that
-- has already run is never appended to.

ALTER TABLE quotation
  -- FR-2.4, SEC-5. The customer's link, and the only way that address finds a
  -- quotation. A long random value, unrelated to Q-0001, so counting up from
  -- one order to the next reaches nothing. Cleared to kill the link, which
  -- leaves the quotation itself untouched.
  ADD COLUMN public_token  VARCHAR(64)   NULL AFTER grand_total_sen,

  -- When Admin sent it. From this moment the priced columns are frozen and a
  -- change becomes a new quotation rather than an edit (FR-2.7, SEC-9a).
  ADD COLUMN sent_at       DATETIME(6)   NULL AFTER public_token,

  -- FR-2.5. The only thing that marks agreement, because there is no form for
  -- the customer to submit.
  ADD COLUMN agreed_at     DATETIME(6)   NULL AFTER sent_at,

  -- FR-2.6 requires the reason, so the two travel together.
  ADD COLUMN cancelled_at  DATETIME(6)   NULL AFTER agreed_at,
  ADD COLUMN cancel_reason VARCHAR(500)  NULL AFTER cancelled_at,

  -- FR-2.7. A sent quotation is never edited. A change is a new row carrying
  -- the earlier one's details, and the two point at each other.
  ADD COLUMN revision_of   BIGINT        NULL AFTER cancel_reason,
  ADD COLUMN replaced_by   BIGINT        NULL AFTER revision_of,

  -- One token reaches exactly one quotation, and MySQL itself refuses a second
  -- row claiming the same one (SEC-5).
  ADD CONSTRAINT uq_quotation_public_token UNIQUE (public_token),
  ADD CONSTRAINT fk_quotation_revision_of FOREIGN KEY (revision_of) REFERENCES quotation (id),
  ADD CONSTRAINT fk_quotation_replaced_by FOREIGN KEY (replaced_by) REFERENCES quotation (id),

  -- A cancelled quotation without a reason is not possible, and this is the
  -- database refusing it rather than our code remembering to (FR-2.6).
  ADD CONSTRAINT ck_quotation_cancel_reason
    CHECK (cancelled_at IS NULL OR cancel_reason IS NOT NULL);
