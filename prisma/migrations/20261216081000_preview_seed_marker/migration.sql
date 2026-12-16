CREATE TABLE "seed_markers" (
  "id" SERIAL NOT NULL,
  "key" TEXT NOT NULL,
  "applied_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "seed_markers_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "seed_markers_key_key" ON "seed_markers"("key");
