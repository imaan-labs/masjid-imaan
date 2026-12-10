import { pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(process.cwd());

export async function resolve(specifier, context, nextResolve) {
  let next = specifier;
  if (specifier.startsWith("@/")) {
    next = pathToFileURL(path.join(root, specifier.slice(2))).href;
  }
  try {
    return await nextResolve(next, context);
  } catch (error) {
    if (
      (next.startsWith("./") ||
        next.startsWith("../") ||
        next.startsWith("file:")) &&
      !next.endsWith(".ts") &&
      !next.endsWith(".js") &&
      !next.endsWith(".mjs")
    ) {
      return nextResolve(`${next}.ts`, context);
    }
    throw error;
  }
}
