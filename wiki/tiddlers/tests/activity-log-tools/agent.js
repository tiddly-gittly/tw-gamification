describe('Activity log data source', function() {
  const wiki = $tw.wiki;
  const plugin = '$:/plugins/linonetwo/activity-log-tools';
  const source = wiki.getTiddler(`${plugin}/agent/DataSource`).fields;
  const run = (variables = {}) => wiki.filterTiddlers(source.filter, $tw.rootWidget.makeFakeWidgetWithVariables(variables));

  it('publishes the query and its optional inputs', function() {
    for (const role of ['Describe', 'DataSource']) {
      expect(wiki.getTiddlersWithTag(`$:/tags/AI/Prompt/${role}`)).toContain(`${plugin}/agent/${role}`);
    }
    const schema = JSON.parse(source.parameters);
    expect(Object.keys(schema.properties).sort()).toEqual(['endDate', 'habit', 'startDate']);
    expect(schema.required || []).toEqual([]);
  });

  it('reads the three demo logs by local date, including both endpoints', function() {
    const rows = run({ startDate: '2021-01-01', endDate: '2021-01-03' });
    expect(rows).toContain('ActivityLogDailyCountExample：0,2,3');
    expect(rows).toContain('ActivityLogDateExample：4,0,4');
    expect(rows).toContain('ActivityLogDayIntervalExample：1,0,0');
    expect(run().find(row => row.startsWith('ActivityLogDateExample：')).split(',').length).toBe(7);
  });

  it('uses a linked log in preference to the default habit log', function() {
    const habit = 'tests/activity-log-tools/Walk';
    const log = `${habit}-Log`;
    const args = { habit, endDate: '2021-01-08' };
    try {
      expect(run(args)).toEqual([]);
      wiki.addTiddler(new $tw.Tiddler(wiki.getTiddler('ActivityLogDailyCountExample'), { title: log }));
      expect(run(args)).toEqual([`${log}：2,3,4,5,6,7,8`]);
      wiki.addTiddler({ title: habit, 'activity-log': 'ActivityLogDateExample' });
      expect(run(args)).toEqual(['ActivityLogDateExample：0,4,0,0,0,0,0']);
    } finally {
      wiki.deleteTiddler(log);
      wiki.deleteTiddler(habit);
    }
  });
});
