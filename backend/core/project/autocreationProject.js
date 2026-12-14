/**
 * Projet Autocréation.
 * A0 est le cahier. A00 le frontend, A01 le backend.
 * Sous A00 : A000 la liste, A001 l'éditeur. Sous A01 : A010, A011.
 * Fichier : backend/core/project/autocreationProject.js
 */

const fs = require('fs');
const path = require('path');
const { WORKFLOW_TYPES } = require('./workflowTypes');

const PROJECT_ID = 'autocreation';
const FRONT_LINE = 'Le projet sera écrit en HTML, CSS et JS. Décision 1.';
const SEGMENT_LINE = 'Le travail d\'une page se découpe en segments. Décision 3.';
const SEGMENT_REASON = 'Ces segments disent comment les agents se partagent une page. Ils ne décrivent pas le frontend et ils ne remplacent pas les pages.';
const BACK_LINE = 'L\'API sera écrite en Node, les données en MongoDB. Décision 2.';
const DECISION_REASON = 'Le reste du projet est comme ça.';

function cahier() {
  return [
    '# Autocréation',
    '',
    '## But',
    '',
    'D\'après l\'utilisateur, le but du projet est de créer un système multi-agent. Les agents travaillent ensemble. Ils communiquent par des fichiers de contrat : ce qui entre, ce qui doit sortir.',
    '',
    '## Déroulement',
    '',
    '1. Un agent définit le type de projet. Site web, construction de maison, création d\'image, ou un type nouveau. Il affecte le workflow qui correspond, ou il modifie un workflow déjà là.',
    '2. Si aucun workflow ne convient, un agent est chargé de le créer.',
    '3. Le chef de projet définit les membres de son équipe.',
    '4. Un recruteur crée les agents qui manquent à cette équipe.',
    '5. Le chef confie chaque travail avec un contrat. L\'agent dépose son résultat dans un fichier. L\'agent suivant lit ce fichier, pas tout le projet.',
    '',
    '## Workflows',
    '',
    'Le site web est le premier workflow. Il va de l\'idée à la mise en ligne, en douze étapes. La construction de maison et la création d\'image ont déjà leur place. Elles seront écrites de la même façon.',
    ''
  ].join('\n');
}

function decisionFile(number, title, choice, reason) {
  return [
    `# Décision ${number} — ${title}`,
    '',
    '## Décision',
    '',
    choice,
    '',
    '## Raison',
    '',
    reason || DECISION_REASON,
    '',
    '## Statut',
    '',
    'ACCEPTED',
    ''
  ].join('\n');
}

function writeLevel(dir, node) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${node.id}.json`), `${JSON.stringify(node.contract, null, 2)}\n`);
  fs.writeFileSync(path.join(dir, `${node.id}.md`), node.md);
  if (!node.architecture) return;
  const arch = path.join(dir, 'architecture');
  const decisions = path.join(dir, 'decisions');
  fs.mkdirSync(arch, { recursive: true });
  fs.mkdirSync(decisions, { recursive: true });
  fs.writeFileSync(path.join(arch, 'architecture.md'), `# Architecture\n\n${node.architecture}\n`);
  const entries = node.decisionList || [{
    number: node.decisionNumber,
    title: node.decisionTitle,
    choice: node.decisionChoice,
    file: node.decisionFile,
    reason: node.decisionReason
  }];
  entries.forEach((entry) => {
    fs.writeFileSync(
      path.join(decisions, entry.file),
      decisionFile(entry.number, entry.title, entry.choice, entry.reason)
    );
  });
}

function siteWebWorkflow() {
  return [
    '# Site web',
    '',
    'Statut : actif',
    '',
    'De l\'idée à la mise en ligne. Une étape dépose son résultat. L\'étape suivante lit ce fichier.',
    '',
    '## 1. Idée et objectifs',
    '',
    'Avant d\'écrire, on fixe le but, à qui ça s\'adresse, les fonctions nécessaires, le problème résolu.',
    'Exemple : un site pour réserver une table. L\'utilisateur cherche un restaurant, puis réserve.',
    '',
    '## 2. Cahier des charges',
    '',
    'On décrit le projet : fonctions, pages, utilisateurs et rôles, contraintes, budget, délais, technologies envisagées.',
    'Le résultat est le cahier, A0.',
    '',
    '## 3. Architecture',
    '',
    'On pose la structure : pages, navigation, données, API, front-end, back-end, fichiers.',
    'Le front-end et le back-end deviennent deux dossiers. Les pages sont nommées, pas encore dessinées.',
    '',
    '## 4. Interface',
    '',
    'Avant le code : parcours, wireframes, maquettes, design des pages, version mobile.',
    'Si une page du produit sert déjà de modèle, on la nomme. Sinon on dessine.',
    '',
    '## 5. Front-end',
    '',
    'La partie visible. HTML pour la structure, CSS pour l\'apparence, JS pour les interactions.',
    'Chaque page répond à ses quatre faits : d\'où on vient, ce qui est affiché, ce qu\'on peut faire, le vide et l\'échec.',
    '',
    '## 6. Back-end',
    '',
    'La logique : authentification, utilisateurs, formulaires, API, lecture et écriture des données.',
    '',
    '## 7. Données',
    '',
    'On nomme les données et leurs liens.',
    'Exemple : un utilisateur a un id, un nom, un email. Une réservation pointe vers l\'utilisateur, avec une date.',
    '',
    '## 8. Relier',
    '',
    'Le front-end appelle l\'API. L\'API parle aux données. On écrit quel écran appelle quelle route.',
    '',
    '## 9. Tester',
    '',
    'Fonctions, formulaires, téléphone, tablette, ordinateur, sécurité, performance. On corrige ce qui casse.',
    '',
    '## 10. Sécuriser',
    '',
    'Mots de passe protégés, données validées, permissions, HTTPS, API protégée.',
    '',
    '## 11. Mise en ligne',
    '',
    'Nom de domaine, hébergeur, serveur, code déployé, base en place, HTTPS actif.',
    '',
    '## 12. Maintenir',
    '',
    'Corriger, mettre à jour, surveiller, ajouter une fonction, sauvegarder, revoir la sécurité.',
    ''
  ].join('\n');
}

function todoWorkflow(type) {
  return [`# ${type.title}`, '', `Statut : ${type.status}`, '', 'Même emplacement que le workflow site web. Pas encore écrit.', ''].join('\n');
}

function writeAutocreation(root, entrepriseId) {
  const dir = path.join(root, entrepriseId, PROJECT_ID);
  const a0 = path.join(dir, 'A0');
  fs.mkdirSync(a0, { recursive: true });
  fs.rmSync(path.join(a0, 'architecture'), { recursive: true, force: true });
  fs.rmSync(path.join(a0, 'decisions'), { recursive: true, force: true });
  fs.rmSync(path.join(a0, 'A1-frontend'), { recursive: true, force: true });
  fs.rmSync(path.join(a0, 'A1-backend'), { recursive: true, force: true });

  const meta = { id: PROJECT_ID, name: 'Autocréation', createdAt: '2026-10-06T22:00:00.000Z' };
  fs.writeFileSync(path.join(dir, 'project.json'), `${JSON.stringify(meta, null, 2)}\n`);

  writeLevel(a0, {
    id: 'A0',
    md: cahier(),
    contract: {
      level: 'A0',
      title: 'Autocréation',
      agent: 'redacteur-cahier',
      editors: ['redacteur-cahier'],
      chef: 'chef-de-projet',
      contexte: 'resumeur-contexte',
      inputs: ['la demande de l\'utilisateur'],
      output: 'Un système multi-agent. Les agents travaillent ensemble et communiquent par des fichiers de contrat.',
      discussion: [
        {
          agent: 'redacteur-cahier',
          title: 'Rédacteur du cahier des charges',
          text: 'Cahier déposé. Le but vient de l\'utilisateur : des agents qui se passent des contrats. Un agent pose le type de projet, un autre peut créer le workflow, le chef forme l\'équipe, le recruteur crée les agents qui manquent.'
        },
        {
          agent: 'resumeur-contexte',
          title: 'Résumeur de contexte',
          text: 'Résumé aligné sur le cahier. Je ne l\'ai pas réécrit.'
        }
      ]
    }
  });

  const front = path.join(a0, 'A00');
  writeLevel(front, {
    id: 'A00',
    architecture: `${FRONT_LINE}\n${SEGMENT_LINE}`,
    decisionList: [
      {
        number: 1,
        title: 'Écriture',
        choice: 'HTML, CSS et JS.',
        file: '001-ecriture.md'
      },
      {
        number: 3,
        title: 'Découpage',
        choice: 'Le travail d\'une page se découpe en segments : design, structure, fonctions, données.',
        file: '003-decoupage.md',
        reason: SEGMENT_REASON
      }
    ],
    md: [
      '# Frontend',
      '',
      'Ici, on définit le cadre. Quatre faits. Un fait manque : on le demande. On ne l\'invente pas.',
      '',
      '## Quelle page du produit sert de modèle ?',
      '',
      'On nomme une page déjà là. On ne redessine pas son cadre.',
      'Agents. Menu à gauche, titre, bouton primaire, cartes.',
      '',
      '## Où l\'utilisateur trouve l\'application ?',
      '',
      'On écrit le menu, la section, l\'entrée parente.',
      'Menu de gauche, section Automatiser, sous Agents.',
      '',
      '## Qui peut ouvrir, qui est refusé ?',
      '',
      'On reprend la garde d\'une page déjà là, ou on écrit la règle nouvelle.',
      'Un utilisateur connecté. Même garde que Agents. Sans session, l\'application ne s\'ouvre pas.',
      '',
      '## Quelles pages ?',
      '',
      'On donne un nom par page. Chaque nom est un dossier du niveau 3.',
      'L\'expérience s\'écrit dans ce dossier, à son ouverture : d\'où on vient, ce qui est affiché, ce qu\'on peut faire, ce que dit la page si c\'est vide ou en échec.',
      'Liste.',
      'Éditeur.',
      ''
    ].join('\n'),
    contract: {
      level: 'A00',
      title: 'Frontend',
      agent: 'codeur-frontend',
      order: 0,
      architecture: `${FRONT_LINE} ${SEGMENT_LINE}`,
      decisions: [1, 3],
      inputs: ['A0'],
      output: 'Menu Automatiser, sous Agents. Utilisateur connecté. Design des Agents. Deux pages : liste, éditeur.',
      discussion: [
        {
          agent: 'codeur-frontend',
          title: 'Codeur frontend',
          text: 'Frontend déposé. Cadre : menu Automatiser sous Agents, utilisateur connecté, design des Agents. Pages au niveau 3 : liste, éditeur. Décision 1 : HTML, CSS et JS. Décision 3 : le découpage en segments.'
        }
      ]
    }
  });
  writeLevel(path.join(front, 'A000'), {
    id: 'A000',
    md: [
      '# Liste',
      '',
      'Sur la page, quatre faits. Un fait manque : on le demande. On ne l\'invente pas.',
      '',
      '## D\'où vient-on, où va-t-on ?',
      '',
      'On nomme la page d\'avant et la page d\'après.',
      'Depuis Agents. Vers l\'éditeur.',
      '',
      '## Qu\'est-ce qui est affiché ?',
      '',
      'On liste les faits visibles. Un fait absent de la liste n\'est pas sur la page.',
      'Le nom de chaque projet. Rien d\'autre sur la ligne.',
      '',
      '## Que peut-on faire ?',
      '',
      'Un verbe, un résultat.',
      'Ajouter un projet : un nom, puis l\'éditeur sur le dossier A0.',
      'Ouvrir un nom : l\'éditeur.',
      '',
      '## Que dit la page sinon ?',
      '',
      'Une phrase si c\'est vide. Une phrase si ça échoue. Sinon la question reste ouverte.',
      'Aucun projet : la page le dit.',
      'Échec de chargement : question ouverte.',
      ''
    ].join('\n'),
    contract: {
      level: 'A000',
      title: 'Liste',
      agent: 'codeur-frontend',
      order: 0,
      inputs: ['A00'],
      output: 'Les noms des projets. Ajouter un projet ouvre l\'éditeur sur A0. La page vide le dit.',
      discussion: []
    }
  });
  writeLevel(path.join(front, 'A001'), {
    id: 'A001',
    md: [
      '# Éditeur',
      '',
      'Sur la page, quatre faits. Un fait manque : on le demande. On ne l\'invente pas.',
      '',
      '## D\'où vient-on, où va-t-on ?',
      '',
      'On nomme la page d\'avant et la page d\'après.',
      'Depuis la liste. On reste sur cette page pour ouvrir un dossier.',
      '',
      '## Qu\'est-ce qui est affiché ?',
      '',
      'On liste les faits visibles. Un fait absent de la liste n\'est pas sur la page.',
      'À gauche, les conversations. Une conversation, un sujet.',
      'Au milieu, la conversation en cours. On lit le fil, on écrit en bas.',
      'À droite, le dossier du projet.',
      '',
      '## Que peut-on faire ?',
      '',
      'Un verbe, un résultat.',
      'Écrire dans la conversation en cours.',
      'La conversation aboutit : on l\'archive. Elle quitte le milieu et reste dans la liste, à gauche.',
      'Un nouveau sujet apparaît dans le fil : on propose de le séparer. Une conversation garde un seul sujet.',
      '',
      '## Que dit la page sinon ?',
      '',
      'Une phrase si c\'est vide. Une phrase si ça échoue. Sinon la question reste ouverte.',
      'Comment on sait que la conversation aboutit : question ouverte.',
      'Comment on reconnaît un nouveau sujet : question ouverte.',
      'Échec de chargement : question ouverte.',
      ''
    ].join('\n'),
    contract: {
      level: 'A001',
      title: 'Éditeur',
      agent: 'codeur-frontend',
      order: 1,
      inputs: ['A00', 'A000'],
      output: 'Conversations à gauche, fil en cours au milieu, dossier du projet à droite. Une conversation aboutie s\'archive. Un nouveau sujet propose une séparation.',
      discussion: []
    }
  });

  const back = path.join(a0, 'A01');
  writeLevel(back, {
    id: 'A01',
    architecture: BACK_LINE,
    decisionNumber: 2,
    decisionTitle: 'API',
    decisionChoice: 'Node et MongoDB.',
    decisionFile: '002-api.md',
    md: [
      '# Backend',
      '',
      'Le backend sert l\'éditeur. Il ne dessine pas l\'écran.',
      '',
      'Il liste les projets de l\'entreprise, en crée un, et lit le dossier demandé : son contrat, son texte, et les dossiers enfants.',
      'Chaque dossier est un répertoire. Dedans, un .json pour le contrat et un .md du même nom pour le texte.',
      'Une décision est un fichier numéroté. L\'architecture cite le numéro. La raison reste dans le fichier de décision.',
      '',
      BACK_LINE,
      ''
    ].join('\n'),
    contract: {
      level: 'A01',
      title: 'Backend',
      agent: 'codeur-backend',
      order: 1,
      architecture: BACK_LINE,
      decisions: [2],
      inputs: ['A0'],
      output: 'Liste, création et lecture des dossiers. Contrat .json et texte .md du même nom.',
      discussion: [
        {
          agent: 'codeur-backend',
          title: 'Codeur backend',
          text: 'API déposée. Elle liste, crée et lit les dossiers. Le texte est dans le .md, le contrat dans le .json.'
        }
      ]
    }
  });
  writeLevel(path.join(back, 'A010'), {
    id: 'A010',
    md: [
      '# Routes',
      '',
      'GET /api/projects liste les noms.',
      'POST /api/projects crée un projet à partir d\'un nom.',
      'GET /api/projects/:id?at=A0/A00 lit un dossier.',
      'POST /api/projects/:id/reply enregistre une réponse quand une question est posée.',
      ''
    ].join('\n'),
    contract: {
      level: 'A010',
      title: 'Routes',
      agent: 'codeur-backend',
      order: 0,
      inputs: ['A01'],
      output: 'Lister, créer, lire un dossier, répondre à une question.',
      discussion: []
    }
  });
  writeLevel(path.join(back, 'A011'), {
    id: 'A011',
    md: [
      '# Fichiers',
      '',
      'Les projets sont dans backend/data/projects/{entreprise}/{projet}/.',
      'A0 est le cahier.',
      'A00 est le frontend. A000 la liste, A001 l\'éditeur.',
      'A01 est le backend. A010 les routes, A011 les fichiers.',
      'Un agent lit le .md. Il n\'ouvre le .json que pour le contrat.',
      ''
    ].join('\n'),
    contract: {
      level: 'A011',
      title: 'Fichiers',
      agent: 'codeur-backend',
      order: 1,
      inputs: ['A01'],
      output: 'Un répertoire par niveau, avec le .md et le .json du même nom.',
      discussion: []
    }
  });

  const workflows = path.join(a0, 'workflows');
  fs.mkdirSync(path.join(a0, 'memory'), { recursive: true });
  fs.mkdirSync(path.join(a0, 'contracts'), { recursive: true });
  fs.mkdirSync(workflows, { recursive: true });
  const lines = ['# Workflows', ''];
  WORKFLOW_TYPES.filter((type) => !type.entry).forEach((type) => {
    lines.push(`- ${type.id} : ${type.title} (${type.status})`);
    const body = type.id === 'site-web' ? siteWebWorkflow() : todoWorkflow(type);
    fs.writeFileSync(path.join(workflows, `${type.id}.md`), body);
  });
  fs.writeFileSync(path.join(workflows, 'index.md'), `${lines.join('\n')}\n`);
  fs.writeFileSync(path.join(a0, 'contracts', 'A0.md'), [
    '# Contrat A0',
    '',
    'Entrée : la demande de l\'utilisateur.',
    '',
    'Résultat attendu : un système multi-agent. Les agents travaillent ensemble et communiquent par des fichiers de contrat.',
    ''
  ].join('\n'));
  fs.writeFileSync(path.join(a0, 'memory', 'conversation-summary.md'), [
    '# Résumé',
    '',
    'Le projet est un système multi-agent. Les agents communiquent par fichiers de contrat. A00 fixe le cadre du frontend : menu Automatiser sous Agents, utilisateur connecté, design des Agents. A000 est la liste. A001 est l\'éditeur : conversations à gauche, fil en cours au milieu, dossier du projet à droite. Une conversation aboutie s\'archive. Un sujet par conversation. Un nouveau sujet propose une séparation. Décision 3 : le travail d\'une page se découpe en segments. A01 décrit l\'API et les fichiers. Premier workflow : site web, douze étapes de l\'idée à la mise en ligne.',
    ''
  ].join('\n'));
  return meta;
}

module.exports = { PROJECT_ID, FRONT_LINE, SEGMENT_LINE, SEGMENT_REASON, BACK_LINE, DECISION_REASON, writeAutocreation };
