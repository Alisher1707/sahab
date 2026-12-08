-- Chegirmani o'chirmasdan vaqtincha to'xtatish (prod is_active)
ALTER TABLE discounts ADD COLUMN is_active boolean NOT NULL DEFAULT true;
