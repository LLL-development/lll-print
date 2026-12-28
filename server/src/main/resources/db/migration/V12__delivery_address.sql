-- LLL Print - Hand over "Sent out" needs a delivery address.
-- The customer's address is copied to the job when the order is confirmed
-- (like the name and phone), and is the default for the delivery address.

ALTER TABLE job
  ADD COLUMN customer_address VARCHAR(500) NULL AFTER customer_phone,
  ADD COLUMN delivery_address VARCHAR(500) NULL AFTER tracking_number;

UPDATE job
  JOIN quotation ON quotation.id = job.quotation_id
  JOIN contact ON contact.id = quotation.contact_id
SET job.customer_address = contact.address;
