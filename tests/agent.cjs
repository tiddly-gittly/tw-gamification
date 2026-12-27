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
  for (const role of ['Describe', 'DataSource']) {
    const prompt = fields(role);
    assert.deepEqual(Array.from(prompt.tags), [`$:/tags/AI/Prompt/${role}`]);
    assert.equal(prompt.type, 'text/plain');
    assert.ok(prompt.text.trim());
  }
  // A host can load the overview by tag without knowing the plugin's file layout.
  const overview = wiki.filterTiddlers('[all[tiddlers+shadows]tag[$:/tags/AI/Prompt/Describe]!is[draft]]');
  assert.deepEqual(Array.from(overview, title => wiki.getTiddlerText(title)), [fields('Describe').text]);
  assert.ok(fields('Describe').text.length < 100);
  assert.match(fields('Describe').text, /习惯.*打卡次数.*活跃天数.*连续天数/);
  assert.doesNotMatch(fields('Describe').text, /tw_activity_|DataSource|Actions|Tool|\$:\/|filter:/);
  const run = filter => Array.from(wiki.filterTiddlers(filter));
  const source = fields('DataSource');
  const [month, recent] = source.text.split('\n').filter(line => line.startsWith('[['));
  const stats = source.text.split('\n').filter(line => line.includes('：split')).map(line => line.split('：')[1]);
  const summarize = query => stats.map(op => run(`${query.slice(0, -1)}${op}]`)[0]);
  const now = Date.now();
  const add = (title, extra) => wiki.addTiddler({
    title, tags: ['$:/Tags/ActivityLog'], type: 'application/x-tiddler-dictionary',
    'activity-log-type': 'daily-count-rle', text: `daily-count-rle${now}: 3*2,0,2`, ...extra,
  });
  add('散步-Log');
  add('Walk-Log');
  add('Run-Log', { 'activity-log-type': 'date', text: `1: ${now}` });
  add('Draft', { 'draft.of': '' });
  add('$:/private');
  add('Wrong tag', { tags: ['Other'] });
  assert.deepEqual(run(source.filter).sort(), [
    'Run-Log：0,0,0,0,0,0,1', 'Walk-Log：0,0,0,3,3,0,2', '散步-Log：0,0,0,3,3,0,2',
  ]);
  assert.deepEqual(run(recent), ['0,'.repeat(26) + '3,3,0,2']);
  assert.deepEqual(summarize(recent), ['8', '3', '1']);

  // Run the documented habit lookup both with the conventional title and with an explicit link.
  const march = new Date(2026, 2, 1);
  const april = new Date(2026, 3, 1);
  add('散步-Log', { 'activity-log-type': 'date', text: `1: ${+march - 1}\n2: ${+march}\n3: ${+april - 1}\n4: ${+april}` });
  assert.deepEqual(run(month), ['1,' + '0,'.repeat(29) + '1']);
  wiki.addTiddler({ title: '散步', 'activity-log': 'Outdoor walks' });
  add('Outdoor walks', { text: `daily-count-rle${+april - 1}: 10*2,0,2,3` });
  assert.deepEqual(run(month), ['0,'.repeat(26) + '10,10,0,2,3']);
  assert.deepEqual(summarize(month), ['25', '4', '2']);
  assert.deepEqual(summarize('[[Outdoor walks]activitydaycounts[2026-03-27],[2026-03-29]]'), ['20', '2', '0']);
  assert.deepEqual(summarize('[[Outdoor walks]activitydaycounts[2026-03-27],[2026-03-28]]'), ['20', '2', '2']);
  const first = tw.utils.stringifyDate(march);
  assert.deepEqual(run(`[[散步-Log]activitydaycounts[${first}],[${first}]]`), ['1']);
  console.log('Activity prompts, daily series, habit lookup, local dates and statistics OK');
});
