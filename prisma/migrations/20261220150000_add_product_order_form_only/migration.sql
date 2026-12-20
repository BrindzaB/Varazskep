-- Products sold only through the order form. Additive with a default, so the code
-- running before this deploy keeps working: apply BEFORE deploying the code that reads it.

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "orderFormOnly" BOOLEAN NOT NULL DEFAULT false;
