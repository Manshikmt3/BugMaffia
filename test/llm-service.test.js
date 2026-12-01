import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeLibraries,
  explainCode,
  reviewCode,
} from "../lib/llm-service.js";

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

test("explains JavaScript, TypeScript, Python, Java, and C++ with exact source line alignment", async () => {
  const restoreEnv = setGroqEnvironment();
  const examples = [
    ["python", "def add(a, b):\n    return a + b"],
    ["javascript", "const add = (a, b) => a + b;"],
    ["typescript", "function add(a: number, b: number): number {\n  return a + b;\n}"],
    ["java", "class Main {\n  public static void main(String[] args) {}\n}"],
    ["cpp", "int main() {\n  return 0;\n}"],
  ];
  const observed = [];

  try {
    await withMockedFetch(async (_url, options) => {
      const request = JSON.parse(options.body);
      const input = JSON.parse(request.messages[1].content);
      observed.push({ request, input });
      return groqResponse(JSON.stringify({
        status: "complete",
        message: "",
        summary: `${input.language} example`,
        executionFlow: ["The program enters the declared code."],
        inputOutput: "No external input is shown.",
        importantConcepts: ["function"],
        complexity: { time: "Undetermined", space: "Undetermined", reasoning: "The snippet does not provide enough context." },
        lines: input.source.split(/\r\n|\n|\r/).map((_, index) => ({
          lineNumber: index + 1,
          explanation: `Explains source line ${index + 1}.`,
          purpose: "Part of the example.",
          importantNames: [],
          concepts: [],
          confidence: "high",
        })),
      }));
    }, async () => {
      for (const [language, code] of examples) {
        const result = await explainCode(code, language);
        assert.deepEqual(result.lines.map((line) => line.code), code.split(/\r\n|\n|\r/));
        assert.deepEqual(result.lines.map((line) => line.lineNumber), result.lines.map((_, index) => index + 1));
      }
    });
  } finally {
    restoreEnv();
  }

  assert.deepEqual(observed.map(({ input }) => input.language), examples.map(([language]) => language));
  assert.equal(observed[0].request.response_format.json_schema.name, "code_explanation");
  assert.equal(observed[0].request.max_completion_tokens, 8192);
});

test("keeps blank and comment lines and explains nested multiline code without changing it", async () => {
  const restoreEnv = setGroqEnvironment();
  const code = [
    "def total(rows):",
    "    # Walk each row and each value.",
    "",
    "    result = 0",
    "    for row in rows:",
    "        for value in row:",
    "            result += value",
    "    return result",
  ].join("\r\n");
  try {
    await withMockedFetch(async (_url, options) => {
      const input = JSON.parse(JSON.parse(options.body).messages[1].content);
      return groqResponse(JSON.stringify({
        status: "complete",
        message: "",
        summary: "Sums values in nested rows.",
        executionFlow: ["Iterates over rows, then values."],
        inputOutput: "Input is rows; output is their sum.",
        importantConcepts: ["nested loops"],
        complexity: { time: "O(n)", space: "O(1)", reasoning: "Each value is visited once." },
        lines: input.source.split(/\r\n|\n|\r/).map((_, index) => ({
          lineNumber: index + 1,
          explanation: index === 2 ? "This blank line separates statements." : `Line ${index + 1}.`,
          purpose: "Keeps the source structure clear.",
          importantNames: [],
          concepts: [],
          confidence: "high",
        })),
      }));
    }, async () => {
      const result = await explainCode(code, "python");
      assert.equal(result.lines.length, 8);
      assert.equal(result.lines[1].code, "    # Walk each row and each value.");
      assert.equal(result.lines[2].code, "");
      assert.equal(result.lines[2].explanation, "This blank line separates statements.");
      assert.equal(result.lines[5].code, "        for value in row:");
      assert.equal(result.lines[7].code, "    return result");
    });
  } finally {
    restoreEnv();
  }
});

test("marks unsupported explanations uncertain and rejects invalid or oversized input before Groq", async () => {
  const restoreEnv = setGroqEnvironment();
  let fetchCount = 0;
  try {
    await withMockedFetch(async (_url, options) => {
      fetchCount += 1;
      const input = JSON.parse(JSON.parse(options.body).messages[1].content);
      return groqResponse(JSON.stringify({
        status: "unsupported",
        message: "This syntax could not be confidently understood.",
        summary: "No reliable summary is available.",
        executionFlow: [],
        inputOutput: "Not determined.",
        importantConcepts: [],
        complexity: { time: "Undetermined", space: "Undetermined", reasoning: "The syntax is unsupported." },
        lines: input.source.split(/\r\n|\n|\r/).map((_, index) => ({
          lineNumber: index + 1,
          explanation: "This line could not be confidently explained.",
          purpose: "Uncertain.",
          importantNames: [],
          concepts: [],
          confidence: "low",
        })),
      }));
    }, async () => {
      const unsupported = await explainCode("unknown { syntax", "python");
      assert.equal(unsupported.status, "unsupported");
      assert.equal(unsupported.lines[0].confidence, "low");
      await assert.rejects(explainCode("x".repeat(10_001), "javascript"), { status: 400 });
      await assert.rejects(explainCode("x", "rust"), { status: 400 });
      await assert.rejects(explainCode(Array(302).fill("x").join("\n"), "python"), { status: 400 });
    });
  } finally {
    restoreEnv();
  }
  assert.equal(fetchCount, 1);
});

test("accepts a large single-line explanation within the input limit", async () => {
  const restoreEnv = setGroqEnvironment();
  const code = "x".repeat(10_000);
  try {
    await withMockedFetch(async (_url, options) => {
      const input = JSON.parse(JSON.parse(options.body).messages[1].content);
      assert.equal(input.source, code);
      return groqResponse(JSON.stringify({
        status: "partial",
        message: "The line is too large to interpret fully.",
        summary: "This line could not be summarized confidently.",
        executionFlow: [],
        inputOutput: "Not determined.",
        importantConcepts: [],
        complexity: { time: "Undetermined", space: "Undetermined", reasoning: "The line is not understood." },
        lines: [{
          lineNumber: 1,
          explanation: "This line could not be confidently explained.",
          purpose: "Uncertain.",
          importantNames: [],
          concepts: [],
          confidence: "low",
        }],
      }));
    }, async () => {
      const result = await explainCode(code, "javascript");
      assert.equal(result.lines.length, 1);
      assert.equal(result.lines[0].code, code);
    });
  } finally {
    restoreEnv();
  }
});

test("analyzes imported and declared dependencies without accepting invented packages", async () => {
  const restoreEnv = setGroqEnvironment();
  const code = 'import pandas as pd\nimport numpy as np\n\naverage = np.mean(pd.DataFrame({"x": [1]}))';
  const manifestFiles = [
    { path: "requirements.txt", content: "pandas>=2\nnumpy>=1\nrequests>=2\n" },
  ];
  try {
    await withMockedFetch(async (_url, options) => {
      const request = JSON.parse(options.body);
      const input = JSON.parse(request.messages[1].content);
      return groqResponse(JSON.stringify({
        summary: "The snippet imports data-analysis packages and one declared package.",
        dependencies: input.detectedDependencies.map((dependency) => ({
          id: dependency.id,
          name: dependency.name,
          what: `${dependency.name} is a Python package or module.`,
          purpose: dependency.source.includes("not observed")
            ? "It is declared in the manifest but not shown in the submitted code."
            : `It is imported by the submitted code.`,
          functionality: "Provides the imported functionality.",
          importantSymbols: dependency.usedSymbols,
          example: "",
          confidence: "high",
          limitation: "",
        })),
      }));
    }, async () => {
      const result = await analyzeLibraries(code, "python", manifestFiles);
      assert.deepEqual(result.dependencies.map((item) => item.name), ["pandas", "numpy", "requests"]);
      assert.equal(result.dependencies[0].source, "imported and declared");
      assert.equal(result.dependencies[2].source, "declared in dependency manifest; not observed in submitted code");
      assert.deepEqual(result.dependencies[0].importantSymbols, ["pd", "DataFrame"]);
      assert.equal(result.dependencies[2].installCommand, "");
    });
  } finally {
    restoreEnv();
  }
});

test("uses Groq for JavaScript library analysis and returns a safe empty result when no imports are found", async () => {
  const restoreEnv = setGroqEnvironment();
  let fetchCount = 0;
  try {
    await withMockedFetch(async (_url, options) => {
      fetchCount += 1;
      const request = JSON.parse(options.body);
      const input = JSON.parse(request.messages[1].content);
      assert.ok(input.detectedDependencies.some((dependency) => dependency.name === "express"));
      return groqResponse(JSON.stringify({
        summary: "Express is imported by this snippet.",
        dependencies: input.detectedDependencies.map((dependency) => ({
          id: dependency.id,
          name: dependency.name,
          what: "A web framework for Node.js.",
          purpose: "The submitted code creates an application instance.",
          functionality: "Provides HTTP server and routing APIs.",
          importantSymbols: dependency.usedSymbols,
          example: "const app = express();",
          confidence: "high",
          limitation: "",
        })),
      }));
    }, async () => {
      const result = await analyzeLibraries(
        'import express from "express";\nconst app = express();',
        "javascript"
      );
      assert.equal(result.dependencies[0].name, "express");
      assert.equal(result.dependencies[0].classification, "external");
      assert.equal(result.dependencies[0].installCommand, "npm install express");

      const empty = await analyzeLibraries("const value = 1;", "javascript");
      assert.equal(empty.dependencies.length, 0);
    });
  } finally {
    restoreEnv();
  }
  assert.equal(fetchCount, 1);
});

test("returns a clear configuration error when learning features are not configured for Groq", async () => {
  const restoreEnv = setGroqEnvironment({
    AI_PROVIDER: "gemini",
    GROQ_API_KEY: "",
  });
  let fetchCalled = false;
  try {
    await withMockedFetch(async () => {
      fetchCalled = true;
      return groqResponse("{}");
    }, async () => {
      await assert.rejects(explainCode("print('hello')", "python"), {
        status: 503,
        message: "Code explanation requires AI_PROVIDER=groq. Configure Groq on the server.",
      });
    });
  } finally {
    restoreEnv();
  }
  assert.equal(fetchCalled, false);
});

test("rejects library descriptions that invent or omit detected dependencies", async () => {
  const restoreEnv = setGroqEnvironment();
  try {
    await withMockedFetch(async () => {
      return groqResponse(JSON.stringify({
        summary: "One dependency was detected.",
        dependencies: [{
          id: "npm:express",
          name: "express",
          what: "A web framework.",
          purpose: "Creates an application.",
          functionality: "Provides routing.",
          importantSymbols: [],
          example: "",
          confidence: "high",
          limitation: "",
        }, {
          id: "npm:made-up-package",
          name: "made-up-package",
          what: "Unknown.",
          purpose: "Unknown.",
          functionality: "Unknown.",
          importantSymbols: [],
          example: "",
          confidence: "low",
          limitation: "Unknown.",
        }],
      }));
    }, async () => {
      await assert.rejects(
        analyzeLibraries('const express = require("express");', "javascript"),
        { status: 502, message: "Library analysis returned invalid or unidentified dependencies." }
      );
    });
  } finally {
    restoreEnv();
  }
});

test("returns a configuration error when the Groq key is missing for explanations", async () => {
  const restoreEnv = setGroqEnvironment({ GROQ_API_KEY: "" });
  let fetchCalled = false;
  try {
    await withMockedFetch(async () => {
      fetchCalled = true;
      return groqResponse("{}");
    }, async () => {
      await assert.rejects(explainCode("print('hello')", "python"), {
        status: 503,
        message: "Code explanation is not configured. Contact the administrator.",
      });
    });
  } finally {
    restoreEnv();
  }
  assert.equal(fetchCalled, false);
});
