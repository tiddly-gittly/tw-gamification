// After `pnpm exec tiddlywiki-plugin-dev build --output dist`: node tests/agent.cjs
const assert = require('node:assert/strict');
const tw = require('tiddlywiki').TiddlyWiki();
const plugin = require('../dist/$__plugins_linonetwo_activity-log-tools.json');
tw.preloadTiddler(plugin);
tw.boot.argv = [require('node:path').join(__dirname, 'empty'), '--version'];
tw.boot.boot(() => {
  const wiki = tw.wiki;
  const fields = role => wiki.getTiddler(`${plugin.title}/agent/${role}`).fields;
  for (const role of ['Describe', 'DataSource', 'Actions']) {
    assert.equal(fields(role).plugin, plugin.title);
    assert.ok(wiki.getTiddlersWithTag(`$:/tags/AI/Prompt/${role}`).includes(fields(role).title));
  }
  assert.ok(fields('Describe').text.length < 100);
  assert.equal(fields('Describe').text.trim(), fields('Describe').description);
  const tool = fields('Counts');
  for (const term of ['习惯', '打卡', '连续']) assert.ok(tool.description.includes(term));
  assert.ok(tool.tags.includes('$:/tags/AI/Tool'));
  assert.equal(tw.modules.titles[tool.module].moduleType, 'tidgi-ai-tool');
  assert.equal(JSON.parse(tool.parameters).additionalProperties, false);
  const count = (log, days) => tw.modules.execute(tool.module).execute({ log, days }, { $tw: tw });
  const now = Date.now();
  const add = (title, extra) => wiki.addTiddler({
    title, tags: ['$:/Tags/ActivityLog'], type: 'application/x-tiddler-dictionary',
    'activity-log-type': 'daily-count-rle', text: `daily-count-rle${now}: 3*2,0,2`, ...extra,
  });
  add('Walk-Log');
  add('Run-Log', { 'activity-log-type': 'date', text: `1: ${now}` });
  add('Draft', { 'draft.of': '' });
  add('$:/private');
  add('Wrong tag', { tags: ['Other'] });
  assert.deepEqual(Array.from(wiki.filterTiddlers(fields('DataSource').filter)), ['Run-Log', 'Walk-Log']);
  assert.deepEqual(Array.from(count('Walk-Log', 4).counts), [3, 3, 0, 2]);
  assert.deepEqual(Array.from(count('Run-Log', 2).counts), [0, 1]);
  assert.deepEqual(Object.keys(count('Walk-Log', 1)).sort(), ['counts', 'first', 'last']);
  for (const title of ['Draft', '$:/private', 'Wrong tag', 'Missing']) assert.throws(() => count(title, 1));
  for (const days of [0, 1.5, 32]) assert.throws(() => count('Walk-Log', days));
  console.log('Activity guide, compressed totals, timed records and bounds OK');
});
