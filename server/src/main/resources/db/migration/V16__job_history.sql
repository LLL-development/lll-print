-- LLL Print - job history and cancelled quotations.
--
-- Re-open, Restart and Cancel used to leave no trace: a re-opened stage or
-- hand over simply lost its "done" time. Each of these steps now adds one line
-- here, with who did it and when, shown in the job popup. Lines are only
-- added, never changed. Jobs moved before V16 have no lines.
CREATE TABLE job_event (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  shop_id     BIGINT       NOT NULL,
  job_id      BIGINT       NOT NULL,
  -- stage_finished, stage_reopened, sent_out, collected, hand_over_reopened,
  -- restarted or cancelled.
  kind        VARCHAR(30)  NOT NULL,
  -- The stage's name as it was then; only for the two stage kinds.
  stage_label VARCHAR(200)     NULL,
  happened_at DATETIME(6)  NOT NULL,
  done_by     BIGINT           NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_job_event_shop FOREIGN KEY (shop_id) REFERENCES shop (id),
  CONSTRAINT fk_job_event_job  FOREIGN KEY (job_id)  REFERENCES job (id),
  CONSTRAINT fk_job_event_by   FOREIGN KEY (done_by) REFERENCES staff_account (id),
  CONSTRAINT ck_job_event_kind CHECK (kind IN ('stage_finished', 'stage_reopened', 'sent_out', 'collected',
    'hand_over_reopened', 'restarted', 'cancelled')),
  INDEX ix_job_event_job (job_id, happened_at)
) ENGINE=InnoDB;

-- A cancelled job now cancels its quotation too. Jobs cancelled before V16 left
-- the quotation on "Order confirmed"; they say "Cancelled" now, dated with the
-- job's cancel time when the job has one, and the reason "Job cancelled" (a
-- cancelled quotation must have a reason, ck_quotation_cancel_reason in V5).
-- Invoices and payments are untouched.
UPDATE quotation
  JOIN job ON job.quotation_id = quotation.id
SET quotation.state = 'cancelled',
    quotation.cancelled_at = COALESCE(job.cancelled_at, quotation.cancelled_at),
    quotation.cancel_reason = COALESCE(quotation.cancel_reason, 'Job cancelled')
WHERE job.state = 'cancelled'
  AND quotation.state <> 'cancelled';
