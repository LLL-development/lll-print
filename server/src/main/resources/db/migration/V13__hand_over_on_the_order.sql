-- LLL Print - the delivery address belongs to the order, not the customer.
-- New Quotation chooses how the order is handed over (self collect or a
-- courier) and, with a courier, where it goes. Confirm order copies both to
-- the job. Nothing is dropped: contact.address, quotation.customer_address
-- and job.customer_address stay, but nothing writes or shows them any more.

ALTER TABLE quotation
  ADD COLUMN hand_over        VARCHAR(20)  NULL AFTER source_note,
  ADD COLUMN delivery_address VARCHAR(500) NULL AFTER hand_over;
