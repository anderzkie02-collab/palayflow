ALTER TABLE "users" ADD COLUMN "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "customers" RENAME COLUMN "name" TO "store_name";
ALTER TABLE "customers" RENAME COLUMN "type" TO "store_type";
ALTER TABLE "customers" RENAME COLUMN "contact" TO "contact_person";
ALTER TABLE "customers" RENAME COLUMN "phone" TO "mobile";
ALTER TABLE "customers" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "customers" ADD COLUMN "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "users" SET "role" = lower("role");
UPDATE "notifications" SET "audience" = lower("audience");
