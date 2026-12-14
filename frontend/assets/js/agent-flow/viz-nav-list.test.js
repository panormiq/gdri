/**
 * Tests mutation liste visualisation (sans DOM).
 * node frontend/assets/js/agent-flow/viz-nav-list.test.js
 */
var assert = require('assert');
var list = require('./viz-nav-list.js');

assert.equal(list.listKindOf('<nav class="viz-tabs"></nav>'), 'tabs');
assert.equal(list.listKindOf('<table class="viz-table"></table>'), 'items');
assert.equal(list.listKindOf('<div class="viz-cards"></div>'), 'cards');

var tabs = [
  '<nav class="viz-tabs">',
  '<button type="button" class="viz-tab" data-viz-item-id="a">A</button>',
  '<button type="button" class="viz-tab is-active" data-viz-item-id="b">B</button>',
  '</nav>',
  '<div class="viz-tab-panel" data-viz-panel="data">FORM-B</div>',
  '<template data-viz-item-view="a">FORM-A</template>',
  '<template data-viz-item-view="b">FORM-B</template>'
].join('');

var stripped = list.stripItemMarkup(tabs, 'b');
assert.ok(stripped.indexOf('data-viz-item-id="b"') < 0, 'onglet supprimé');
assert.ok(stripped.indexOf('data-viz-item-id="a"') >= 0, 'onglet voisin gardé');
assert.ok(stripped.indexOf('data-viz-item-view="b"') < 0, 'template supprimé');
assert.ok(stripped.indexOf('data-viz-item-view="a"') >= 0, 'template voisin gardé');

var fallback = list.withoutDeletedItem(tabs, { id: 'b', hook: 'data' });
assert.ok(fallback.indexOf('data-viz-item-id="b"') < 0, 'sans document : l’id part');
assert.ok(fallback.indexOf('data-viz-item-id="a"') >= 0, 'sans document : le voisin reste');

var pack = '{"type":"gdri-agent-nodes","v":1,"nodes":[{"id":"n1"}]}';
assert.equal(list.looksLikeAgentNodesPack(pack), true);
assert.equal(list.looksLikeAgentNodesPack('Élément supprimé.'), false);
assert.equal(list.stripAgentNodesPack(pack), '');

console.log('viz-nav-list.test.js ok');
