-- LLL Print - build step 2: Print Jobs, the job popup and Edit job.
-- Boards: canvas-F Jobs.html, JobJourney.html, EditJob.html. Rules: BUILD_PLAN.md.

-- The job can be cancelled, handed over at the end, and opened by the customer
-- through a tracking link (the page itself comes with step 3).
ALTER TABLE job
  ADD COLUMN state           VARCHAR(20)  NOT NULL DEFAULT 'active' AFTER notes,
  -- The customer's tracking link. Long and random, so counting up from one
  -- job to the next reaches nothing (SEC-5).
  ADD COLUMN public_token    VARCHAR(64)      NULL AFTER state,
  -- How the shop plans to hand the order over, chosen in Edit job.
  ADD COLUMN handover_plan   VARCHAR(20)      NULL AFTER public_token,
  -- How it really left, written by Hand over: sent out or collected.
  ADD COLUMN handed_over_how VARCHAR(20)      NULL AFTER handover_plan,
  ADD COLUMN handed_over_via VARCHAR(40)      NULL AFTER handed_over_how,
  ADD COLUMN tracking_number VARCHAR(80)      NULL AFTER handed_over_via,
  ADD COLUMN handed_over_at  DATETIME(6)      NULL AFTER tracking_number,
  ADD COLUMN handed_over_by  BIGINT           NULL AFTER handed_over_at,
  ADD COLUMN cancelled_at    DATETIME(6)      NULL AFTER handed_over_by,
  ADD CONSTRAINT fk_job_handed_over_by FOREIGN KEY (handed_over_by) REFERENCES staff_account (id),
  ADD CONSTRAINT uq_job_public_token UNIQUE (public_token),
  ADD CONSTRAINT ck_job_state CHECK (state IN ('active', 'cancelled')),
  ADD CONSTRAINT ck_job_handover_plan CHECK (handover_plan IS NULL
    OR handover_plan IN ('collect', 'jt_express', 'lalamove', 'bus', 'other')),
  ADD CONSTRAINT ck_job_handed_over_how CHECK (handed_over_how IS NULL
    OR handed_over_how IN ('sent_out', 'collected'));

-- Jobs made by step 1 get their link now.
UPDATE job
SET public_token = REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', '')
WHERE public_token IS NULL;

ALTER TABLE job MODIFY COLUMN public_token VARCHAR(64) NOT NULL;

-- Each stage records when it was started and finished, and who did it, and
-- has its own target date. Only the next stage can start; a finished stage can
-- be re-opened.
ALTER TABLE job_stage
  ADD COLUMN target_date DATE        NULL AFTER label,
  ADD COLUMN started_at  DATETIME(6) NULL AFTER target_date,
  ADD COLUMN started_by  BIGINT      NULL AFTER started_at,
  ADD COLUMN finished_at DATETIME(6) NULL AFTER started_by,
  ADD COLUMN finished_by BIGINT      NULL AFTER finished_at,
  ADD COLUMN version     BIGINT      NOT NULL DEFAULT 0 AFTER finished_by,
  ADD CONSTRAINT fk_job_stage_started_by  FOREIGN KEY (started_by)  REFERENCES staff_account (id),
  ADD CONSTRAINT fk_job_stage_finished_by FOREIGN KEY (finished_by) REFERENCES staff_account (id);

-- The job's own rows: variant, size, how many, and the name and number for
-- each jersey. Typed in Edit job, not on the quotation. A job with no rows yet
-- shows the quotation's sizes until Edit job saves.
CREATE TABLE job_row (
  id        BIGINT       NOT NULL AUTO_INCREMENT,
  shop_id   BIGINT       NOT NULL,
  job_id    BIGINT       NOT NULL,
  position  INT          NOT NULL,
  variant   VARCHAR(200) NOT NULL,
  size      VARCHAR(40)  NOT NULL,
  quantity  INT          NOT NULL,
  name      VARCHAR(100)     NULL,
  number    VARCHAR(20)      NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_job_row_shop FOREIGN KEY (shop_id) REFERENCES shop (id),
  CONSTRAINT fk_job_row_job  FOREIGN KEY (job_id)  REFERENCES job (id),
  CONSTRAINT uq_job_row_position UNIQUE (job_id, position),
  CONSTRAINT ck_job_row_quantity CHECK (quantity > 0)
) ENGINE=InnoDB;
