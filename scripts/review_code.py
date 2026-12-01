#!/usr/bin/env python3
"""
BugMaffia – Code Review Script
Uses Google Gemini API (google-genai SDK) to review code submitted via stdin.
Input  (JSON on stdin): { "code": "...", "language": "..." }
Output (JSON on stdout): { "summary", "bugs", "optimizations",
                           "readability", "refactored",
                           "explanation", "qualityScore" }
"""

import sys
import json
import os
import random
import re
import time
from dotenv import load_dotenv

# Load environment variables when script runs directly or via subprocess
load_dotenv()

# Exponential backoff delays in seconds (maximum 2 retries = 3 total attempts)
RETRY_DELAYS = (1, 2)
TRANSIENT_STATUS_CODES = {429, 500, 502, 503, 504}
NON_RETRYABLE_STATUS_CODES = {400, 401, 403, 404}


def _is_non_retryable_error(exc: Exception) -> str | None:
    """Return a clean error message if the exception must NOT be retried, else None."""
    status_code = getattr(exc, "code", None)
    err_msg = str(exc)
    lowered = err_msg.lower()

    if status_code in (401, 403) or any(
        tok in err_msg for tok in ("API_KEY_INVALID", "PERMISSION_DENIED", "UNAUTHENTICATED")
    ) or "401" in err_msg or "403" in err_msg:
        return "Gemini API authentication failed. Check your GEMINI_API_KEY."

    if status_code == 400 or "INVALID_ARGUMENT" in err_msg or "400" in err_msg:
        return f"Gemini request was invalid: {err_msg}"

    if status_code == 404 or "NOT_FOUND" in err_msg or "404" in err_msg or "not found" in lowered:
        return "MODEL_NOT_FOUND"

    # Daily free-tier quota exhaustion cannot recover within seconds; fail fast
    if (status_code == 429 or "429" in err_msg or "RESOURCE_EXHAUSTED" in err_msg) and (
        "per day" in lowered or "generaterequestsperday" in lowered
    ):
        return "Gemini API daily free-tier quota exceeded. Please try again later."

    if status_code in NON_RETRYABLE_STATUS_CODES:
        return f"Gemini request failed: {err_msg}"

    return None


def _is_transient_error(exc: Exception) -> bool:
    """Return True if the error is a transient Gemini API failure eligible for retry."""
    status_code = getattr(exc, "code", None)
    if status_code in TRANSIENT_STATUS_CODES:
        return True

    err_msg = str(exc)
    lowered = err_msg.lower()
    return any(
        token in lowered
        for token in (
            "503",
            "unavailable",
            "high demand",
            "overloaded",
            "429",
            "resource_exhausted",
            "500",
            "internal",
            "502",
            "bad gateway",
            "504",
            "deadline_exceeded",
        )
    )


def _get_request_timeout_ms() -> int:
    """Derive per-request Gemini HTTP timeout (ms) from CODE_REVIEW_TIMEOUT_MS."""
    try:
        total_ms = int(os.getenv("CODE_REVIEW_TIMEOUT_MS", "180000"))
    except ValueError:
        total_ms = 180000
    if total_ms <= 0:
        total_ms = 180000
    # Cap per-attempt HTTP timeout at 45s so hung sockets fail fast within the subprocess budget
    return min(45_000, max(15_000, total_ms // 3))


def _extract_retry_after_seconds(exc: Exception) -> float | None:
    """Extract Retry-After delay in seconds from response headers or message, if present."""
    response = getattr(exc, "response", None)
    headers = getattr(response, "headers", None) if response is not None else None
    if headers:
        retry_after = headers.get("Retry-After") or headers.get("retry-after")
        if retry_after is not None:
            try:
                return min(15.0, max(0.5, float(retry_after)))
            except ValueError:
                pass

    match = re.search(
        r"retry[-_\s]*(?:after|in|delay)\D{0,10}(\d+(?:\.\d+)?)(?:\s*s)?\b(?!h)",
        str(exc),
        re.IGNORECASE,
    )
    if match:
        try:
            return min(15.0, max(0.5, float(match.group(1))))
        except ValueError:
            return None
    return None


def review_code(code: str, language: str) -> dict:
    """Call Google Gemini and return a structured code review."""
    try:
        from google import genai
        from google.genai import types
    except ImportError:
        raise RuntimeError(
            "google-genai package is not installed. Run: python -m pip install -U google-genai python-dotenv"
        )

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or api_key == "YOUR_GEMINI_API_KEY" or api_key == "your_gemini_api_key_here":
        raise ValueError("GEMINI_API_KEY is not configured. Set a valid key in your .env file.")

    model_name = os.getenv("GEMINI_MODEL") or "gemini-3.8-flash"
    request_timeout_ms = _get_request_timeout_ms()

    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(
            timeout=request_timeout_ms,
            # Disable SDK-level retries so our explicit retry loop is the single source of retries
            retry_options=types.HttpRetryOptions(attempts=1),
        ),
    )

    system_prompt = (
        "Review the code and return ONLY raw JSON (no markdown fences) with these exact keys:\n"
        '{"summary":"1-2 sentence overview","bugs":["concise bug/error items"],'
        '"optimizations":["concise performance items"],"readability":["concise clarity items"],'
        '"refactored":"clean refactored code","explanation":"concise mentor explanation","qualityScore":8}'
    )
    user_prompt = f"Language: {language}\n\n{code}"

    raw = ""
    last_transient_exc = None
    max_attempts = len(RETRY_DELAYS) + 1  # 1 initial attempt + max 2 retries

    for attempt in range(max_attempts):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    temperature=0.2,
                    max_output_tokens=2048,
                    response_mime_type="application/json",
                    thinking_config=types.ThinkingConfig(thinking_budget=0),
                ),
            )
            raw = (response.text or "").strip()
            last_transient_exc = None
            break
        except Exception as exc:
            non_retryable_msg = _is_non_retryable_error(exc)
            if non_retryable_msg is not None:
                if non_retryable_msg == "MODEL_NOT_FOUND":
                    raise RuntimeError(
                        f"Gemini model '{model_name}' is unavailable. Check GEMINI_MODEL in .env."
                    )
                raise RuntimeError(non_retryable_msg)

            if _is_transient_error(exc):
                last_transient_exc = exc
                if attempt < len(RETRY_DELAYS):
                    retry_after = _extract_retry_after_seconds(exc)
                    delay = (
                        retry_after
                        if retry_after is not None
                        else RETRY_DELAYS[attempt] + random.uniform(0, 0.5)
                    )
                    time.sleep(delay)
                    continue
                break

            raise RuntimeError(f"Gemini request failed: {exc}")

    if last_transient_exc is not None:
        raise RuntimeError("Gemini is temporarily unavailable. Please try again shortly.")

    if not raw:
        raise RuntimeError("Received an empty response from Gemini.")

    # Strip possible markdown fences
    if raw.startswith("```json"):
        raw = raw[7:]
    elif raw.startswith("```"):
        raw = raw[3:]
    if raw.endswith("```"):
        raw = raw[:-3]
    raw = raw.strip()

    try:
        parsed = json.loads(raw)
        if not isinstance(parsed, dict):
            raise ValueError("Response JSON is not an object")
        return parsed
    except (json.JSONDecodeError, ValueError) as exc:
        raise RuntimeError("The AI review service returned an invalid response.") from exc


def main():
    try:
        payload = sys.stdin.read()
        data = json.loads(payload)
        code = data.get("code", "").strip()
        language = data.get("language", "").strip()

        if not code or not language:
            print(json.dumps({"error": "code and language are required"}))
            sys.exit(1)

        result = review_code(code, language)
        print(json.dumps(result))
        sys.exit(0)
    except Exception as exc:
        print(json.dumps({"error": str(exc)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
