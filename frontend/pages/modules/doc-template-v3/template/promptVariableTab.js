/**
 * Onglet Variable du prompt : champs reponse.* et questions ia.*.
 */

import { fieldKey } from './promptVariables.js?v=variable-1';

function helpOf(object) {
  if (object === 'ia') {
    return 'Question pour le modèle. La valeur est ce qu’il répond, dans ia.champ.';
  }
  return 'Champ de l’objet réponse. Le prompt le cite (reponse.nom). Le résultat du run est ce champ.';
}

function ensureList(page) {
  if (!Array.isArray(page.config.promptVars)) page.config.promptVars = [];
  return page.config.promptVars;
}

export function buildVariablePanel(page) {
  const wrap = document.createElement('div');
  wrap.className = 'prompt-editor-center';
  const title = document.createElement('h3');
  title.className = 'prompt-editor-section-title';
  title.textContent = 'Variables';
  wrap.appendChild(title);
  const hint = document.createElement('p');
  hint.className = 'prompt-editor-hint';
  hint.textContent = 'La question est écrite ici, une seule fois. Le prompt cite le nom. La sortie ne répète pas la liste.';
  wrap.appendChild(hint);

  const list = ensureList(page);
  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'prompt-editor-hint';
    empty.textContent = 'Aucune variable. Crée un champ reponse.nom, ou une question ia.';
    wrap.appendChild(empty);
  }

  list.forEach((row, index) => {
    wrap.appendChild(buildCard(page, row, index));
  });

  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'prompt-editor-save';
  add.textContent = 'Créer une variable';
  add.onclick = () => {
    ensureList(page).push({ object: 'reponse', key: '', text: '' });
    page.rerender();
  };
  wrap.appendChild(add);
  wrap.appendChild(page.buildPreview());
  return wrap;
}

function buildCard(page, row, index) {
  const card = document.createElement('div');
  card.className = 'prompt-var-card';

  const path = document.createElement('code');
  path.className = 'prompt-var-path';
  const paintPath = () => {
    path.textContent = row.object + '.' + (fieldKey(row.key) || '…');
  };
  paintPath();
  card.appendChild(path);

  const objectField = document.createElement('div');
  objectField.className = 'prompt-editor-field';
  const objectLabel = document.createElement('label');
  objectLabel.textContent = 'Objet';
  const select = document.createElement('select');
  [
    ['reponse', 'reponse'],
    ['ia', 'ia']
  ].forEach(([id, name]) => {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = name;
    if (row.object === id) opt.selected = true;
    select.appendChild(opt);
  });
  const help = document.createElement('p');
  help.className = 'prompt-editor-hint';
  help.textContent = helpOf(row.object);
  select.onchange = () => {
    row.object = select.value === 'ia' ? 'ia' : 'reponse';
    help.textContent = helpOf(row.object);
    paintPath();
    page.syncContent();
    page.refreshPreview();
  };
  objectField.appendChild(objectLabel);
  objectField.appendChild(select);
  card.appendChild(objectField);
  card.appendChild(help);

  const keyField = document.createElement('div');
  keyField.className = 'prompt-editor-field';
  const keyLabel = document.createElement('label');
  keyLabel.textContent = 'Champ';
  const keyInput = document.createElement('input');
  keyInput.type = 'text';
  keyInput.value = row.key || '';
  keyInput.placeholder = 'nom';
  keyInput.oninput = () => {
    row.key = keyInput.value;
    paintPath();
    page.syncContent();
    page.refreshPreview();
  };
  keyInput.onblur = () => {
    const next = fieldKey(keyInput.value);
    row.key = next;
    keyInput.value = next;
    paintPath();
    page.syncContent();
    page.refreshPreview();
  };
  keyField.appendChild(keyLabel);
  keyField.appendChild(keyInput);
  card.appendChild(keyField);

  const textField = document.createElement('div');
  textField.className = 'prompt-editor-field';
  const textLabel = document.createElement('label');
  textLabel.textContent = 'Question';
  const area = document.createElement('textarea');
  area.rows = 6;
  area.placeholder = row.object === 'ia'
    ? 'Question posée au modèle'
    : 'détermine à quel schéma le {{text}} correspond\n{{#schemas}}{{nom}}{{/schemas}}';
  area.value = row.text || '';
  area.oninput = () => {
    row.text = area.value;
    page.syncContent();
    page.refreshPreview();
  };
  textField.appendChild(textLabel);
  textField.appendChild(area);
  card.appendChild(textField);

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'prompt-editor-field-del';
  del.textContent = 'Supprimer';
  del.onclick = () => {
    ensureList(page).splice(index, 1);
    page.rerender();
  };
  card.appendChild(del);
  return card;
}
