/**
 * Création / retrait des templates HTML des pages extra du projet.
 */

import {
  addPage,
  isExtraPageProdId,
  pageProdIdOf,
  siblingByProdId
} from './crudProject.js?v=7';
import { emptyPageHtml } from './crudPageHtml.js?v=1';

export function newPageOf(project, label) {
  const next = addPage(project, label);
  const page = next.pages[next.pages.length - 1];
  return { project: next, page };
}

export function extraPagesOf(project) {
  return ((project && project.pages) || []).filter((p) => isExtraPageProdId(pageProdIdOf(p)));
}

export function missingExtraPages(project, siblings) {
  return extraPagesOf(project).filter((p) => !siblingByProdId(siblings, pageProdIdOf(p)));
}

export function removedExtraSiblings(project, siblings) {
  const keep = {};
  extraPagesOf(project).forEach((p) => { keep[pageProdIdOf(p)] = true; });
  return (siblings || []).filter((t) => {
    const id = String((t && t.productionTemplateId) || '');
    return isExtraPageProdId(id) && !keep[id];
  });
}

export function pageCreatePayload(page, project, shellHtml) {
  return {
    name: String((page && page.label) || 'Page'),
    kind: 'html',
    content: emptyPageHtml(page, project, shellHtml),
    productionTemplateId: pageProdIdOf(page),
    blockContract: { brickId: 'visualization', version: '1.0.0' },
    fills: { body: true },
    generalStyles: { crudProject: project }
  };
}
