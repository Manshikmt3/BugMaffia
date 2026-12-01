import { NextResponse } from "next/server";
import {
  analyzeLibraries,
  explainCode,
  reviewCode,
  ReviewServiceError,
} from "@/lib/llm-service";

// Vercel Hobby functions have a 60-second route limit.
export const maxDuration = 60;
const MAX_REQUEST_BODY_BYTES = 128 * 1024;

class RequestBodyTooLargeError extends Error {}
class InvalidJsonBodyError extends Error {}

async function readJsonBody(request) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
    throw new RequestBodyTooLargeError();
  }

  const reader = request.body?.getReader();
  if (!reader) {
    throw new InvalidJsonBodyError();
  }

  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BODY_BYTES) {
        await reader.cancel();
        throw new RequestBodyTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new InvalidJsonBodyError();
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

// ─── POST /api/review ────────────────────────────────────────────────────────

async function handleReview(request) {
  try {
    let body;
    try {
      body = await readJsonBody(request);
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) {
        return NextResponse.json(
          { error: "Request body too large (max 128 KB)" },
          { status: 413 }
        );
      }
      if (!(error instanceof InvalidJsonBodyError)) {
        throw error;
      }
      return NextResponse.json(
        { error: "Invalid JSON in request body" },
        { status: 400 }
      );
    }

    const { code, language } = body ?? {};

    if (!code || typeof code !== "string" || !code.trim()) {
      return NextResponse.json(
        { error: "code is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    if (!language || typeof language !== "string" || !language.trim()) {
      return NextResponse.json(
        { error: "language is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    if (code.length > 10_000) {
      return NextResponse.json(
        { error: "Code too long (max 10,000 characters)" },
        { status: 400 }
      );
    }

    // Run AI review
    const review = await reviewCode(code.trim(), language.trim());

    const reviewDoc = {
      code: code.trim(),
      language: language.trim(),
      summary: review.summary ?? "",
      bugs: Array.isArray(review.bugs) ? review.bugs : [],
      optimizations: Array.isArray(review.optimizations) ? review.optimizations : [],
      readability: Array.isArray(review.readability) ? review.readability : [],
      refactored: review.refactored ?? code,
      explanation: review.explanation ?? "",
      qualityScore: typeof review.qualityScore === "number" ? review.qualityScore : 5,
      createdAt: new Date().toISOString(),
    };

    return NextResponse.json({
      success: true,
      review: reviewDoc,
    });
  } catch (error) {
    if (error instanceof ReviewServiceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    console.error("[api/review] Unexpected review error:", error?.name || "Error");
    const lower = error?.message?.toLowerCase() || "";
    const status = lower.includes("timed out")
      ? 504
      : lower.includes("temporarily unavailable")
        ? 503
        : 500;
    return NextResponse.json(
      { error: "The review service failed. Please try again." },
      { status }
    );
  }
}

async function handleLearningRequest(request, feature, action, resultKey) {
  try {
    let body;
    try {
      body = await readJsonBody(request);
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) {
        return NextResponse.json(
          { error: "Request body too large (max 128 KB)" },
          { status: 413 }
        );
      }
      if (!(error instanceof InvalidJsonBodyError)) throw error;
      return NextResponse.json(
        { error: "Invalid JSON in request body" },
        { status: 400 }
      );
    }

    const result = await action(body ?? {});
    return NextResponse.json({ success: true, [resultKey]: result });
  } catch (error) {
    if (error instanceof ReviewServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(`[api/${feature}] Unexpected ${feature} error:`, error?.name || "Error");
    const lower = error?.message?.toLowerCase() || "";
    const status = lower.includes("timed out")
      ? 504
      : lower.includes("temporarily unavailable")
        ? 503
        : 500;
    return NextResponse.json(
      { error: `The ${feature} service failed. Please try again.` },
      { status }
    );
  }
}

// ─── Route Handlers ──────────────────────────────────────────────────────────

export async function GET(request) {
  return NextResponse.json({ message: "BugMaffia API", version: "1.0.0" });
}

export async function POST(request) {
  const pathname = request.nextUrl.pathname;

  if (pathname === "/api/review") {
    return handleReview(request);
  }
  if (pathname === "/api/explain") {
    return handleLearningRequest(
      request,
      "explain",
      ({ code, language }) => explainCode(code, language),
      "explanation"
    );
  }
  if (pathname === "/api/libraries") {
    return handleLearningRequest(
      request,
      "libraries",
      ({ code, language, manifestFiles }) =>
        analyzeLibraries(code ?? "", language, manifestFiles ?? []),
      "analysis"
    );
  }

  return NextResponse.json({ error: "Route not found" }, { status: 404 });
}
