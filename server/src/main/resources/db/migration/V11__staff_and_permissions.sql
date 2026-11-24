-- LLL Print - build step 7: Staff and permissions.
-- Boards: canvas-F Settings.html (Staff tab), StaffDashboard.html, StaffJobs.html,
-- AccessDenied.html. Rules: BUILD_PLAN.md.
--
-- The account whose role is 'admin' is the shop's owner: it can do everything
-- and is the only one who manages staff and Settings. Screens call it Owner.
-- Every other account is staff, with a permission grid and "Can see prices".
-- "Admin" and "Staff" are presets that tick the grid; changing any box makes
-- the preset "Custom".

ALTER TABLE staff_account
  ADD COLUMN phone          VARCHAR(40) NULL AFTER email,
  ADD COLUMN preset         VARCHAR(10) NULL AFTER role,
  ADD COLUMN can_see_prices BOOLEAN     NOT NULL DEFAULT FALSE AFTER preset,
  ADD CONSTRAINT ck_staff_account_preset CHECK (preset IS NULL OR preset IN ('admin', 'staff', 'custom'));

UPDATE staff_account SET preset = 'custom' WHERE role = 'staff' AND preset IS NULL;

-- One row per ticked box: page x action. No row, no access.
CREATE TABLE staff_permission (
  id               BIGINT      NOT NULL AUTO_INCREMENT,
  shop_id          BIGINT      NOT NULL,
  staff_account_id BIGINT      NOT NULL,
  page             VARCHAR(20) NOT NULL,
  action           VARCHAR(10) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_staff_permission_shop    FOREIGN KEY (shop_id)          REFERENCES shop (id),
  CONSTRAINT fk_staff_permission_account FOREIGN KEY (staff_account_id) REFERENCES staff_account (id),
  CONSTRAINT uq_staff_permission UNIQUE (staff_account_id, page, action),
  CONSTRAINT ck_staff_permission_page CHECK (page IN ('reminders', 'print_jobs', 'documents', 'customers')),
  CONSTRAINT ck_staff_permission_action CHECK (action IN ('view', 'add', 'edit', 'delete'))
) ENGINE=InnoDB;
