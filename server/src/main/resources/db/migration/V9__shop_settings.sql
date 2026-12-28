-- LLL Print - build step 6: Settings (Shop details, Production stages, Pricing rules).
-- Board: canvas-F Settings.html. Rules: BUILD_PLAN.md. Owner only.

-- Shop details: bank details printed under "How to pay" on the invoice, and the
-- terms printed on quotations and invoices. Pricing rules: the deposit % that
-- Confirm order offers first.
ALTER TABLE shop
  ADD COLUMN bank_name           VARCHAR(100)  NULL AFTER colour_disclaimer,
  ADD COLUMN bank_account_name   VARCHAR(200)  NULL AFTER bank_name,
  ADD COLUMN bank_account_number VARCHAR(50)   NULL AFTER bank_account_name,
  ADD COLUMN terms               VARCHAR(2000) NULL AFTER bank_account_number,
  ADD COLUMN deposit_percent     INT       NOT NULL DEFAULT 50 AFTER terms,
  ADD CONSTRAINT ck_shop_deposit_percent CHECK (deposit_percent BETWEEN 0 AND 100);

-- The terms the screens showed until now, one per line.
UPDATE shop SET terms = CONCAT(
  'Custom printed items cannot be returned once production starts.', '\n',
  'Please check all sizes, artwork and quantities before paying.', '\n',
  'Quotations are valid for 30 days from the issue date.')
WHERE terms IS NULL;

-- Add-ons matched per item row by keyword. A price may be below zero (a
-- sleeveless shirt costs less). Kept here for the quotation to use; the
-- server does not price them on a quotation yet.
CREATE TABLE addon_rule (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  shop_id     BIGINT       NOT NULL,
  position    INT          NOT NULL,
  name        VARCHAR(200) NOT NULL,
  price_sen   BIGINT       NOT NULL,
  charged_per VARCHAR(10)  NOT NULL,
  keywords    VARCHAR(500) NOT NULL,                -- comma separated
  look_in     VARCHAR(20)  NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_addon_rule_shop FOREIGN KEY (shop_id) REFERENCES shop (id),
  CONSTRAINT ck_addon_rule_charged_per CHECK (charged_per IN ('piece', 'order')),
  CONSTRAINT ck_addon_rule_look_in CHECK (look_in IN ('any', 'variant', 'size', 'notes', 'material'))
) ENGINE=InnoDB;

CREATE INDEX ix_addon_rule_shop ON addon_rule (shop_id, position);

-- The board's rules, for every shop that already exists.
INSERT INTO addon_rule (shop_id, position, name, price_sen, charged_per, keywords, look_in)
SELECT shop.id, rule.position, rule.name, rule.price_sen, 'piece', rule.keywords, rule.look_in
FROM shop
CROSS JOIN (
  SELECT 1 AS position, 'Long Sleeve' AS name, 400 AS price_sen, 'long sleeve, lengan panjang' AS keywords, 'any' AS look_in
  UNION ALL SELECT 2, 'Mandarin Collar', 300, 'koler mandarin, mandarin collar', 'any'
  UNION ALL SELECT 3, 'Collar', 300, 'koler, collar', 'any'
  UNION ALL SELECT 4, 'V-Neck', 400, 'kolar v, v-neck, v neck', 'any'
  UNION ALL SELECT 5, 'Muslimah', 700, 'muslimah', 'any'
  UNION ALL SELECT 6, 'Sleeveless/Singlet', -200, 'tiada lengan, singlet, sleeveless', 'any'
  UNION ALL SELECT 7, 'Extra Size (4XL-5XL)', 300, '4xl, 5xl', 'size'
  UNION ALL SELECT 8, 'Add Name', 100, 'nama, name', 'notes'
  UNION ALL SELECT 9, 'Add Number', 200, 'nombor, number', 'notes'
) AS rule;
