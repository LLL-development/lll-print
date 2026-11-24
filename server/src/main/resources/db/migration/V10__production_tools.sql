-- LLL Print - build step 4: Artwork, Job sheet, Assign staff.
-- Boards: canvas-F Artwork.html, JobSheet.html, AssignStaff.html. Rules: BUILD_PLAN.md.

-- Who a stage is given to. "Whole job" gives every stage not yet finished to
-- the same person.
ALTER TABLE job_stage
  ADD COLUMN assigned_to BIGINT NULL AFTER finished_by,
  ADD CONSTRAINT fk_job_stage_assigned_to FOREIGN KEY (assigned_to) REFERENCES staff_account (id);

-- A job's artwork: the mockup picture (shown on the job sheet) and the print
-- file for the printer, up to 20 MB each. Kept in the database with the job,
-- so there is no separate file store to back up.
CREATE TABLE job_file (
  id           BIGINT       NOT NULL AUTO_INCREMENT,
  shop_id      BIGINT       NOT NULL,
  job_id       BIGINT       NOT NULL,
  kind         VARCHAR(10)  NOT NULL,
  file_name    VARCHAR(255) NOT NULL,
  content_type VARCHAR(100) NOT NULL,
  size_bytes   BIGINT       NOT NULL,
  content      LONGBLOB     NOT NULL,
  added_at     DATETIME(6)  NOT NULL,
  added_by     BIGINT       NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_job_file_shop     FOREIGN KEY (shop_id)  REFERENCES shop (id),
  CONSTRAINT fk_job_file_job      FOREIGN KEY (job_id)   REFERENCES job (id),
  CONSTRAINT fk_job_file_added_by FOREIGN KEY (added_by) REFERENCES staff_account (id),
  CONSTRAINT ck_job_file_kind CHECK (kind IN ('mockup', 'print')),
  CONSTRAINT ck_job_file_size CHECK (size_bytes > 0 AND size_bytes <= 20971520)
) ENGINE=InnoDB;

CREATE INDEX ix_job_file_job ON job_file (job_id, kind);
