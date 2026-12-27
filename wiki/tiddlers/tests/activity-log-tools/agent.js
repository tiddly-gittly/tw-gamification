describe('Activity log agent prompts', function() {
  const wiki = $tw.wiki;
  const plugin = '$:/plugins/linonetwo/activity-log-tools';
  const source = wiki.getTiddler(`${plugin}/agent/DataSource`).fields;

  it('publishes tagged Chinese prompts and a short, discoverable overview', function() {
    for (const role of ['Describe', 'DataSource']) {
      const title = `${plugin}/agent/${role}`;
      expect(wiki.getShadowSource(title)).toBe(plugin);
      const prompt = wiki.getTiddler(title).fields;
      expect(prompt.tags).toEqual([`$:/tags/AI/Prompt/${role}`]);
      expect(prompt.language).toBe('zh-Hans');
      expect(prompt.type).toBe('text/plain');
      expect(prompt.text.trim()).toBeTruthy();
    }
    expect(source.description).toMatch(/日志标题.*每日次数.*七天.*今天/);
    const overview = wiki.getTiddler(`${plugin}/agent/Describe`).fields;
    expect(wiki.filterTiddlers('[all[tiddlers+shadows]tag[$:/tags/AI/Prompt/Describe]!is[draft]]')).toContain(overview.title);
    expect(overview.text.length).toBeLessThan(100);
    expect(overview.text).toMatch(/习惯.*打卡次数.*活跃天数.*连续天数/);
    expect(overview.text).not.toMatch(/tw_activity_|DataSource|Actions|Tool|\$:\/|filter:/);
  });

  describe('DataSource examples', function() {
    // activitydaycounts reads $tw.wiki. Limit the filter input to fixtures and restore any real tiddlers.
    const originals = new Map();
    function put(fields) {
      const { title } = fields;
      if (!originals.has(title)) originals.set(title, wiki.tiddlerExists(title) && wiki.getTiddler(title));
      wiki.addTiddler(fields);
    }
    afterEach(function() {
      for (const [title, original] of originals) {
        if (original) wiki.addTiddler(original);
        else wiki.deleteTiddler(title);
      }
      originals.clear();
    });
    const lines = source.text.split('\n');
    const [month, recent] = lines.filter(line => line.startsWith('[['));
    const stats = lines.filter(line => line.includes('：split')).map(line => line.split('：')[1]);
    const run = query => wiki.filterTiddlers(query, null, Array.from(originals.keys()));
    const summarize = query => stats.map(op => run(`${query.slice(0, -1)}${op}]`)[0]);

    function addLog(title, fields) {
      put({
        title, tags: ['$:/Tags/ActivityLog'], type: 'application/x-tiddler-dictionary',
        'activity-log-type': 'daily-count-rle', text: `daily-count-rle${Date.now()}: 3*2,0,2`, ...fields,
      });
    }

    it('lists public logs for seven days and summarizes the last 30 days', function() {
      addLog('散步-Log');
      addLog('Walk-Log');
      addLog('Run-Log', { 'activity-log-type': 'date', text: `1: ${Date.now()}` });
      addLog('Draft', { 'draft.of': '' });
      addLog('$:/private');
      addLog('Wrong tag', { tags: ['Other'] });
      expect(run(source.filter).sort()).toEqual([
        'Run-Log：0,0,0,0,0,0,1', 'Walk-Log：0,0,0,3,3,0,2', '散步-Log：0,0,0,3,3,0,2',
      ]);
      expect(run(recent)).toEqual(['0,'.repeat(26) + '3,3,0,2']);
      expect(summarize(recent)).toEqual(['8', '3', '1']);
    });

    it('falls back to the conventional log title and includes both local date boundaries', function() {
      const march = new Date(2026, 2, 1);
      const april = new Date(2026, 3, 1);
      put({ title: '散步' });
      addLog('散步-Log', { 'activity-log-type': 'date', text: `1: ${march - 1}\n2: ${+march}\n3: ${april - 1}\n4: ${+april}` });
      expect(run(month)).toEqual(['1,' + '0,'.repeat(29) + '1']);
      const first = $tw.utils.stringifyDate(march);
      expect(run(`[[散步-Log]activitydaycounts[${first}],[${first}]]`)).toEqual(['1']);
    });

    it('prefers an explicit log link and counts streaks through the end date', function() {
      addLog('散步-Log');
      put({ title: '散步', 'activity-log': 'Outdoor walks' });
      const last = new Date(2026, 3, 1).getTime() - 1;
      addLog('Outdoor walks', { text: `daily-count-rle${last}: 10*2,0,2,3` });
      expect(run(month)).toEqual(['0,'.repeat(26) + '10,10,0,2,3']);
      expect(summarize(month)).toEqual(['25', '4', '2']);
      expect(summarize('[[Outdoor walks]activitydaycounts[2026-03-27],[2026-03-29]]')).toEqual(['20', '2', '0']);
      expect(summarize('[[Outdoor walks]activitydaycounts[2026-03-27],[2026-03-28]]')).toEqual(['20', '2', '2']);
    });
  });
});
