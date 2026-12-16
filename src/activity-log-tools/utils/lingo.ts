/** Use the same language fallback as the ViewTemplate's <<lingo>> macro. */
export function lingo(key: string, values: Record<string, string | number> = {}) {
  const base = '$:/plugins/linonetwo/activity-log-tools/language/';
  let text = $tw.wiki.renderText('text/plain', 'text/vnd.tiddlywiki', `\\import [[$:/core/macros/lingo]]\n\n<<lingo ${key} ${base}>>`);
  for (const [name, value] of Object.entries(values)) text = text.replaceAll(`$${name}$`, String(value));
  return text;
}
