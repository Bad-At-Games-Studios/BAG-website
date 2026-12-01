import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
// Runs ONLY on an explicitly designated disposable Supabase test project.
// Never set these variables to the production website project.
const url = process.env.TEST_SUPABASE_URL;
const key = process.env.TEST_SUPABASE_SERVICE_ROLE_KEY;
const enabled =
  url &&
  key &&
  process.env.TEST_DB_ALLOW_WRITES === "true" &&
  url !== process.env.SUPABASE_URL;
test(
  "Postgres: last-item race, expiry, duplicate capture, late capture and RLS",
  { skip: !enabled },
  async () => {
    const headers = {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    };
    async function rest(path, method = "GET", body) {
      const r = await fetch(`${url}/rest/v1/${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await r.text();
      return { ok: r.ok, data: text ? JSON.parse(text) : null };
    }
    async function call(name, args = {}) {
      const r = await rest(`rpc/${name}`, "POST", args);
      if (!r.ok) throw new Error(JSON.stringify(r.data));
      return r.data;
    }
    const product = "test-" + randomUUID(),
      variant = product + "-S",
      ids = [];
    const oldSettings = await rest("merch_settings?select=*");
    assert.equal(oldSettings.ok, true);
    try {
      assert.equal(
        (
          await rest("merch_settings?id=eq.true", "PATCH", {
            enabled: true,
            shipping: 0,
          })
        ).ok,
        true,
      );
      assert.equal(
        (
          await rest("merch_products", "POST", {
            id: product,
            slug: product,
            name: "TEST ONLY",
            description: "Synthetic fixture",
            image: "/merch-tee.svg",
            status: "active",
          })
        ).ok,
        true,
      );
      assert.equal(
        (
          await rest("merch_variants", "POST", {
            id: variant,
            product_id: product,
            size: "S",
            colour: "White",
            price: 100,
            stock: 1,
          })
        ).ok,
        true,
      );
      const args = () => {
        const id = randomUUID();
        ids.push(id);
        return {
          p_id: id,
          p_token: "test-token",
          p_hash: "test-hash",
          p_customer: { email: "buyer@example.com" },
          p_items: [{ variant, quantity: 1 }],
          p_rate: "test-" + id,
        };
      };
      const first = args(),
        second = args();
      const race = await Promise.allSettled([
        call("merch_reserve", first),
        call("merch_reserve", second),
      ]);
      assert.equal(
        race.filter((r) => r.status === "fulfilled").length,
        1,
        "Only one customer reserves the last item",
      );
      const winner = race.find((r) => r.status === "fulfilled").value;
      const same = await call(
        "merch_reserve",
        winner.id === first.p_id ? first : second,
      );
      assert.equal(same.id, winner.id);
      await rest(`merch_orders?id=eq.${winner.id}`, "PATCH", {
        expires_at: new Date(Date.now() - 1000).toISOString(),
        razorpay_order_id: "order_test_" + winner.id,
      });
      await call("merch_expire");
      const replacement = await call("merch_reserve", args());
      const late = await call("merch_confirm", {
        p_razorpay: "order_test_" + winner.id,
        p_payment: "pay_test_" + winner.id,
        p_amount: 100,
        p_currency: "INR",
      });
      assert.equal(
        late.status,
        "paid_review",
        "Late capture must not steal another reservation",
      );
      await rest(`merch_orders?id=eq.${replacement.id}`, "PATCH", {
        razorpay_order_id: "order_test_" + replacement.id,
      });
      const confirmArgs = {
        p_razorpay: "order_test_" + replacement.id,
        p_payment: "pay_test_" + replacement.id,
        p_amount: 100,
        p_currency: "INR",
      };
      const duplicates = await Promise.all([
        call("merch_confirm", confirmArgs),
        call("merch_confirm", confirmArgs),
      ]);
      assert.ok(duplicates.every((o) => o.status === "paid"));
      const inventory = await rest(
        `merch_variants?id=eq.${variant}&select=stock`,
      );
      assert.equal(inventory.data[0].stock, 0);
      const outbox = await rest(
        `merch_outbox?order_id=eq.${replacement.id}&select=id`,
      );
      assert.equal(outbox.data.length, 2);
      await assert.rejects(() =>
        call("merch_confirm", { ...confirmArgs, p_amount: 1 }),
      );
      if (process.env.TEST_SUPABASE_ANON_KEY) {
        const anon = process.env.TEST_SUPABASE_ANON_KEY;
        const response = await fetch(`${url}/rest/v1/merch_orders?select=*`, {
          headers: { apikey: anon, Authorization: `Bearer ${anon}` },
        });
        assert.equal(
          response.ok,
          false,
          "Anonymous direct table access must be denied",
        );
      }
    } finally {
      for (const id of ids) {
        await rest(`merch_outbox?order_id=eq.${id}`, "DELETE");
        await rest(`merch_orders?id=eq.${id}`, "DELETE");
        await rest(`merch_rate_limits?key=eq.test-${id}`, "DELETE");
      }
      await rest(`merch_variants?id=eq.${variant}`, "DELETE");
      await rest(`merch_products?id=eq.${product}`, "DELETE");
      if (oldSettings.data?.[0])
        await rest("merch_settings?id=eq.true", "PATCH", {
          enabled: oldSettings.data[0].enabled,
          shipping: oldSettings.data[0].shipping,
        });
    }
  },
);
