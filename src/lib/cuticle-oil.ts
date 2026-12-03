import "server-only";

import { cache } from "react";

import {
  CUTICLE_OIL_SALE_PERCENT,
  isValidOrderUrl,
  isValidSalePercent,
} from "@/lib/cuticle-oil-limits";
import { createClient } from "@/lib/supabase/server";

export type CuticleOilScent = {
  id: string;
  name: string;
  soldOut: boolean;
};

export type CuticleOilSale = {
  /** Gabs's on/off switch. */
  active: boolean;
  /** Whole percent off, 1-90. */
  percent: number;
  /** False until migration 022 is applied (the owner editor says so). */
  ready: boolean;
};

const NO_SALE: CuticleOilSale = {
  active: false,
  percent: CUTICLE_OIL_SALE_PERCENT.default,
  ready: false,
};

const SALE_KEYS = ["cuticle_oil_sale_active", "cuticle_oil_sale_percent"];

function readSale(config: Map<string, string>): CuticleOilSale {
  const rawActive = config.get("cuticle_oil_sale_active");
  const rawPercent = config.get("cuticle_oil_sale_percent");
  if (rawActive === undefined || rawPercent === undefined) return NO_SALE;
  const percent = Number(rawPercent);
  const valid = isValidSalePercent(percent);
  return {
    active: rawActive === "true" && valid,
    percent: valid ? percent : CUTICLE_OIL_SALE_PERCENT.default,
    ready: true,
  };
}

/**
 * Sale switch and percent, for the site-wide sale popup in the root layout.
 * Cached per request. Never throws.
 */
export const getCuticleOilSale = cache(async (): Promise<CuticleOilSale> => {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("app_config")
      .select("key, value")
      .in("key", SALE_KEYS);
    if (error) return NO_SALE;
    return readSale(new Map((data ?? []).map((row) => [row.key, String(row.value ?? "").trim()])));
  } catch {
    return NO_SALE;
  }
});

export type CuticleOilPage = {
  scents: CuticleOilScent[];
  /** One size, same price for every scent (e.g. "$12"). Empty if unset. */
  price: string;
  /** Google Form link; empty until Gabs sets it ("Ordering opens soon"). */
  orderUrl: string;
  /** False until migration 017 is applied. */
  ready: boolean;
  sale: CuticleOilSale;
};

function isMissingTable(code: string | undefined): boolean {
  return code === "PGRST205" || code === "42P01";
}

/** Scents, price, order link and sale for /cuticle-oil. Never throws. */
export async function getCuticleOilPage(): Promise<CuticleOilPage> {
  const notReady: CuticleOilPage = {
    scents: [],
    price: "",
    orderUrl: "",
    ready: false,
    sale: NO_SALE,
  };
  try {
    const supabase = await createClient();
    const [scentsResult, configResult] = await Promise.all([
      supabase
        .from("cuticle_oil_scents")
        .select("id, name, sold_out")
        .order("sort_order")
        .order("created_at"),
      supabase
        .from("app_config")
        .select("key, value")
        .in("key", ["cuticle_oil_order_url", "cuticle_oil_price", ...SALE_KEYS]),
    ]);

    if (scentsResult.error) {
      if (!isMissingTable(scentsResult.error.code)) {
        console.error("[cuticle-oil] Failed to read:", scentsResult.error.message);
      }
      return notReady;
    }

    const config = new Map(
      (configResult.data ?? []).map((row) => [row.key, String(row.value ?? "").trim()])
    );
    const rawUrl = config.get("cuticle_oil_order_url") ?? "";

    return {
      scents: (scentsResult.data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        soldOut: row.sold_out === true,
      })),
      price: config.get("cuticle_oil_price") ?? "",
      orderUrl: isValidOrderUrl(rawUrl) ? rawUrl : "",
      ready: true,
      sale: readSale(config),
    };
  } catch {
    return notReady;
  }
}
