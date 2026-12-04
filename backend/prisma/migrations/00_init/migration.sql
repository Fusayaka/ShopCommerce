-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "item_size" AS ENUM ('S', 'M', 'L', 'XL', 'XXL');

-- CreateEnum
CREATE TYPE "color" AS ENUM ('Red', 'Green', 'Blue');

-- CreateEnum
CREATE TYPE "order_status" AS ENUM ('pending', 'processing', 'delivered', 'cancelled', 'shipping', 'redelivery');

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('admin', 'customer', 'manager');

-- CreateEnum
CREATE TYPE "payment_method" AS ENUM ('delivery', 'bank', 'card');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "email" VARCHAR(50) NOT NULL,
    "avatar" VARCHAR(255),
    "contact" VARCHAR(20),
    "address" VARCHAR(255),
    "description" TEXT,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "password" VARCHAR(255) NOT NULL,
    "role" "user_role" NOT NULL DEFAULT 'customer',

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "token_hash" VARCHAR(64) NOT NULL,
    "user_id" INTEGER NOT NULL,
    "expires_at" TIMESTAMP(6) NOT NULL,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("token_hash")
);

-- CreateTable
CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "title" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "rating" DECIMAL(2,1) DEFAULT 0,
    "num_reviews" INTEGER NOT NULL DEFAULT 0,
    "image" VARCHAR(255),
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "price" DECIMAL(10,2) NOT NULL DEFAULT 0,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_stocks" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "size" "item_size" NOT NULL,
    "color" "color" NOT NULL,
    "original_price" DECIMAL(10,2) NOT NULL,
    "promotion_price" DECIMAL(10,2),
    "stock" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_stocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comments" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carts" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "carts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cart_items" (
    "id" SERIAL NOT NULL,
    "cart_id" INTEGER NOT NULL,
    "stock_id" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cart_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "status" "order_status" NOT NULL DEFAULT 'pending',
    "subtotal" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "discount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "delivery_fee" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(10,2) GENERATED ALWAYS AS ("subtotal" - "discount" + "delivery_fee") STORED,
    "promo_code" VARCHAR(20),
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "payment_method" "payment_method",
    "contact" VARCHAR(20),
    "address" VARCHAR(255),

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "redelivery_orders" (
    "id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "address" VARCHAR(255),
    "contact" VARCHAR(20),
    "total" DECIMAL,
    "status" "order_status" NOT NULL DEFAULT 'redelivery',
    "payment_method" "payment_method" DEFAULT 'delivery',
    "note" VARCHAR(255),
    "reason" VARCHAR(100),
    "created_by" INTEGER NOT NULL,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "redelivery_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "stock_id" INTEGER,
    "title" VARCHAR(100) NOT NULL,
    "image" VARCHAR(255),
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "price_at_purchase" DECIMAL(10,2) NOT NULL,
    "total_price" DECIMAL(10,2) GENERATED ALWAYS AS ("price_at_purchase" * "quantity") STORED,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promo_codes" (
    "code" VARCHAR(50) NOT NULL,
    "discount_num" DECIMAL(10,2),
    "discount_per" INTEGER,
    "max_discount_num" DECIMAL(10,2),
    "min_to_apply" INTEGER,
    "expired_at" DATE,

    CONSTRAINT "promo_codes_pkey" PRIMARY KEY ("code")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_user_id" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_stocks_product_id_size_color_key" ON "product_stocks"("product_id", "size", "color");

-- CreateIndex
CREATE UNIQUE INDEX "carts_user_id_key" ON "carts"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "cart_items_cart_id_stock_id_key" ON "cart_items"("cart_id", "stock_id");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "product_stocks" ADD CONSTRAINT "product_stocks_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "carts" ADD CONSTRAINT "carts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_cart_id_fkey" FOREIGN KEY ("cart_id") REFERENCES "carts"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_stock_id_fkey" FOREIGN KEY ("stock_id") REFERENCES "product_stocks"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "redelivery_orders" ADD CONSTRAINT "redelivery_orders_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "redelivery_orders" ADD CONSTRAINT "redelivery_orders_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_stock_id_fkey" FOREIGN KEY ("stock_id") REFERENCES "product_stocks"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- ============================================================
-- Functions (plpgsql) — not managed by Prisma; mirrored from database/functions.sql
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_col()
RETURNS trigger AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_product_rating()
RETURNS trigger AS $$
DECLARE
    v_product_id INT;
BEGIN
    IF (TG_OP = 'DELETE') THEN
        v_product_id := OLD.product_id;
    ELSE
        v_product_id := NEW.product_id;
    END IF;

    UPDATE products
    SET
        rating = COALESCE((
            SELECT ROUND(AVG(rating)::numeric, 1)
            FROM comments
            WHERE product_id = v_product_id
        ), 0),
        num_reviews = (
            SELECT COUNT(*)
            FROM comments
            WHERE product_id = v_product_id
        )
    WHERE id = v_product_id;

    IF (TG_OP = 'DELETE') THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_order_status()
RETURNS trigger AS $$
BEGIN
    IF NEW.status = OLD.status THEN
        RETURN NEW;
    END IF;

    IF NOT (
        (OLD.status = 'pending'    AND NEW.status IN ('processing', 'cancelled')) OR
        (OLD.status = 'redelivery' AND NEW.status IN ('processing', 'cancelled')) OR
        (OLD.status = 'processing' AND NEW.status IN ('shipping', 'cancelled'))   OR
        (OLD.status = 'shipping'   AND NEW.status IN ('delivered', 'cancelled'))
    ) THEN
        RAISE EXCEPTION 'Invalid order status transition: % -> %', OLD.status, NEW.status
            USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION clamp_cart_items_to_stock()
RETURNS trigger AS $$
DECLARE
    affected INT;
BEGIN
    IF NEW.stock >= OLD.stock THEN
        RETURN NULL;
    END IF;

    IF NEW.stock <= 0 THEN
        DELETE FROM cart_items WHERE stock_id = NEW.id;
    ELSE
        UPDATE cart_items
        SET quantity = NEW.stock
        WHERE stock_id = NEW.id
          AND quantity > NEW.stock;
    END IF;

    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected > 0 THEN
        RAISE NOTICE 'product_stock % dropped to %: adjusted % cart item(s).',
            NEW.id, NEW.stock, affected;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_product_price()
RETURNS trigger AS $$
DECLARE
    v_product_id INT;
BEGIN
    v_product_id := COALESCE(NEW.product_id, OLD.product_id);

    UPDATE products
    SET price = COALESCE(
        (SELECT MIN(promotion_price) FROM product_stocks WHERE product_id = v_product_id),
        (SELECT MIN(original_price)  FROM product_stocks WHERE product_id = v_product_id),
        0
    )
    WHERE id = v_product_id;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- Triggers — mirrored from database/trigger.sql
-- ============================================================

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'users', 'products', 'product_stocks', 'comments', 'carts', 'cart_items', 'orders'
    ]
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trigger_update_updated_at ON %I', t);
        EXECUTE format(
            'CREATE TRIGGER trigger_update_updated_at
                 BEFORE UPDATE ON %I
                 FOR EACH ROW EXECUTE FUNCTION update_updated_at_col()', t);
    END LOOP;
END $$;

DROP TRIGGER IF EXISTS trigger_update_product_rating ON comments;
CREATE TRIGGER trigger_update_product_rating
AFTER INSERT OR UPDATE OR DELETE ON comments
FOR EACH ROW
EXECUTE FUNCTION update_product_rating();

DROP TRIGGER IF EXISTS trigger_update_order_status ON orders;
CREATE TRIGGER trigger_update_order_status
BEFORE UPDATE OF status ON orders
FOR EACH ROW
EXECUTE FUNCTION update_order_status();

DROP TRIGGER IF EXISTS trigger_clamp_cart_items ON product_stocks;
CREATE TRIGGER trigger_clamp_cart_items
AFTER UPDATE OF stock ON product_stocks
FOR EACH ROW
EXECUTE FUNCTION clamp_cart_items_to_stock();

DROP TRIGGER IF EXISTS trigger_update_product_price ON product_stocks;
CREATE TRIGGER trigger_update_product_price
AFTER INSERT OR UPDATE OF original_price, promotion_price OR DELETE ON product_stocks
FOR EACH ROW
EXECUTE FUNCTION update_product_price();
