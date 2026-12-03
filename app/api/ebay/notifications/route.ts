
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * eBay Marketplace Account Deletion
 * Endpoint verification challenge.
 */
export async function GET(request: NextRequest) {
  const challengeCode =
    request.nextUrl.searchParams.get("challenge_code");

  const verificationToken =
    process.env.EBAY_VERIFICATION_TOKEN;

  const endpoint =
    process.env.EBAY_NOTIFICATION_ENDPOINT;

  if (!verificationToken || !endpoint) {
    return NextResponse.json(
      { error: "Endpoint configuration missing" },
      { status: 500 }
    );
  }

  if (!challengeCode) {
    return NextResponse.json(
      { status: "online", service: "eBay notifications" },
      { status: 200 }
    );
  }

  const challengeResponse = createHash("sha256")
    .update(challengeCode)
    .update(verificationToken)
    .update(endpoint)
    .digest("hex");

  return NextResponse.json(
    { challengeResponse },
    { status: 200 }
  );
}

/**
 * Account deletion notification receiver.
 *
 * Fail closed until signature verification and
 * application-specific deletion are implemented.
 */
export async function POST() {
  return NextResponse.json(
    { error: "Notification processing not configured" },
    { status: 503 }
  );
}
