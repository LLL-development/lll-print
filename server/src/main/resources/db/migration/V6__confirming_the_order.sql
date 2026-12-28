-- LLL Print - build step 1: Confirm order makes the job and the invoice.
-- The customer agrees on WhatsApp, and the shop presses Confirm order. That one
-- press records the deposit, sets the due date, and makes the job, its stages,
-- the invoice and the first payment, all in one transaction.
-- Board: canvas-F ConfirmOrder.html. Rules: BUILD_PLAN.md, step 1.

-- The job keeps the quotation's own number. One order is one Q-xxxx across the
-- quotation, the job and the reminders.
CREATE TABLE job (
  id                 BIGINT       NOT NULL AUTO_INCREMENT,
  shop_id            BIGINT       NOT NULL,
  quotation_id       BIGINT       NOT NULL,
  number             VARCHAR(20)  NOT NULL,            -- Q-0015, the same as the quotation
  job_title          VARCHAR(200) NOT NULL,
  -- The customer as the quotation named them, copied so the job reads the same
  -- even if the customer's details are corrected later.
  customer_name      VARCHAR(200)     NULL,
  customer_phone     VARCHAR(40)      NULL,
  due_date           DATE         NOT NULL,
  notes              VARCHAR(2000)    NULL,
  confirmed_at       DATETIME(6)  NOT NULL,
  confirmed_by       BIGINT       NOT NULL,
  created_at         DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at         DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  version            BIGINT       NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  CONSTRAINT fk_job_shop         FOREIGN KEY (shop_id)      REFERENCES shop (id),
  CONSTRAINT fk_job_quotation    FOREIGN KEY (quotation_id) REFERENCES quotation (id),
  CONSTRAINT fk_job_confirmed_by FOREIGN KEY (confirmed_by) REFERENCES staff_account (id),
  -- A quotation is confirmed once. A second press cannot make a second job.
  CONSTRAINT uq_job_quotation UNIQUE (quotation_id),
  CONSTRAINT uq_job_number UNIQUE (shop_id, number)
) ENGINE=InnoDB;

CREATE INDEX ix_job_due ON job (shop_id, due_date);

-- The job's stages, COPIED from the shop's production steps for the printing
-- method when the job is made. Changing the steps later does not change an old
-- job. Starting, finishing and target dates come with Print Jobs (step 2).
CREATE TABLE job_stage (
  id         BIGINT       NOT NULL AUTO_INCREMENT,
  shop_id    BIGINT       NOT NULL,
  job_id     BIGINT       NOT NULL,
  position   INT          NOT NULL,
  label      VARCHAR(200) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_job_stage_shop FOREIGN KEY (shop_id) REFERENCES shop (id),
  CONSTRAINT fk_job_stage_job  FOREIGN KEY (job_id)  REFERENCES job (id),
  CONSTRAINT uq_job_stage_position UNIQUE (job_id, position),
  CONSTRAINT ck_job_stage_position CHECK (position > 0)
) ENGINE=InnoDB;

-- The invoice has its own number, INV-0001, from the same numbering table the
-- quotation uses (kind 'invoice' is already allowed there). The total is copied
-- from the quotation, because a sent quotation is frozen.
-- Whether it is unpaid, part paid or paid is worked out from its payments, so
-- it can never disagree with them.
CREATE TABLE invoice (
  id              BIGINT       NOT NULL AUTO_INCREMENT,
  shop_id         BIGINT       NOT NULL,
  job_id          BIGINT       NOT NULL,
  number          VARCHAR(20)  NOT NULL,             -- INV-0001
  issued_on       DATE         NOT NULL,
  grand_total_sen BIGINT       NOT NULL,
  created_at      DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at      DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  version         BIGINT       NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  CONSTRAINT fk_invoice_shop FOREIGN KEY (shop_id) REFERENCES shop (id),
  CONSTRAINT fk_invoice_job  FOREIGN KEY (job_id)  REFERENCES job (id),
  CONSTRAINT uq_invoice_job UNIQUE (job_id),
  CONSTRAINT uq_invoice_number UNIQUE (shop_id, number),
  CONSTRAINT ck_invoice_total CHECK (grand_total_sen >= 0)
) ENGINE=InnoDB;

CREATE INDEX ix_invoice_issued ON invoice (shop_id, issued_on);

-- Money received against an invoice. Any amount, kept as a list. The deposit
-- taken on Confirm order is the first one; a deposit of RM 0 writes no row.
CREATE TABLE payment (
  id          BIGINT      NOT NULL AUTO_INCREMENT,
  shop_id     BIGINT      NOT NULL,
  invoice_id  BIGINT      NOT NULL,
  amount_sen  BIGINT      NOT NULL,
  method      VARCHAR(20) NOT NULL,
  paid_on     DATE        NOT NULL,
  recorded_at DATETIME(6) NOT NULL,
  recorded_by BIGINT      NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_payment_shop        FOREIGN KEY (shop_id)     REFERENCES shop (id),
  CONSTRAINT fk_payment_invoice     FOREIGN KEY (invoice_id)  REFERENCES invoice (id),
  CONSTRAINT fk_payment_recorded_by FOREIGN KEY (recorded_by) REFERENCES staff_account (id),
  CONSTRAINT ck_payment_amount CHECK (amount_sen > 0),
  CONSTRAINT ck_payment_method CHECK (method IN ('bank_transfer', 'duitnow', 'cash'))
) ENGINE=InnoDB;

CREATE INDEX ix_payment_invoice ON payment (invoice_id, paid_on);
