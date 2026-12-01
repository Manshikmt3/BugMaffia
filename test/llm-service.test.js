import assert from "node:assert/strict";
import test from "node:test";
import { reviewCode } from "../lib/llm-service.js";

const review = {
  summary: "Review completed.",
  bugs: [],
  optimizations: [],
  readability: [],
  refactored: "int main() { return 0; }",
  explanation: "The code is straightforward.",
  qualityScore: 9,
};

function setGroqEnvironment(overrides = {}) {
  const keys = [
    "AI_PROVIDER",
    "GROQ_API_KEY",
    "GROQ_MODEL",
    "GEMINI_API_KEY",
    "VERCEL",
  ];
  const previous = Object.fromEntries(
    keys.map((key) => [key, process.env[key]])
  );
  Object.assign(process.env, {
    AI_PROVIDER: "groq",
    GROQ_API_KEY: "test-key-not-a-real-secret",
    GROQ_MODEL: "openai/gpt-oss-20b",
    GEMINI_API_KEY: "",
    ...overrides,
  });

  return () => {
    for (const key of keys) {
      if (previous[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previous[key];
      }
    }
  };
}

async function withMockedFetch(fetchImplementation, callback) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchImplementation;
  try {
    return await callback();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

function groqResponse(
  content,
  status = 200,
  headers = {},
  errorMessage = "provider error"
) {
  return new Response(
    JSON.stringify(
      status === 200
        ? { choices: [{ message: { content } }] }
        : { error: { message: errorMessage } }
    ),
    {
      status,
      headers: { "content-type": "application/json", ...headers },
    }
  );
}

test("sends valid and buggy JavaScript, C++, and Python to Groq and parses its review", async () => {
  const restoreEnv = setGroqEnvironment();
  const inputs = [
    ["javascript", "function add(a, b) { return a + b; }", []],
    [
      "javascript",
      "function get(items, i) { return items[i + 1]; }",
      ["The array access can exceed the last valid index."],
    ],
    ["cpp", "int main() { return 0; }", []],
    [
      "cpp",
      "int get(int* values, int n) { return values[n]; }",
      ["The access is out of bounds when n is the element count."],
    ],
    ["python", "def add(a, b):\n    return a + b", []],
    [
      "python",
      "def get(items, i):\n    return items[i + 1]",
      ["The array access can exceed the last valid index."],
    ],
  ];
  const requests = [];

  try {
    await withMockedFetch(async (url, options) => {
      const request = JSON.parse(options.body);
      requests.push({ request, url: String(url) });
      const submittedCode = request.messages[1].content;
      const bugs = submittedCode.includes("i + 1")
        ? inputs[1][2]
        : submittedCode.includes("values[n]")
          ? inputs[3][2]
          : submittedCode.includes("items[i + 1]")
            ? inputs[5][2]
          : [];
      return groqResponse(JSON.stringify({ ...review, bugs }));
    }, async () => {
      for (const [language, code, expectedBugs] of inputs) {
        const result = await reviewCode(code, language);
        assert.deepEqual(result.bugs, expectedBugs);
      }
    });
  } finally {
    restoreEnv();
  }

  assert.equal(requests.length, inputs.length);
  for (let index = 0; index < inputs.length; index += 1) {
    const [language, code] = inputs[index];
    const { request, url } = requests[index];
    assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(request.model, "openai/gpt-oss-20b");
    assert.equal(request.temperature, 0.2);
    assert.equal(request.max_completion_tokens, 2048);
    assert.deepEqual(request.response_format, {
      type: "json_schema",
      json_schema: {
        name: "code_review",
        strict: true,
        schema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            bugs: { type: "array", items: { type: "string" } },
            optimizations: { type: "array", items: { type: "string" } },
            readability: { type: "array", items: { type: "string" } },
            refactored: { type: "string" },
            explanation: { type: "string" },
            qualityScore: { type: "number" },
          },
          required: [
            "summary",
            "bugs",
            "optimizations",
            "readability",
            "refactored",
            "explanation",
            "qualityScore",
          ],
          additionalProperties: false,
        },
      },
    });
    assert.equal(request.messages.length, 2);
    assert.match(request.messages[1].content, new RegExp(language));
    assert.ok(request.messages[1].content.includes(code));
  }
});

test("fails safely without a Groq API key and does not make a request", async () => {
  const restoreEnv = setGroqEnvironment({ GROQ_API_KEY: "" });
  let fetchCalled = false;
  try {
    await withMockedFetch(async () => {
      fetchCalled = true;
      return groqResponse(JSON.stringify(review));
    }, async () => {
      await assert.rejects(reviewCode("const x = 1;", "javascript"), {
        message: "AI review service is not configured. Contact the administrator.",
        status: 503,
      });
    });
  } finally {
    restoreEnv();
  }
  assert.equal(fetchCalled, false);
});

test("maps unsupported Groq models without leaking provider response details", async () => {
  const restoreEnv = setGroqEnvironment();
  const originalConsoleError = console.error;
  let requestCount = 0;
  const loggedErrors = [];
  console.error = (...args) => loggedErrors.push(args.join(" "));
  try {
    await withMockedFetch(async () => {
      requestCount += 1;
      return groqResponse(
        "",
        404,
        {},
        "provider error test-key-not-a-real-secret"
      );
    }, async () => {
      await assert.rejects(reviewCode("print('hello')", "python"), {
        message: "AI review service rejected the configured model or request.",
        status: 502,
      });
    });
  } finally {
    console.error = originalConsoleError;
    restoreEnv();
  }
  assert.equal(requestCount, 1);
  assert.match(loggedErrors.join(" "), /status=404/);
  assert.match(loggedErrors.join(" "), /provider error/);
  assert.doesNotMatch(loggedErrors.join(" "), /test-key-not-a-real-secret/);
});

test("maps invalid Groq credentials without exposing provider response details", async () => {
  const restoreEnv = setGroqEnvironment();
  let requestCount = 0;
  try {
    await withMockedFetch(async () => {
      requestCount += 1;
      return groqResponse("", 401);
    }, async () => {
      await assert.rejects(reviewCode("const x = 1;", "javascript"), {
        message: "AI review service authentication failed. Verify the server configuration.",
        status: 503,
      });
    });
  } finally {
    restoreEnv();
  }
  assert.equal(requestCount, 1);
});

test("retries rate-limited Groq requests no more than twice", async () => {
  const restoreEnv = setGroqEnvironment();
  let requestCount = 0;
  try {
    await withMockedFetch(async () => {
      requestCount += 1;
      return groqResponse("", 429, { "retry-after-ms": "0" });
    }, async () => {
      await assert.rejects(reviewCode("const x = 1;", "javascript"), {
        message: "AI review service rate limit reached. Please try again later.",
        status: 429,
      });
    });
  } finally {
    restoreEnv();
  }
  assert.equal(requestCount, 3);
});

test("retries transient network failures within the SDK limit", async () => {
  const restoreEnv = setGroqEnvironment();
  let requestCount = 0;
  try {
    await withMockedFetch(async () => {
      requestCount += 1;
      throw new Error("socket disconnected");
    }, async () => {
      await assert.rejects(reviewCode("const x = 1;", "javascript"), {
        message: "AI review service is temporarily unavailable. Please try again shortly.",
        status: 503,
      });
    });
  } finally {
    restoreEnv();
  }
  assert.equal(requestCount, 3);
});

test("maps exhausted Groq connection timeouts to a gateway timeout", async () => {
  const restoreEnv = setGroqEnvironment();
  let requestCount = 0;
  try {
    await withMockedFetch(async () => {
      requestCount += 1;
      throw new Error("connection timed out");
    }, async () => {
      await assert.rejects(reviewCode("const x = 1;", "javascript"), {
        message: "AI review request timed out.",
        status: 504,
      });
    });
  } finally {
    restoreEnv();
  }
  assert.equal(requestCount, 3);
});

test("rejects oversized and malformed inputs before contacting Groq", async () => {
  const restoreEnv = setGroqEnvironment();
  let fetchCalled = false;
  try {
    await withMockedFetch(async () => {
      fetchCalled = true;
      return groqResponse(JSON.stringify(review));
    }, async () => {
      await assert.rejects(
        reviewCode("x".repeat(10_001), "javascript"),
        { status: 400 }
      );
      await assert.rejects(reviewCode("const x = 1;", "x".repeat(65)), {
        status: 400,
      });
    });
  } finally {
    restoreEnv();
  }
  assert.equal(fetchCalled, false);
});

test("requires only the key for the selected provider", async () => {
  const restoreEnv = setGroqEnvironment({
    AI_PROVIDER: "gemini",
    GROQ_API_KEY: "",
    GEMINI_API_KEY: "your_gemini_api_key_here",
  });
  let fetchCalled = false;
  try {
    await withMockedFetch(async () => {
      fetchCalled = true;
      return groqResponse(JSON.stringify(review));
    }, async () => {
      await assert.rejects(reviewCode("const x = 1;", "javascript"), {
        message: "AI review service is not configured. Contact the administrator.",
        status: 503,
      });
    });
  } finally {
    restoreEnv();
  }
  assert.equal(fetchCalled, false);
});

test("rejects Gemini on Vercel with an actionable Groq configuration message", async () => {
  const restoreEnv = setGroqEnvironment({
    AI_PROVIDER: "gemini",
    GROQ_API_KEY: "",
    GEMINI_API_KEY: "test-valid-key",
    VERCEL: "1",
  });
  try {
    await assert.rejects(reviewCode("const x = 1;", "javascript"), {
      message:
        "Gemini analysis is not available in this Vercel deployment. Configure AI_PROVIDER=groq.",
      status: 503,
    });
  } finally {
    restoreEnv();
  }
});

test("rejects unknown provider configuration without contacting a provider", async () => {
  const restoreEnv = setGroqEnvironment({ AI_PROVIDER: "unknown" });
  let fetchCalled = false;
  try {
    await withMockedFetch(async () => {
      fetchCalled = true;
      return groqResponse(JSON.stringify(review));
    }, async () => {
      await assert.rejects(reviewCode("const x = 1;", "javascript"), {
        message: "AI review provider configuration is invalid.",
        status: 500,
      });
    });
  } finally {
    restoreEnv();
  }
  assert.equal(fetchCalled, false);
});
