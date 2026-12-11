// Lets node run the functions' own files in a test: their imports name no file ending, so this adds ".ts".
// Use: node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-closed.ts
import { register } from "node:module"
const hook = `export async function resolve(specifier, context, next) {
  try { return await next(specifier, context) } catch (error) {
    if (specifier.startsWith(".") && !/\\.[a-z]+$/.test(specifier)) return next(specifier + ".ts", context)
    throw error
  }
}`
register("data:text/javascript," + encodeURIComponent(hook))
