import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Exercise the shared browser transport without a running backend or real credentials.
const source = (await readFile(new URL("../src/lib/api.ts", import.meta.url), "utf8")).replace(
  "import.meta.env.VITE_API_URL",
  '"/api"',
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { apiBlobRequest, apiRequest, ApiError } = await import(
  `data:text/javascript,${encodeURIComponent(outputText)}`
);

test("Excel downloads surface JSON backend errors, including successful HTTP error envelopes", async (t) => {
  for (const status of [200, 400, 422]) {
    t.mock.method(
      globalThis,
      "fetch",
      async () =>
        new Response(
          JSON.stringify({
            message: "Term 2 exam is published",
            errors: [{ term: "Term 2", message: "Unpublish first" }],
          }),
          { status, headers: { "Content-Type": "application/json" } },
        ),
    );
    await assert.rejects(apiBlobRequest("/exam-marks/annual-template"), (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.message, "Term 2 exam is published");
      assert.equal(error.details.errors[0].term, "Term 2");
      return true;
    });
    t.mock.restoreAll();
  }
});

test("problem JSON and malformed JSON never get downloaded as Excel", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response("invalid json", { headers: { "Content-Type": "application/problem+json" } }),
  );
  await assert.rejects(
    apiBlobRequest("/exam-marks/annual-template"),
    /instead of an Excel workbook/,
  );
});

test("Excel download preserves bytes and response headers", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(new Uint8Array([80, 75, 3, 4]), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="annual.xlsx"',
        },
      }),
  );
  const result = await apiBlobRequest("/exam-marks/annual-template");
  assert.deepEqual([...new Uint8Array(await result.blob.arrayBuffer())], [80, 75, 3, 4]);
  assert.match(result.headers.get("content-disposition"), /annual.xlsx/);
});

test("multipart uploads retain bearer authentication and leave Content-Type to the browser", async (t) => {
  const originals = ["window", "localStorage"].map((key) => [
    key,
    Object.getOwnPropertyDescriptor(globalThis, key),
  ]);
  Object.defineProperty(globalThis, "window", { configurable: true, value: {} });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: () => "test-token" },
  });
  t.after(() => {
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  let request;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    request = { url, ...options };
    return new Response(JSON.stringify({ valid: true, terms: [] }), {
      headers: { "Content-Type": "application/json" },
    });
  });
  const body = new FormData();
  body.append("file", new File(["workbook"], "annual.xlsx"));
  await apiRequest("/exam-marks/annual-import/preview", { method: "POST", body });
  assert.equal(request.url, "/api/exam-marks/annual-import/preview");
  assert.equal(request.body, body);
  assert.equal(request.headers.Authorization, "Bearer test-token");
  assert.equal(new Headers(request.headers).has("Content-Type"), false);
});
