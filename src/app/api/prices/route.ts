// The prices for the Prices step. It takes no input, so there is nothing to
// forge. It reads the Pakistani market rate, then the international estimate,
// and answers with prices in whole paisas per tola, as strings.
import { NextResponse } from "next/server";
import { priceServiceFromEnvironment } from "@/lib/rates/auto/env";

export const dynamic = "force-dynamic";

const service = priceServiceFromEnvironment();

/** The provider's terms allow an answer to be reused for 60 seconds at most. */
const CACHE_SECONDS = 60;

export async function GET() {
  const response = await service.get();
  return NextResponse.json(response, {
    headers: {
      "Cache-Control":
        response.status === "unavailable" ? "no-store" : `public, s-maxage=${CACHE_SECONDS}`,
    },
  });
}
