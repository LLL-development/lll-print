-- LLL Print - the quotation only says Collect at shop or Delivery.
-- The courier (J&T Express, Lalamove, Bus, Other) is chosen at Sent out, so a
-- quotation that named a courier is now simply Delivery. Confirm order copies
-- Delivery to the job, so the job may hold it too; Edit job keeps the couriers.
-- No column is dropped and no job row is changed.

UPDATE quotation
SET hand_over = 'delivery'
WHERE hand_over IN ('jt_express', 'lalamove', 'bus', 'other');

ALTER TABLE job
  DROP CHECK ck_job_handover_plan;

ALTER TABLE job
  ADD CONSTRAINT ck_job_handover_plan CHECK (handover_plan IS NULL
    OR handover_plan IN ('collect', 'delivery', 'jt_express', 'lalamove', 'bus', 'other'));
