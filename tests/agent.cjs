// After `pnpm exec tiddlywiki-plugin-dev build --output dist`: node tests/agent.cjs
const assert = require('node:assert/strict');
const tw = require('tiddlywiki').TiddlyWiki();
const plugin = require('../dist/$__plugins_linonetwo_activity-log-tools.json');
tw.preloadTiddler(plugin);
tw.boot.argv = [require('node:path').join(__dirname, 'empty'), '--version'];
tw.boot.boot(() => {
  const wiki = tw.wiki;
  function fields(role) {
    const title = `${plugin.title}/agent/${role}`;
    assert.equal(wiki.getShadowSource(title), plugin.title);
    const data = wiki.getTiddler(title).fields;
    assert.equal(data.language, 'zh-Hans');
    return data;
  }
  for (const role of ['Describe', 'DataSource', 'Actions']) {
    const prompt = fields(role);
    assert.deepEqual(Array.from(prompt.tags), [`$:/tags/AI/Prompt/${role}`]);
    assert.equal(prompt.type, 'text/plain');
    assert.ok(prompt.text.trim());
  }
  // A host can load the overview by tag without knowing the plugin's file layout.
  const overview = wiki.filterTiddlers('[all[tiddlers+shadows]tag[$:/tags/AI/Prompt/Describe]!is[draft]]');
  assert.deepEqual(Array.from(overview, title => wiki.getTiddlerText(title)), [fields('Describe').text]);
  assert.ok(fields('Describe').text.length < 100);
  assert.match(fields('Describe').text, /31 天.*习惯打卡.*连续天数/);
  assert.doesNotMatch(fields('Describe').text, /tw_activity_|DataSource|Actions|Tool|\$:\/|filter:/);
  const tool = fields('Counts');
  for (const term of ['习惯', '打卡', '连续']) assert.ok(tool.description.includes(term));
  assert.deepEqual(Array.from(tool.tags), ['$:/tags/AI/Tool']);
  assert.equal(tool.name, 'tw_activity_counts');
  assert.equal(tool.kind, 'module');
  assert.equal(tw.modules.titles[tool.module].moduleType, 'tidgi-ai-tool');
  const schema = JSON.parse(tool.parameters);
  assert.equal(schema.type, 'object');
  assert.equal(schema.additionalProperties, false);
  assert.deepEqual(schema.required, ['log', 'days']);
  assert.ok(fields('Actions').text.includes(`${tool.name}({${schema.required.join(', ')}})`));
  assert.deepEqual(schema.properties.log, { type: 'string', minLength: 1, maxLength: 256 });
  assert.deepEqual(schema.properties.days, { type: 'integer', minimum: 1, maximum: 31 });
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
