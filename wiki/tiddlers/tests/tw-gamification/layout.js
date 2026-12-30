describe('Game layout', function() {
  it('opens the registered layout and collapses the sidebar', function() {
    const plugin = '$:/plugins/linonetwo/tw-gamification';
    const action = $tw.wiki.getTiddler(`${plugin}/agent/Actions`);
    const wiki = new $tw.Wiki();
    expect(action.hasTag('$:/tags/AI/Prompt/Actions')).toBe(true);
    wiki.invokeActionString(action.fields.text, null, {}, { parentWidget: $tw.rootWidget });
    const layout = wiki.getTiddlerText('$:/layout');
    expect($tw.wiki.getShadowSource(layout)).toBe(plugin);
    expect($tw.wiki.getTiddlersWithTag('$:/tags/Layout')).toContain(layout);
    expect(wiki.getTiddlerText('$:/state/sidebar')).toBe('no');
  });
});
