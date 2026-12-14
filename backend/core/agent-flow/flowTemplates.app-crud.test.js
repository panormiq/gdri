const assert = require('assert');
const { appCrudAgentTemplate, TEMPLATES, TEMPLATE_CATALOG } = require('./flowTemplates');

assert.equal(typeof TEMPLATES['agent-app-crud'], 'function');
assert.ok(TEMPLATE_CATALOG.some((t) => t.id === 'agent-app-crud'));

const flow = appCrudAgentTemplate('ent-1');
assert.equal(flow.templateId, 'agent-app-crud');
assert.equal(flow.trigger.config.mode, 'open');
assert.equal(flow.trigger.config.openScope, 'app');
assert.equal(flow.app.publish, 'auto');

const nodes = flow.canvas.nodes;
const bySlug = {};
nodes.forEach((n) => { bySlug[n.slug] = n; });

assert.equal(bySlug.declencher.config.mode, 'open');
assert.equal(bySlug.logos.brickId, 'data');
assert.equal(bySlug.collection.brickId, 'data');
assert.equal(bySlug.champs.brickId, 'action');
assert.equal(bySlug.page.config.visualizationId, 'page-layout');
assert.equal(bySlug.liste.config.visualizationId, 'collection-tabs');
assert.equal(bySlug.liste.config.surface, 'data');
assert.equal(bySlug.liste.config.clickNav, 'tab');
assert.equal(bySlug.liste.config.map.collection, 'collection');
assert.equal(bySlug.liste.config.collectionSourceSlug, 'collection');
assert.equal(bySlug.formulaire.config.visualizationId, 'collection-form');
assert.equal(bySlug.formulaire.config.surface, 'form');
assert.deepEqual(bySlug.liste.nextPortIds.create, [bySlug.formulaire.id]);
assert.equal(bySlug.creer.config.mode, 'button');
assert.equal(bySlug.creer.config.buttonTarget, bySlug.liste.id + ':create');
assert.deepEqual(bySlug.creer.nextIds, [bySlug.fiche.id]);
assert.equal(bySlug.fiche.brickId, 'action');
assert.ok((bySlug.fiche.config.variables || []).some((v) => v.key === 'name'));
assert.equal(bySlug.fiche.config.values.name, '{{name}}');
assert.deepEqual(bySlug.fiche.nextIds, [bySlug.enregistrer.id]);
assert.equal(bySlug.enregistrer.config.provider, 'collection');
assert.equal(bySlug.enregistrer.config.writeMode, 'insert');
assert.equal(bySlug.enregistrer.config.mapping.name, 'fiche.name');
assert.equal(bySlug.enregistrer.config.mapping.note, 'fiche.note');
assert.equal(bySlug.modifier.config.mode, 'button');
assert.equal(bySlug.modifier.config.buttonTarget, bySlug.liste.id + ':save');
assert.deepEqual(bySlug.modifier.nextIds, [bySlug.fiche_modif.id]);
assert.ok((bySlug.fiche_modif.config.variables || []).some((v) => v.key === 'id'));
assert.equal(bySlug.fiche_modif.config.values.id, '{{id}}');
assert.deepEqual(bySlug.fiche_modif.nextIds, [bySlug.mettre_a_jour.id]);
assert.equal(bySlug.mettre_a_jour.config.writeMode, 'update');
assert.equal(bySlug.mettre_a_jour.config.matchField, 'id');
assert.equal(bySlug.mettre_a_jour.config.mapping.name, 'fiche_modif.name');
assert.equal(bySlug.mettre_a_jour.config.mapping.matchValue, 'fiche_modif.id');
assert.equal(bySlug.supprimer.config.buttonTarget, bySlug.liste.id + ':delete');
assert.deepEqual(bySlug.supprimer.nextIds, [bySlug.fiche_suppr.id]);
assert.equal(bySlug.effacer.config.writeMode, 'delete');
assert.equal(bySlug.effacer.config.matchField, 'id');
assert.equal(bySlug.effacer.config.mapping.matchValue, 'fiche_suppr.id');
assert.deepEqual((flow.app.pages || []).map((p) => p.id), ['accueil', 'focus', 'creer']);
assert.ok((flow.app.pages || []).some((p) => p.title === 'Accueil'));
assert.ok((bySlug.collection.config.modelFields || []).some((f) => f.key === 'logo' && f.display === 'image'));
assert.ok((flow.steps || []).some((s) => s.id === bySlug.formulaire.id));
assert.ok(!(bySlug.champs.nextIds || []).includes(bySlug.formulaire.id), 'le formulaire ne s’empile pas à l’ouverture');

const logoField = (bySlug.champs.config.variables || []).find((v) => v.key === 'logo');
assert.ok(logoField && logoField.fill === 'choice');
assert.equal(logoField.choice.sourceSlug, 'logos');
assert.ok((bySlug.champs.config.variables || []).some((v) => v.key === 'logoImport'));
assert.ok((bySlug.champs.config.variables || []).some((v) => v.key === 'item_name'));
assert.ok((bySlug.champs.config.variables || []).some((v) => v.key === 'item_name_plural'));
assert.equal(bySlug.page.config.map.item_name, 'champs.item_name');
assert.ok(bySlug.logos.config.modelRows.length >= 3);

const trigger = bySlug.declencher;
assert.ok(trigger.nextIds.indexOf(bySlug.logos.id) >= 0);
assert.ok(trigger.nextIds.indexOf(bySlug.collection.id) >= 0);
assert.ok(bySlug.champs.nextIds.indexOf(bySlug.page.id) >= 0);
assert.ok(bySlug.champs.nextIds.indexOf(bySlug.liste.id) >= 0);

console.log('flowTemplates.app-crud.test.js ok');
