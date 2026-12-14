<?php
/**
 * Ancienne page Contact.
 * Le formulaire unique est désormais la page audit.
 */

require_once '../config/config.php';
require_once '../includes/functions.php';

redirect(url('pages/audit.php'));
