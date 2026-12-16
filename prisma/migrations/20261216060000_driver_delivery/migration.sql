ALTER TABLE "delivery_trips" ADD COLUMN "driver_id" INTEGER;
CREATE TABLE "drivers" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "full_name" TEXT NOT NULL,
  "mobile" TEXT NOT NULL,
  "vehicle_plate" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'active',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "drivers_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "delivery_confirmations" (
  "id" SERIAL NOT NULL,
  "order_id" INTEGER NOT NULL,
  "trip_id" INTEGER NOT NULL,
  "driver_id" INTEGER NOT NULL,
  "proof_image_url" TEXT NOT NULL,
  "received_by" TEXT NOT NULL,
  "payment_collected" BOOLEAN NOT NULL DEFAULT false,
  "amount_collected" DOUBLE PRECISION,
  "notes" TEXT,
  "confirmed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "delivery_confirmations_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "activity_logs" (
  "id" SERIAL NOT NULL,
  "actor_user_id" INTEGER NOT NULL,
  "action" TEXT NOT NULL,
  "entity_type" TEXT NOT NULL,
  "entity_id" INTEGER NOT NULL,
  "changes" JSONB NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "drivers_user_id_key" ON "drivers"("user_id");
CREATE UNIQUE INDEX "delivery_confirmations_order_id_key" ON "delivery_confirmations"("order_id");
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "delivery_trips" ADD CONSTRAINT "delivery_trips_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "delivery_confirmations" ADD CONSTRAINT "delivery_confirmations_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "delivery_confirmations" ADD CONSTRAINT "delivery_confirmations_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "delivery_trips"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "delivery_confirmations" ADD CONSTRAINT "delivery_confirmations_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
