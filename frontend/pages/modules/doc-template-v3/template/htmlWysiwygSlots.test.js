const assert = require('assert');

async function run() {
  const { toVisualHtml, HTML_SLOTS, editorSourceHtml, stripEditorChrome, slotInnerOf, readSlotInners } = await import('./htmlWysiwygSlots.js');
  const visual = toVisualHtml('<h1>{{page_title}}</h1>{{cards_html}}{{clients.nom}}');
  assert.ok(visual.indexOf('data-slot="page_title"') >= 0);
  assert.ok(visual.indexOf('Titre de la page') >= 0);
  assert.ok(visual.indexOf('data-slot="cards_html"') >= 0);
  assert.ok(visual.indexOf('data-slot="clients.nom"') >= 0);
  assert.ok(visual.indexOf('wys-slot-html') >= 0);
  assert.ok(visual.indexOf('viz-card-hit') >= 0);
  assert.ok(visual.indexOf('data-viz-page="creer"') >= 0);
  assert.ok(HTML_SLOTS.cards_html);
  const catalog = '<article class="agent-viz-layout">ok</article>';
  assert.equal(
    editorSourceHtml('<div class="page-wrapper">A4</div>', catalog),
    catalog
  );
  assert.equal(typeof stripEditorChrome, 'function');
  assert.equal(editorSourceHtml(catalog, '<article>other</article>'), catalog);
  const withNav = '<article class="agent-viz-layout"><nav class="viz-app-nav">n</nav></article>';
  const withSave = '<article class="agent-viz-layout"><nav class="viz-app-nav"><button data-viz-crud="save">Sauver</button></nav></article>';
  assert.equal(editorSourceHtml(catalog, withNav), withNav);
  assert.equal(editorSourceHtml(withNav, catalog), withNav);
  assert.equal(editorSourceHtml(withNav, withSave), withSave);
  const mail = '<!DOCTYPE html><p>ATV320U15N4B {{greeting}}</p>';
  assert.equal(editorSourceHtml(mail, catalog), mail);
  const visualMail = toVisualHtml('<img src="{{logo}}" alt="Logo"><img src="{{photo}}" alt="ATV">');
  assert.ok(visualMail.indexOf('data-mail-src="logo"') >= 0);
  assert.ok(visualMail.indexOf('data-mail-src="photo"') >= 0);
  assert.ok(visualMail.indexOf('logo-gdri.png') >= 0);
  assert.ok(visualMail.indexOf('atv320u15n4b.jpg') >= 0);
  assert.equal(visualMail.indexOf('src="<span') >= 0, false);
  const fiche = toVisualHtml('{{items_html}}');
  assert.ok(fiche.indexOf('Sauver') >= 0);
  assert.ok(fiche.indexOf('Supprimer') >= 0);
  const form = toVisualHtml('{{form_html}}');
  assert.ok(form.indexOf('Enregistrer') >= 0);
  assert.ok(form.indexOf('data-viz-crud="create"') >= 0);
  assert.equal(slotInnerOf({ items_html: '<p>vide</p>' }, 'items_html'), '<p>vide</p>');
  assert.ok(slotInnerOf({}, 'items_html').indexOf('viz-item') >= 0);
  const emptySlot = toVisualHtml('{{items_html}}', { items_html: '' });
  assert.equal(emptySlot.indexOf('viz-item') < 0, true);
  const fakeRoot = {
    querySelectorAll(sel) {
      if (String(sel).indexOf('wys-slot-html') < 0) return [];
      return [{
        getAttribute(name) { return name === 'data-slot' ? 'items_html' : ''; },
        cloneNode() {
          return {
            innerHTML: '<div class="viz-item"></div>',
            querySelectorAll() { return []; }
          };
        }
      }];
    }
  };
  assert.equal(readSlotInners(fakeRoot).items_html, '<div class="viz-item"></div>');
  console.log('htmlWysiwygSlots.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
