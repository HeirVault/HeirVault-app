/**
 * CSP compatibility shim for heirvault-sdk's optional Freighter loader.
 *
 * The upstream build evaluates `new Function("specifier", "return import(specifier);")`
 * at module load, which strict CSP (without 'unsafe-eval') rejects in browsers.
 * Rewrite only that helper to native dynamic import; no SDK logic changes.
 */
const LEGACY = 'var dynamicImport = new Function("specifier", "return import(specifier);");';
const NATIVE = "var dynamicImport = (specifier) => import(specifier);";

module.exports = function heirvaultSdkCspLoader(source) {
  if (!source.includes(LEGACY)) return source;
  return source.replace(LEGACY, NATIVE);
};
