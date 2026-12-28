import { readFileSync } from "node:fs";
import ts from "typescript";

// Run the production validation and service code with a recording transport, never a live database.
export function load(path, imports = {}) {
  const source = readFileSync(new URL("../src/" + path + ".ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function("exports", "require", outputText)(exports, (key) => {
    if (!(key in imports)) throw Error("Unexpected import " + key);
    return imports[key];
  });
  return exports;
}
export const transport = {
  apiRequest: (path, options) => ({
    path,
    method: options?.method ?? "GET",
    body: options?.body && JSON.parse(options.body),
  }),
};
export const service = load("services/examService", { "@/lib/api": transport });
export const exam = load("lib/exam-api", { "./api": transport, "@/services/examService": service });
