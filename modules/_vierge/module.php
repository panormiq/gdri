<?php
/**
 * Manifeste du module.
 *
 * Ce fichier n'est pas lu tant que le dossier s'appelle _vierge
 * (les dossiers préfixés par _ sont ignorés).
 *
 * Après copie, alignez id sur le nom du dossier.
 * view_url pointe vers la page copiée dans frontend/pages/modules/.
 *
 * Clés optionnelles — ne les ajoutez que si la page existe :
 *   'admin_entity' => [
 *       'config_url' => 'pages/modules/vierge-config-entity.php',
 *       'config_label' => 'Configurer le module (entité)',
 *   ],
 *   'user' => [
 *       'config_url' => 'pages/modules/vierge-config-user.php',
 *       'config_label' => 'Configurer le module (profil)',
 *   ],
 */

return [
    'id' => 'vierge',
    'name' => 'Module vierge',
    'description' => 'Gabarit. Remplacez ce texte par ce que fait le module.',
    'icon' => '🧩',
    'view_url' => 'pages/modules/vierge.php',
    'view_label' => 'Ouvrir le module',
];
