const htmlScriptEscapes = {
  '&': '\\u0026',
  '<': '\\u003c',
  '>': '\\u003e',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029'
};

/**
 * Serializes JSON-LD so its contents cannot terminate an HTML script element.
 * @param {unknown} value
 * @returns {string}
 */
export function serializeJsonLd(value) {
  const json = JSON.stringify(value);
  if (json === undefined) {
    throw new TypeError('JSON-LD data must serialize to JSON.');
  }

  return json.replace(/[&<>\u2028\u2029]/g, character => htmlScriptEscapes[character]);
}
