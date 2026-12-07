-- Landing pages: one picture -> a list of mockup photos; the order-form button gives way
-- to a fixed company-order tile on every landing page.

-- AlterTable
ALTER TABLE "LandingPage" ADD COLUMN     "heroImages" JSONB NOT NULL DEFAULT '[]';

-- Keep each page's existing picture as its first photo.
UPDATE "LandingPage"
SET "heroImages" = jsonb_build_array(jsonb_build_object('url', "heroImageUrl", 'caption', NULL))
WHERE "heroImageUrl" IS NOT NULL;

-- AlterTable
ALTER TABLE "LandingPage" DROP COLUMN "heroImageUrl",
DROP COLUMN "orderFormCta";
