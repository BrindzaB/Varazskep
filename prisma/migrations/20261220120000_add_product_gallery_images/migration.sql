-- Extra product-page photos for local products. Additive with a default, so the code
-- running before this deploy keeps working: apply BEFORE deploying the code that reads it.

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "galleryImages" TEXT[] DEFAULT ARRAY[]::TEXT[];
