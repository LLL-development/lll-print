-- LLL Print demo data, loaded once into one shop so the screens can be shown.
--
-- What it adds: the canvas-F boards' customers, catalogue (materials, services,
-- collars, sleeves, sizes), production stages, and the sample orders Q-0001,
-- Q-0007, Q-0009, Q-0012, Q-0015, Q-0016 with jobs and invoices INV-0001 to
-- INV-0004 and their payments. Dates are counted from the day it is loaded,
-- so Q-0007 is always 2 days late, Q-0009 due today and Q-0016 due tomorrow.
--
-- Run once, against a shop that has no catalogue yet (PowerShell):
--   & "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe" -u lll_print -p lll_print `
--     -e "SET @shop = 180; SOURCE server/demo/shop-demo-data.sql"
-- It is one transaction and stops at the first error, so a second run fails at
-- the first catalogue row and changes nothing. It removes the shop's empty
-- "New order" drafts first, because Q-0001 is one of the sample numbers.
-- Not a migration: it never runs by itself and never reaches another shop.

START TRANSACTION;

SET @d = CURDATE();
SELECT id INTO @by FROM staff_account WHERE shop_id = @shop AND role = 'admin' AND active ORDER BY id LIMIT 1;

-- An empty draft with no rows (the user's own test) would clash with Q-0001.
DELETE FROM quotation
WHERE shop_id = @shop AND state = 'draft' AND grand_total_sen = 0
  AND id NOT IN (SELECT quotation_id FROM quotation_specification)
  AND id NOT IN (SELECT quotation_id FROM quotation_garment_group)
  AND id NOT IN (SELECT quotation_id FROM quotation_charge);

UPDATE shop SET
  phone   = COALESCE(phone, '012-345 6789'),
  address = COALESCE(address, 'Kuala Terengganu, Terengganu')
WHERE id = @shop;

-- The catalogue -------------------------------------------------------------

INSERT INTO catalogue_option (shop_id, kind, name, standard_price_sen, charged_per, sort_order) VALUES
  (@shop, 'material', 'Microfibre Eyelet', 3700, 'piece', 1),
  (@shop, 'material', 'Honeycomb Dry-Fit', 5400, 'piece', 2),
  (@shop, 'material', 'Interlock Microfibre', 6000, 'piece', 3),
  (@shop, 'material', 'CVC / TC Poly-Cotton', 1200, 'piece', 4),
  (@shop, 'material', 'EYELAT 170gsm', 3200, 'piece', 5),
  (@shop, 'material', 'Canvas tote', 800, 'piece', 6),
  (@shop, 'printing_method', 'Sublimation', 0, 'piece', 1),
  (@shop, 'printing_method', 'DTF', 0, 'piece', 2),
  (@shop, 'printing_method', 'Embroidery', 0, 'piece', 3),
  (@shop, 'printing_method', 'Silkscreen', 0, 'piece', 4),
  (@shop, 'printing_method', 'Heat Press', 0, 'piece', 5),
  (@shop, 'printing_method', 'Custom', 0, 'piece', 6),
  (@shop, 'neck', 'Roundneck', 0, 'piece', 1),
  (@shop, 'neck', 'V-Neck', 0, 'piece', 2),
  (@shop, 'neck', 'Insert Collar', 0, 'piece', 3),
  (@shop, 'neck', 'Polo', 0, 'piece', 4),
  (@shop, 'neck', 'Polo Retro', 0, 'piece', 5),
  (@shop, 'neck', 'Mandarin Hidden Button', 0, 'piece', 6),
  (@shop, 'neck', 'V-Neck Insert', 0, 'piece', 7),
  (@shop, 'neck', 'V-Neck Cross', 0, 'piece', 8),
  (@shop, 'neck', 'NBA Neck', 0, 'piece', 9),
  (@shop, 'neck', 'V-Neck No End', 0, 'piece', 10),
  (@shop, 'sleeve', 'Short sleeve', 0, 'piece', 1),
  (@shop, 'sleeve', 'Long sleeve', 0, 'piece', 2),
  (@shop, 'sleeve', 'Sleeveless', 0, 'piece', 3),
  (@shop, 'size', 'XS', 0, 'piece', 1),
  (@shop, 'size', 'S', 0, 'piece', 2),
  (@shop, 'size', 'M', 0, 'piece', 3),
  (@shop, 'size', 'L', 0, 'piece', 4),
  (@shop, 'size', 'XL', 0, 'piece', 5),
  (@shop, 'size', '2XL', 0, 'piece', 6),
  (@shop, 'size', '3XL', 0, 'piece', 7),
  (@shop, 'size', '4XL', 0, 'piece', 8),
  (@shop, 'size', '5XL', 0, 'piece', 9),
  (@shop, 'size', 'Kids 2', 0, 'piece', 10),
  (@shop, 'size', 'Kids 4', 0, 'piece', 11),
  (@shop, 'size', 'Kids 6', 0, 'piece', 12),
  (@shop, 'size', 'Kids 8', 0, 'piece', 13),
  (@shop, 'size', 'Kids 10', 0, 'piece', 14),
  (@shop, 'size', 'Kids 12', 0, 'piece', 15);

INSERT INTO production_step (shop_id, printing_method, position, label) VALUES
  (@shop, 'Sublimation', 1, 'Printing'), (@shop, 'Sublimation', 2, 'Sewing'), (@shop, 'Sublimation', 3, 'Packing'),
  (@shop, 'DTF', 1, 'Printing'), (@shop, 'DTF', 2, 'Pressing'), (@shop, 'DTF', 3, 'Packing'),
  (@shop, 'Embroidery', 1, 'Digitizing'), (@shop, 'Embroidery', 2, 'Embroidery'), (@shop, 'Embroidery', 3, 'Packing'),
  (@shop, 'Silkscreen', 1, 'Screen prep'), (@shop, 'Silkscreen', 2, 'Printing'), (@shop, 'Silkscreen', 3, 'Curing'),
  (@shop, 'Silkscreen', 4, 'Packing'),
  (@shop, 'Heat Press', 1, 'Cutting'), (@shop, 'Heat Press', 2, 'Pressing'), (@shop, 'Heat Press', 3, 'Packing'),
  (@shop, 'Custom', 1, 'Production'), (@shop, 'Custom', 2, 'Packing');

-- Customers (canvas-F Contacts.html) ------------------------------------------

INSERT INTO contact (shop_id, name, phone, email) VALUES (@shop, 'Cikgu Rahim', '012-345 6789', NULL);
SET @c_rahim = LAST_INSERT_ID();
INSERT INTO contact (shop_id, name, phone, email) VALUES (@shop, 'Pn. Aminah', '011-2345 0098', NULL);
SET @c_aminah = LAST_INSERT_ID();
INSERT INTO contact (shop_id, name, phone, email) VALUES (@shop, 'En. Faizal', '017-640 2219', 'faizal@alamjaya.com.my');
SET @c_faizal = LAST_INSERT_ID();
INSERT INTO contact (shop_id, name, phone, email) VALUES (@shop, 'Coach Hafiz', '019-355 7802', NULL);
SET @c_hafiz = LAST_INSERT_ID();
INSERT INTO contact (shop_id, name, phone, email) VALUES (@shop, 'Pn. Rosnah', '013-902 1176', NULL);
SET @c_rosnah = LAST_INSERT_ID();
INSERT INTO contact (shop_id, name, phone, email) VALUES (@shop, 'Mei Ling', '016-228 4410', NULL);
SET @c_meiling = LAST_INSERT_ID();

-- Option ids, so each quotation shows what was chosen.
SELECT id INTO @o_round  FROM catalogue_option WHERE shop_id = @shop AND kind = 'neck' AND name = 'Roundneck';
SELECT id INTO @o_polo   FROM catalogue_option WHERE shop_id = @shop AND kind = 'neck' AND name = 'Polo';
SELECT id INTO @o_short  FROM catalogue_option WHERE shop_id = @shop AND kind = 'sleeve' AND name = 'Short sleeve';
SELECT id INTO @o_long   FROM catalogue_option WHERE shop_id = @shop AND kind = 'sleeve' AND name = 'Long sleeve';
SELECT id INTO @o_s      FROM catalogue_option WHERE shop_id = @shop AND kind = 'size' AND name = 'S';
SELECT id INTO @o_m      FROM catalogue_option WHERE shop_id = @shop AND kind = 'size' AND name = 'M';
SELECT id INTO @o_l      FROM catalogue_option WHERE shop_id = @shop AND kind = 'size' AND name = 'L';
SELECT id INTO @o_xl     FROM catalogue_option WHERE shop_id = @shop AND kind = 'size' AND name = 'XL';
SELECT id INTO @o_subli  FROM catalogue_option WHERE shop_id = @shop AND kind = 'printing_method' AND name = 'Sublimation';
SELECT id INTO @o_dtf    FROM catalogue_option WHERE shop_id = @shop AND kind = 'printing_method' AND name = 'DTF';
SELECT id INTO @o_embro  FROM catalogue_option WHERE shop_id = @shop AND kind = 'printing_method' AND name = 'Embroidery';
SELECT id INTO @o_micro  FROM catalogue_option WHERE shop_id = @shop AND kind = 'material' AND name = 'Microfibre Eyelet';
SELECT id INTO @o_honey  FROM catalogue_option WHERE shop_id = @shop AND kind = 'material' AND name = 'Honeycomb Dry-Fit';
SELECT id INTO @o_inter  FROM catalogue_option WHERE shop_id = @shop AND kind = 'material' AND name = 'Interlock Microfibre';
SELECT id INTO @o_cvc    FROM catalogue_option WHERE shop_id = @shop AND kind = 'material' AND name = 'CVC / TC Poly-Cotton';
SELECT id INTO @o_eyelat FROM catalogue_option WHERE shop_id = @shop AND kind = 'material' AND name = 'EYELAT 170gsm';
SELECT id INTO @o_tote   FROM catalogue_option WHERE shop_id = @shop AND kind = 'material' AND name = 'Canvas tote';

-- A random link, the same shape the server makes.
-- REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', '')

-- Q-0001 Cikgu Rahim, KEM PENGAKAP: sent, its validity date has passed. RM 1,814.00
INSERT INTO quotation (shop_id, number, state, job_title, contact_id, customer_name, customer_phone,
  valid_until, price_per_piece_sen, item_subtotal_sen, grand_total_sen, public_token, sent_at, version)
VALUES (@shop, 'Q-0001', 'sent', 'KEM PENGAKAP', @c_rahim, 'Cikgu Rahim', '012-345 6789',
  @d - INTERVAL 8 DAY, 3200, 181400, 181400,
  REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''),
  TIMESTAMP(@d - INTERVAL 49 DAY, '10:00:00'), 2);
SET @q = LAST_INSERT_ID();
INSERT INTO quotation_specification (shop_id, quotation_id, kind, catalogue_option_id, name, price_sen, charged_per, sort_order) VALUES
  (@shop, @q, 'material', @o_eyelat, 'EYELAT 170gsm', 3200, 'piece', 0),
  (@shop, @q, 'printing_method', @o_subli, 'Sublimation', 0, 'piece', 1);
INSERT INTO quotation_garment_group (shop_id, quotation_id, neck_option_id, neck_name, neck_price_sen, neck_charged_per,
  sleeve_option_id, sleeve_name, sleeve_price_sen, sleeve_charged_per, sort_order)
VALUES (@shop, @q, @o_round, 'Roundneck', 0, 'piece', @o_long, 'Long sleeve', 0, 'piece', 0);
SET @g = LAST_INSERT_ID();
INSERT INTO quotation_size (shop_id, quotation_garment_group_id, catalogue_option_id, name, price_sen, charged_per, quantity, sort_order) VALUES
  (@shop, @g, @o_s, 'S', 0, 'piece', 3, 0), (@shop, @g, @o_m, 'M', 0, 'piece', 4, 1),
  (@shop, @g, @o_l, 'L', 0, 'piece', 2, 2), (@shop, @g, @o_xl, 'XL', 0, 'piece', 1, 3);
INSERT INTO quotation_garment_group (shop_id, quotation_id, neck_option_id, neck_name, neck_price_sen, neck_charged_per,
  sleeve_option_id, sleeve_name, sleeve_price_sen, sleeve_charged_per, sort_order)
VALUES (@shop, @q, @o_round, 'Roundneck', 0, 'piece', @o_short, 'Short sleeve', 0, 'piece', 1);
SET @g = LAST_INSERT_ID();
INSERT INTO quotation_size (shop_id, quotation_garment_group_id, catalogue_option_id, name, price_sen, charged_per, quantity, sort_order) VALUES
  (@shop, @g, @o_s, 'S', 0, 'piece', 10, 0), (@shop, @g, @o_m, 'M', 0, 'piece', 20, 1),
  (@shop, @g, @o_l, 'L', 0, 'piece', 10, 2), (@shop, @g, @o_xl, 'XL', 0, 'piece', 5, 3);
INSERT INTO quotation_charge (shop_id, quotation_id, name, amount_sen, charged_per, sort_order)
VALUES (@shop, @q, 'Design / setup fee', 5400, 'order', 0);

-- Q-0015 Mei Ling, TOTE BAG KEDAI KOPI 88: sent, ready to confirm. RM 640.00
INSERT INTO quotation (shop_id, number, state, job_title, contact_id, customer_name, customer_phone,
  valid_until, price_per_piece_sen, item_subtotal_sen, grand_total_sen, public_token, sent_at, version)
VALUES (@shop, 'Q-0015', 'sent', 'TOTE BAG KEDAI KOPI 88', @c_meiling, 'Mei Ling', '016-228 4410',
  @d + INTERVAL 28 DAY, 800, 64000, 64000,
  REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''),
  TIMESTAMP(@d - INTERVAL 2 DAY, '15:00:00'), 2);
SET @q = LAST_INSERT_ID();
INSERT INTO quotation_specification (shop_id, quotation_id, kind, catalogue_option_id, name, price_sen, charged_per, sort_order) VALUES
  (@shop, @q, 'material', @o_tote, 'Canvas tote', 800, 'piece', 0),
  (@shop, @q, 'printing_method', @o_dtf, 'DTF', 0, 'piece', 1);
INSERT INTO quotation_garment_group (shop_id, quotation_id, sort_order) VALUES (@shop, @q, 0);
SET @g = LAST_INSERT_ID();
INSERT INTO quotation_size (shop_id, quotation_garment_group_id, catalogue_option_id, name, price_sen, charged_per, quantity, sort_order)
VALUES (@shop, @g, NULL, 'One size', 0, 'piece', 80, 0);

-- The four confirmed orders. Each one: quotation, job (its stages copied),
-- job rows, invoice, payments. The deposit is recorded at the confirm moment.

-- Q-0007 Pn. Aminah: Sublimation, 60 pcs, RM 2,450.00. Sewing now, 2 days late.
SET @confirmed = TIMESTAMP(@d - INTERVAL 27 DAY, '10:00:00');
INSERT INTO quotation (shop_id, number, state, job_title, contact_id, customer_name, customer_phone,
  valid_until, price_per_piece_sen, item_subtotal_sen, grand_total_sen, public_token, sent_at, agreed_at, version)
VALUES (@shop, 'Q-0007', 'converted', 'JERSI HARI SUKAN SK BUKIT TUNGGAL', @c_aminah, 'Pn. Aminah', '011-2345 0098',
  @d, 3700, 245000, 245000,
  REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''),
  TIMESTAMP(@d - INTERVAL 30 DAY, '10:00:00'), @confirmed, 3);
SET @q = LAST_INSERT_ID();
INSERT INTO quotation_specification (shop_id, quotation_id, kind, catalogue_option_id, name, price_sen, charged_per, sort_order) VALUES
  (@shop, @q, 'material', @o_micro, 'Microfibre Eyelet', 3700, 'piece', 0),
  (@shop, @q, 'printing_method', @o_subli, 'Sublimation', 0, 'piece', 1);
INSERT INTO quotation_garment_group (shop_id, quotation_id, neck_option_id, neck_name, neck_price_sen, neck_charged_per,
  sleeve_option_id, sleeve_name, sleeve_price_sen, sleeve_charged_per, sort_order)
VALUES (@shop, @q, @o_round, 'Roundneck', 0, 'piece', @o_short, 'Short sleeve', 0, 'piece', 0);
SET @g = LAST_INSERT_ID();
INSERT INTO quotation_size (shop_id, quotation_garment_group_id, catalogue_option_id, name, price_sen, charged_per, quantity, sort_order) VALUES
  (@shop, @g, @o_s, 'S', 0, 'piece', 2, 0), (@shop, @g, @o_m, 'M', 0, 'piece', 57, 1),
  (@shop, @g, @o_xl, 'XL', 0, 'piece', 1, 2);
INSERT INTO quotation_charge (shop_id, quotation_id, name, amount_sen, charged_per, sort_order) VALUES
  (@shop, @q, 'Add Name', 100, 'piece', 0), (@shop, @q, 'Add Number', 200, 'piece', 1),
  (@shop, @q, 'Design / setup fee', 5000, 'order', 2);
INSERT INTO job (shop_id, quotation_id, number, job_title, customer_name, customer_phone, due_date, notes,
  public_token, handover_plan, confirmed_at, confirmed_by, version)
VALUES (@shop, @q, 'Q-0007', 'JERSI HARI SUKAN SK BUKIT TUNGGAL', 'Pn. Aminah', '011-2345 0098', @d - INTERVAL 2 DAY,
  'Name on back, 8 cm high', REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''),
  'collect', @confirmed, @by, 3);
SET @j = LAST_INSERT_ID();
INSERT INTO job_stage (shop_id, job_id, position, label, target_date, started_at, started_by, finished_at, finished_by) VALUES
  (@shop, @j, 1, 'Printing', @d - INTERVAL 3 DAY, TIMESTAMP(@d - INTERVAL 3 DAY, '09:10:00'), @by, TIMESTAMP(@d - INTERVAL 3 DAY, '16:30:00'), @by),
  (@shop, @j, 2, 'Sewing',   @d - INTERVAL 2 DAY, TIMESTAMP(@d - INTERVAL 2 DAY, '10:00:00'), @by, NULL, NULL),
  (@shop, @j, 3, 'Packing',  @d - INTERVAL 2 DAY, NULL, NULL, NULL, NULL);
INSERT INTO job_row (shop_id, job_id, position, variant, size, quantity, name, number) VALUES
  (@shop, @j, 1, 'Roundneck Short Sleeve', 'S', 1, 'AIMAN', '7'),
  (@shop, @j, 2, 'Roundneck Short Sleeve', 'S', 1, 'HAZIQ', '11'),
  (@shop, @j, 3, 'Roundneck Short Sleeve', 'M', 1, 'DANIAL', '3'),
  (@shop, @j, 4, 'Roundneck Short Sleeve', 'XL', 1, 'CIKGU ROSLI', '1'),
  (@shop, @j, 5, 'Roundneck Short Sleeve', 'M', 56, NULL, NULL);
INSERT INTO invoice (shop_id, job_id, number, issued_on, grand_total_sen, public_token)
VALUES (@shop, @j, 'INV-0001', DATE(@confirmed), 245000, REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''));
SET @i = LAST_INSERT_ID();
INSERT INTO payment (shop_id, invoice_id, amount_sen, method, paid_on, recorded_at, recorded_by)
VALUES (@shop, @i, 122500, 'bank_transfer', DATE(@confirmed), @confirmed, @by);

-- Q-0009 En. Faizal: Embroidery and Sublimation, 35 pcs, RM 1,890.00. Ready, due today, unpaid.
SET @confirmed = TIMESTAMP(@d - INTERVAL 20 DAY, '11:30:00');
INSERT INTO quotation (shop_id, number, state, job_title, contact_id, customer_name, customer_phone, customer_email,
  valid_until, price_per_piece_sen, item_subtotal_sen, grand_total_sen, public_token, sent_at, agreed_at, version)
VALUES (@shop, 'Q-0009', 'converted', 'BAJU KORPORAT ALAM JAYA', @c_faizal, 'En. Faizal', '017-640 2219',
  'faizal@alamjaya.com.my', @d + INTERVAL 6 DAY, 5400, 189000, 189000,
  REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''),
  TIMESTAMP(@d - INTERVAL 24 DAY, '10:00:00'), @confirmed, 3);
SET @q = LAST_INSERT_ID();
INSERT INTO quotation_specification (shop_id, quotation_id, kind, catalogue_option_id, name, price_sen, charged_per, sort_order) VALUES
  (@shop, @q, 'material', @o_honey, 'Honeycomb Dry-Fit', 5400, 'piece', 0),
  (@shop, @q, 'printing_method', @o_embro, 'Embroidery', 0, 'piece', 1),
  (@shop, @q, 'printing_method', @o_subli, 'Sublimation', 0, 'piece', 2);
INSERT INTO quotation_garment_group (shop_id, quotation_id, neck_option_id, neck_name, neck_price_sen, neck_charged_per,
  sleeve_option_id, sleeve_name, sleeve_price_sen, sleeve_charged_per, sort_order)
VALUES (@shop, @q, @o_polo, 'Polo', 0, 'piece', @o_short, 'Short sleeve', 0, 'piece', 0);
SET @g = LAST_INSERT_ID();
INSERT INTO quotation_size (shop_id, quotation_garment_group_id, catalogue_option_id, name, price_sen, charged_per, quantity, sort_order) VALUES
  (@shop, @g, @o_m, 'M', 0, 'piece', 15, 0), (@shop, @g, @o_l, 'L', 0, 'piece', 20, 1);
INSERT INTO job (shop_id, quotation_id, number, job_title, customer_name, customer_phone, due_date,
  public_token, handover_plan, confirmed_at, confirmed_by, version)
VALUES (@shop, @q, 'Q-0009', 'BAJU KORPORAT ALAM JAYA', 'En. Faizal', '017-640 2219', @d,
  REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''), 'collect', @confirmed, @by, 6);
SET @j = LAST_INSERT_ID();
INSERT INTO job_stage (shop_id, job_id, position, label, target_date, started_at, started_by, finished_at, finished_by) VALUES
  (@shop, @j, 1, 'Digitizing', @d - INTERVAL 4 DAY, TIMESTAMP(@d - INTERVAL 5 DAY, '09:00:00'), @by, TIMESTAMP(@d - INTERVAL 4 DAY, '17:00:00'), @by),
  (@shop, @j, 2, 'Embroidery', @d - INTERVAL 2 DAY, TIMESTAMP(@d - INTERVAL 3 DAY, '09:30:00'), @by, TIMESTAMP(@d - INTERVAL 2 DAY, '15:00:00'), @by),
  (@shop, @j, 3, 'Packing',    @d - INTERVAL 1 DAY, TIMESTAMP(@d - INTERVAL 1 DAY, '10:00:00'), @by, TIMESTAMP(@d - INTERVAL 1 DAY, '11:15:00'), @by);
INSERT INTO invoice (shop_id, job_id, number, issued_on, grand_total_sen, public_token)
VALUES (@shop, @j, 'INV-0002', DATE(@confirmed), 189000, REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''));

-- Q-0012 Coach Hafiz: Sublimation, 18 pcs, RM 1,120.00. Collected today, paid.
SET @confirmed = TIMESTAMP(@d - INTERVAL 19 DAY, '09:00:00');
INSERT INTO quotation (shop_id, number, state, job_title, contact_id, customer_name, customer_phone,
  valid_until, price_per_piece_sen, item_subtotal_sen, grand_total_sen, public_token, sent_at, agreed_at, version)
VALUES (@shop, 'Q-0012', 'converted', 'JERSI FUTSAL MUSIM 2026', @c_hafiz, 'Coach Hafiz', '019-355 7802',
  @d + INTERVAL 9 DAY, 6000, 112000, 112000,
  REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''),
  TIMESTAMP(@d - INTERVAL 21 DAY, '10:00:00'), @confirmed, 3);
SET @q = LAST_INSERT_ID();
INSERT INTO quotation_specification (shop_id, quotation_id, kind, catalogue_option_id, name, price_sen, charged_per, sort_order) VALUES
  (@shop, @q, 'material', @o_inter, 'Interlock Microfibre', 6000, 'piece', 0),
  (@shop, @q, 'printing_method', @o_subli, 'Sublimation', 0, 'piece', 1);
INSERT INTO quotation_garment_group (shop_id, quotation_id, neck_option_id, neck_name, neck_price_sen, neck_charged_per,
  sleeve_option_id, sleeve_name, sleeve_price_sen, sleeve_charged_per, sort_order)
VALUES (@shop, @q, @o_round, 'Roundneck', 0, 'piece', @o_short, 'Short sleeve', 0, 'piece', 0);
SET @g = LAST_INSERT_ID();
INSERT INTO quotation_size (shop_id, quotation_garment_group_id, catalogue_option_id, name, price_sen, charged_per, quantity, sort_order) VALUES
  (@shop, @g, @o_m, 'M', 0, 'piece', 9, 0), (@shop, @g, @o_l, 'L', 0, 'piece', 9, 1);
INSERT INTO quotation_charge (shop_id, quotation_id, name, amount_sen, charged_per, sort_order)
VALUES (@shop, @q, 'Design / setup fee', 4000, 'order', 0);
INSERT INTO job (shop_id, quotation_id, number, job_title, customer_name, customer_phone, due_date,
  public_token, handover_plan, handed_over_how, handed_over_at, handed_over_by, confirmed_at, confirmed_by, version)
VALUES (@shop, @q, 'Q-0012', 'JERSI FUTSAL MUSIM 2026', 'Coach Hafiz', '019-355 7802', @d - INTERVAL 13 DAY,
  REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''), 'collect', 'collected',
  TIMESTAMP(@d, '11:00:00'), @by, @confirmed, @by, 8);
SET @j = LAST_INSERT_ID();
INSERT INTO job_stage (shop_id, job_id, position, label, target_date, started_at, started_by, finished_at, finished_by) VALUES
  (@shop, @j, 1, 'Printing', @d - INTERVAL 16 DAY, TIMESTAMP(@d - INTERVAL 17 DAY, '09:00:00'), @by, TIMESTAMP(@d - INTERVAL 16 DAY, '16:00:00'), @by),
  (@shop, @j, 2, 'Sewing',   @d - INTERVAL 14 DAY, TIMESTAMP(@d - INTERVAL 15 DAY, '09:00:00'), @by, TIMESTAMP(@d - INTERVAL 14 DAY, '17:00:00'), @by),
  (@shop, @j, 3, 'Packing',  @d - INTERVAL 13 DAY, TIMESTAMP(@d - INTERVAL 13 DAY, '09:00:00'), @by, TIMESTAMP(@d - INTERVAL 13 DAY, '10:00:00'), @by);
INSERT INTO invoice (shop_id, job_id, number, issued_on, grand_total_sen, public_token)
VALUES (@shop, @j, 'INV-0003', DATE(@confirmed), 112000, REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''));
SET @i = LAST_INSERT_ID();
INSERT INTO payment (shop_id, invoice_id, amount_sen, method, paid_on, recorded_at, recorded_by) VALUES
  (@shop, @i, 56000, 'cash', DATE(@confirmed), @confirmed, @by),
  (@shop, @i, 56000, 'cash', @d - INTERVAL 13 DAY, TIMESTAMP(@d - INTERVAL 13 DAY, '12:00:00'), @by);

-- Q-0016 Pn. Rosnah: DTF, 80 pcs, RM 960.00. Ready to go out by J&T, due tomorrow, paid.
SET @confirmed = TIMESTAMP(@d - INTERVAL 7 DAY, '14:00:00');
INSERT INTO quotation (shop_id, number, state, job_title, contact_id, customer_name, customer_phone,
  valid_until, price_per_piece_sen, item_subtotal_sen, grand_total_sen, public_token, sent_at, agreed_at, version)
VALUES (@shop, 'Q-0016', 'converted', 'BAJU MAJLIS TAHUNAN KOPERASI', @c_rosnah, 'Pn. Rosnah', '013-902 1176',
  @d + INTERVAL 21 DAY, 1200, 96000, 96000,
  REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''),
  TIMESTAMP(@d - INTERVAL 9 DAY, '10:00:00'), @confirmed, 3);
SET @q = LAST_INSERT_ID();
INSERT INTO quotation_specification (shop_id, quotation_id, kind, catalogue_option_id, name, price_sen, charged_per, sort_order) VALUES
  (@shop, @q, 'material', @o_cvc, 'CVC / TC Poly-Cotton', 1200, 'piece', 0),
  (@shop, @q, 'printing_method', @o_dtf, 'DTF', 0, 'piece', 1);
INSERT INTO quotation_garment_group (shop_id, quotation_id, neck_option_id, neck_name, neck_price_sen, neck_charged_per,
  sleeve_option_id, sleeve_name, sleeve_price_sen, sleeve_charged_per, sort_order)
VALUES (@shop, @q, @o_round, 'Roundneck', 0, 'piece', @o_short, 'Short sleeve', 0, 'piece', 0);
SET @g = LAST_INSERT_ID();
INSERT INTO quotation_size (shop_id, quotation_garment_group_id, catalogue_option_id, name, price_sen, charged_per, quantity, sort_order) VALUES
  (@shop, @g, @o_m, 'M', 0, 'piece', 30, 0), (@shop, @g, @o_l, 'L', 0, 'piece', 30, 1),
  (@shop, @g, @o_xl, 'XL', 0, 'piece', 20, 2);
INSERT INTO job (shop_id, quotation_id, number, job_title, customer_name, customer_phone, due_date,
  public_token, handover_plan, confirmed_at, confirmed_by, version)
VALUES (@shop, @q, 'Q-0016', 'BAJU MAJLIS TAHUNAN KOPERASI', 'Pn. Rosnah', '013-902 1176', @d + INTERVAL 1 DAY,
  REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''), 'jt_express', @confirmed, @by, 6);
SET @j = LAST_INSERT_ID();
INSERT INTO job_stage (shop_id, job_id, position, label, target_date, started_at, started_by, finished_at, finished_by) VALUES
  (@shop, @j, 1, 'Printing', @d - INTERVAL 2 DAY, TIMESTAMP(@d - INTERVAL 3 DAY, '09:00:00'), @by, TIMESTAMP(@d - INTERVAL 2 DAY, '12:40:00'), @by),
  (@shop, @j, 2, 'Pressing', @d - INTERVAL 1 DAY, TIMESTAMP(@d - INTERVAL 2 DAY, '14:00:00'), @by, TIMESTAMP(@d - INTERVAL 1 DAY, '10:20:00'), @by),
  (@shop, @j, 3, 'Packing',  @d,                  TIMESTAMP(@d, '09:00:00'), @by, TIMESTAMP(@d, '10:05:00'), @by);
INSERT INTO invoice (shop_id, job_id, number, issued_on, grand_total_sen, public_token)
VALUES (@shop, @j, 'INV-0004', DATE(@confirmed), 96000, REPLACE(REPLACE(REPLACE(TO_BASE64(RANDOM_BYTES(32)), '+', '-'), '/', '_'), '=', ''));
SET @i = LAST_INSERT_ID();
INSERT INTO payment (shop_id, invoice_id, amount_sen, method, paid_on, recorded_at, recorded_by) VALUES
  (@shop, @i, 48000, 'duitnow', DATE(@confirmed), @confirmed, @by),
  (@shop, @i, 48000, 'bank_transfer', @d - INTERVAL 3 DAY, TIMESTAMP(@d - INTERVAL 3 DAY, '16:00:00'), @by);

-- The next new quotation is Q-0017 and the next invoice INV-0005, as on the boards.
INSERT INTO document_number (shop_id, kind, last_number) VALUES (@shop, 'quotation', 16), (@shop, 'invoice', 4)
ON DUPLICATE KEY UPDATE last_number = GREATEST(last_number, VALUES(last_number));

COMMIT;
