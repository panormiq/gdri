<?php
/**
 * Console plateforme — Utilisateurs (vue globale).
 */

require_once __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../auth/session.php';
require_once __DIR__ . '/../includes/functions.php';
require_once __DIR__ . '/../includes/jwt-helper.php';
require_once __DIR__ . '/../includes/entity-console-nav.php';

requirePlatformConsoleAccess();

$entities = [];
$allUsers = [];
try {
    $token = getJWTToken();
    $apiBase = rtrim(getApiBaseUrl(), '/');
    if ($token && $apiBase) {
        $ch = curl_init($apiBase . '/entities/context');
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_HTTPHEADER, [
            'Authorization: Bearer ' . $token,
            'Content-Type: application/json',
        ]);
        curl_setopt($ch, CURLOPT_TIMEOUT, 30);
        $raw = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($code >= 200 && $code < 300) {
            $decoded = json_decode((string) $raw, true);
            $payload = $decoded['data'] ?? [];
            $entities = is_array($payload['entities'] ?? null) ? $payload['entities'] : [];
            $allUsers = is_array($payload['users'] ?? null) ? $payload['users'] : [];
        }
    }
} catch (Exception $e) {
    $entities = [];
    $allUsers = [];
}

$platformRoleCatalog = [
    'USER_ENTITY' => [
        'label' => 'Utilisateur',
        'description' => 'Accès aux applications de ses entités. Aucun droit d’administration de la plateforme GDRI.',
    ],
    'ADMIN_ENTITY' => [
        'label' => 'Administrateur d’entité',
        'description' => 'Gère les utilisateurs et la configuration de ses entités. Ne gère pas la plateforme GDRI.',
    ],
    'ADMIN_GDRI' => [
        'label' => 'Administrateur plateforme',
        'description' => 'Droits sur toute la plateforme GDRI : entités, utilisateurs et applications. Identique au compte admin@.',
    ],
    'DEV' => [
        'label' => 'Développeur',
        'description' => 'Accès limité à la console de déploiement. Pas l’administration des entités ni des utilisateurs.',
    ],
];
$currentPlatformUserId = (string) ($_SESSION['user_id'] ?? '');

$page_title = 'Utilisateurs';
require_once __DIR__ . '/../includes/header.php';
renderConsoleLayoutStart(
    'Utilisateurs',
    'Vue globale de tous les comptes plateforme et rattachement aux entités.'
);
?>

<section class="section">
    <div class="container">
        <div class="section-title">
            <h2>Liste des utilisateurs</h2>
            <div class="section-actions">
                <button class="btn btn-secondary" id="createUserBtn" type="button">+ Créer un compte</button>
                <button class="btn btn-primary" id="addUserBtn" type="button">+ Ajouter un utilisateur</button>
            </div>
        </div>

        <div class="users-grid" id="usersGrid">
            <?php if (empty($allUsers)): ?>
                <div class="empty-state">
                    <p>Aucun utilisateur enregistré.</p>
                </div>
            <?php else: ?>
                <?php foreach ($allUsers as $user): ?>
                    <?php
                    $roleKey = (string) ($user['role'] ?? '');
                    $roleLabel = $platformRoleCatalog[$roleKey]['label'] ?? ($roleKey !== '' ? $roleKey : 'Non défini');
                    $isPlatformAdmin = $roleKey === 'ADMIN_GDRI';
                    $isSelf = $currentPlatformUserId !== '' && $currentPlatformUserId === (string) ($user['_id'] ?? '');
                    ?>
                    <div class="user-card">
                        <div class="user-header">
                            <h3><?= htmlspecialchars((string) ($user['email'] ?? '')) ?></h3>
                            <div class="user-actions">
                                <?php if (!$isPlatformAdmin): ?>
                                <button
                                    class="btn-icon delete-user-account"
                                    type="button"
                                    data-user-id="<?= htmlspecialchars((string) $user['_id']) ?>"
                                    data-user-email="<?= htmlspecialchars((string) ($user['email'] ?? '')) ?>"
                                    title="Supprimer définitivement ce compte"
                                >✕</button>
                                <?php endif; ?>
                            </div>
                        </div>
                        <div class="user-details">
                            <p><strong>Rôle plateforme :</strong>
                                <span class="badge <?= $isPlatformAdmin ? 'badge-platform' : 'badge-info' ?>"><?= htmlspecialchars($roleLabel) ?></span>
                                <?php if ($isSelf): ?>
                                    <span class="badge badge-warning">Vous</span>
                                <?php endif; ?>
                            </p>
                            <button
                                class="btn btn-secondary open-platform-role"
                                type="button"
                                data-user-id="<?= htmlspecialchars((string) $user['_id']) ?>"
                                data-user-email="<?= htmlspecialchars((string) ($user['email'] ?? '')) ?>"
                                data-user-role="<?= htmlspecialchars($roleKey) ?>"
                                data-self="<?= $isSelf ? '1' : '0' ?>"
                            >Gérer le rôle</button>
                            <p><strong>Statut :</strong>
                                <span class="badge <?= ($user['status'] ?? '') === 'active' ? 'badge-success' : 'badge-warning' ?>">
                                    <?= ($user['status'] ?? '') === 'active' ? 'Actif' : 'Inactif' ?>
                                </span>
                            </p>
                            <?php
                            $userEntities = [];
                            if (isset($user['entreprises']) && is_array($user['entreprises'])) {
                                foreach ($user['entreprises'] as $entreprise) {
                                    if (!isset($entreprise['entrepriseId'])) {
                                        continue;
                                    }
                                    $entityId = (string) $entreprise['entrepriseId'];
                                    $userEntity = array_filter($entities, function ($e) use ($entityId) {
                                        return (string) $e['_id'] === $entityId;
                                    });
                                    $userEntity = reset($userEntity);
                                    if ($userEntity) {
                                        $userEntities[] = $userEntity['name'] . ' (' . ($entreprise['role'] ?? 'user') . ')';
                                    }
                                }
                            }
                            if (empty($userEntities) && !empty($user['entity_id'])) {
                                $userEntity = array_filter($entities, function ($e) use ($user) {
                                    return (string) $e['_id'] === (string) $user['entity_id'];
                                });
                                $userEntity = reset($userEntity);
                                if ($userEntity) {
                                    $userEntities[] = $userEntity['name'];
                                }
                            }
                            ?>
                            <?php if (!empty($userEntities)): ?>
                                <p><strong>Entité(s) :</strong> <?= htmlspecialchars(implode(', ', $userEntities)) ?></p>
                            <?php endif; ?>
                        </div>
                    </div>
                <?php endforeach; ?>
            <?php endif; ?>
        </div>
    </div>
</section>

<?php renderConsoleLayoutEnd(); ?>

<div class="modal-overlay" id="userModal">
    <div class="modal-content">
        <button class="modal-close" id="closeUserModal" type="button">×</button>
        <div class="modal-header"><h2>Ajouter un utilisateur</h2></div>
        <div class="modal-body">
            <form id="userForm">
                <div class="form-group">
                    <label for="userEntity">Entité *</label>
                    <select id="userEntity" name="entityId" required>
                        <option value="">Sélectionner une entité</option>
                        <?php foreach ($entities as $entity): ?>
                            <option value="<?= htmlspecialchars((string) $entity['_id']) ?>">
                                <?= htmlspecialchars((string) $entity['name']) ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                </div>
                <div class="form-group">
                    <label for="userId">Utilisateur *</label>
                    <select id="userId" name="userId" required>
                        <option value="">Sélectionner d'abord une entité</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="userRole">Rôle dans l'entité *</label>
                    <select id="userRole" name="role" required>
                        <option value="user">Utilisateur</option>
                        <option value="admin">Administrateur</option>
                    </select>
                </div>
                <div class="form-error" id="userFormError"></div>
                <div class="form-success" id="userFormSuccess"></div>
                <div class="modal-actions">
                    <button type="button" class="btn btn-secondary" id="cancelUserForm">Annuler</button>
                    <button type="submit" class="btn btn-primary">Ajouter</button>
                </div>
            </form>
        </div>
    </div>
</div>

<div class="modal-overlay" id="createUserModal">
    <div class="modal-content">
        <button class="modal-close" id="closeCreateUserModal" type="button">×</button>
        <div class="modal-header"><h2>Créer un compte utilisateur</h2></div>
        <div class="modal-body">
            <form id="createUserForm">
                <div class="form-group">
                    <label for="createUserEntity">Entité *</label>
                    <select id="createUserEntity" name="entityId" required>
                        <option value="">Sélectionner une entité</option>
                        <?php foreach ($entities as $entity): ?>
                            <option value="<?= htmlspecialchars((string) $entity['_id']) ?>">
                                <?= htmlspecialchars((string) $entity['name']) ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                </div>
                <div class="form-group">
                    <label for="createUserEmail">Email *</label>
                    <input type="email" id="createUserEmail" name="email" required>
                </div>
                <div class="form-group">
                    <label for="createUserRole">Rôle dans l'entité *</label>
                    <select id="createUserRole" name="role" required>
                        <option value="user">Utilisateur</option>
                        <option value="admin">Administrateur</option>
                    </select>
                </div>
                <div class="form-error" id="createUserFormError"></div>
                <div class="form-success" id="createUserFormSuccess"></div>
                <div class="modal-actions">
                    <button type="button" class="btn btn-secondary" id="cancelCreateUserForm">Annuler</button>
                    <button type="submit" class="btn btn-primary">Envoyer l'invitation</button>
                </div>
            </form>
        </div>
    </div>
</div>

<div class="modal-overlay" id="platformRoleModal">
    <div class="modal-content role-modal">
        <button class="modal-close" id="closePlatformRoleModal" type="button">×</button>
        <div class="modal-header">
            <h2>Rôle plateforme</h2>
            <p id="platformRoleUserEmail"></p>
        </div>
        <div class="modal-body">
            <p class="role-intro">Ce rôle vaut pour toute la plateforme GDRI. Il ne change pas le rôle du compte dans chaque entité.</p>
            <div id="platformRoleChoices"></div>
            <p class="role-self-note" id="platformRoleSelfNote" hidden>Vous ne pouvez pas modifier votre propre rôle depuis cette fiche.</p>
            <div class="form-error" id="platformRoleError"></div>
            <div class="form-success" id="platformRoleSuccess"></div>
            <div class="modal-actions">
                <button type="button" class="btn btn-secondary" id="cancelPlatformRole">Annuler</button>
                <button type="button" class="btn btn-primary" id="savePlatformRole">Enregistrer</button>
            </div>
        </div>
    </div>
</div>

<style>
.section-actions { display: flex; gap: 10px; flex-wrap: wrap; }
.section-title { display: flex; justify-content: space-between; align-items: center; }
.users-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: var(--spacing-lg); margin-top: var(--spacing-lg); }
.user-card { background: white; border-radius: 8px; padding: var(--spacing-lg); box-shadow: 0 2px 4px rgba(0,0,0,0.1); border: 1px solid var(--color-light); }
.user-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--spacing-md); padding-bottom: var(--spacing-md); border-bottom: 1px solid var(--color-light); }
.user-header h3 { margin: 0; color: var(--color-primary); font-size: 1rem; word-break: break-all; }
.btn-icon { background: none; border: none; font-size: 1.2rem; cursor: pointer; padding: 4px; border-radius: 4px; }
.btn-icon:hover { background: var(--color-light); }
.badge { display: inline-block; padding: 4px 12px; border-radius: 12px; font-size: 0.85rem; font-weight: 600; }
.badge-success { background: #d4edda; color: #155724; }
.badge-warning { background: #fff3cd; color: #856404; }
.badge-info { background: #d1ecf1; color: #0c5460; }
.badge-platform { background: #d6d8fb; color: #2c2f7a; }
.open-platform-role { margin: 0 0 12px; }
.role-modal { max-width: 560px; }
.role-intro { margin-top: 0; color: var(--color-gray); }
.role-choice { display: block; border: 1px solid var(--color-light); border-radius: 8px; padding: 12px 14px; margin-bottom: 8px; cursor: pointer; }
.role-choice.is-selected { border-color: #3b4cca; background: #f4f5ff; }
.role-choice input { margin-right: 8px; }
.role-choice p { margin: 6px 0 0 24px; color: #555; font-size: 0.9rem; }
.role-self-note { margin: 8px 0 0; color: #856404; }
.empty-state { text-align: center; padding: var(--spacing-xl); color: var(--color-gray); }
.modal-actions { display: flex; justify-content: flex-end; gap: var(--spacing-md); margin-top: var(--spacing-lg); }
</style>

<script>
document.addEventListener('DOMContentLoaded', function() {
    const apiBaseUrl = '<?php echo getApiBaseUrl(); ?>';
    const jwtToken = '<?php echo getJWTToken(); ?>';
    const platformRoles = <?= json_encode(array_values(array_map(function ($key, $meta) {
        return ['key' => $key, 'label' => $meta['label'], 'description' => $meta['description']];
    }, array_keys($platformRoleCatalog), $platformRoleCatalog)), JSON_UNESCAPED_UNICODE) ?>;
    let platformRoleTarget = null;

    const openModal = (id) => { document.getElementById(id).style.display = 'flex'; };
    const closeModal = (id) => { document.getElementById(id).style.display = 'none'; };

    document.getElementById('addUserBtn').addEventListener('click', () => openModal('userModal'));
    document.getElementById('createUserBtn').addEventListener('click', () => openModal('createUserModal'));
    document.getElementById('closeUserModal').addEventListener('click', () => closeModal('userModal'));
    document.getElementById('cancelUserForm').addEventListener('click', () => closeModal('userModal'));
    document.getElementById('closeCreateUserModal').addEventListener('click', () => closeModal('createUserModal'));
    document.getElementById('cancelCreateUserForm').addEventListener('click', () => closeModal('createUserModal'));

    ['userModal', 'createUserModal', 'platformRoleModal'].forEach((id) => {
        document.getElementById(id).addEventListener('click', function(e) {
            if (e.target === this) closeModal(id);
        });
    });

    function renderPlatformRoleChoices(currentRole, locked) {
        const box = document.getElementById('platformRoleChoices');
        box.innerHTML = '';
        platformRoles.forEach((role) => {
            const label = document.createElement('label');
            label.className = 'role-choice' + (role.key === currentRole ? ' is-selected' : '');
            const input = document.createElement('input');
            input.type = 'radio';
            input.name = 'platformRole';
            input.value = role.key;
            input.checked = role.key === currentRole;
            input.disabled = locked;
            input.addEventListener('change', function() {
                box.querySelectorAll('.role-choice').forEach((el) => el.classList.remove('is-selected'));
                label.classList.add('is-selected');
            });
            const title = document.createElement('strong');
            title.textContent = role.label;
            const description = document.createElement('p');
            description.textContent = role.description;
            label.appendChild(input);
            label.appendChild(title);
            label.appendChild(description);
            box.appendChild(label);
        });
    }

    function openPlatformRole(button) {
        platformRoleTarget = {
            id: button.getAttribute('data-user-id'),
            email: button.getAttribute('data-user-email') || '',
            role: button.getAttribute('data-user-role') || '',
            self: button.getAttribute('data-self') === '1'
        };
        document.getElementById('platformRoleUserEmail').textContent = platformRoleTarget.email;
        document.getElementById('platformRoleError').style.display = 'none';
        document.getElementById('platformRoleSuccess').style.display = 'none';
        document.getElementById('platformRoleSelfNote').hidden = !platformRoleTarget.self;
        document.getElementById('savePlatformRole').disabled = platformRoleTarget.self;
        renderPlatformRoleChoices(platformRoleTarget.role, platformRoleTarget.self);
        openModal('platformRoleModal');
    }

    document.getElementById('closePlatformRoleModal').addEventListener('click', () => closeModal('platformRoleModal'));
    document.getElementById('cancelPlatformRole').addEventListener('click', () => closeModal('platformRoleModal'));
    document.getElementById('savePlatformRole').addEventListener('click', async function() {
        if (!platformRoleTarget || platformRoleTarget.self) return;
        const selected = document.querySelector('input[name="platformRole"]:checked');
        const formError = document.getElementById('platformRoleError');
        const formSuccess = document.getElementById('platformRoleSuccess');
        formError.style.display = 'none';
        formSuccess.style.display = 'none';
        if (!selected) {
            formError.textContent = 'Choisissez un rôle plateforme.';
            formError.style.display = 'block';
            return;
        }
        this.disabled = true;
        const response = await fetch(apiBaseUrl + '/users/' + encodeURIComponent(platformRoleTarget.id) + '/platform-role', {
            method: 'PUT',
            headers: { 'Authorization': 'Bearer ' + jwtToken, 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ role: selected.value })
        });
        const data = await response.json();
        this.disabled = false;
        if (!response.ok || !data.success) {
            formError.textContent = data.message || 'Erreur lors de l’enregistrement';
            formError.style.display = 'block';
            return;
        }
        formSuccess.textContent = data.message || 'Rôle enregistré';
        formSuccess.style.display = 'block';
        setTimeout(() => window.location.reload(), 700);
    });

    async function loadAvailableUsers(entityId) {
        const userIdSelect = document.getElementById('userId');
        userIdSelect.innerHTML = '<option value="">Chargement...</option>';
        const response = await fetch(apiBaseUrl + '/users/available?entityId=' + encodeURIComponent(entityId), {
            headers: { 'Authorization': 'Bearer ' + jwtToken },
            credentials: 'include'
        });
        const data = await response.json();
        if (!response.ok) {
            userIdSelect.innerHTML = '<option value="">Erreur de chargement</option>';
            return;
        }
        userIdSelect.innerHTML = '<option value="">Sélectionner un utilisateur</option>';
        (data.data || []).forEach((user) => {
            const option = document.createElement('option');
            option.value = user._id;
            option.textContent = user.email + (user.username ? ' (' + user.username + ')' : '');
            userIdSelect.appendChild(option);
        });
    }

    document.getElementById('userEntity').addEventListener('change', function() {
        if (this.value) loadAvailableUsers(this.value);
    });

    document.getElementById('userForm').addEventListener('submit', async function(e) {
        e.preventDefault();
        const formError = document.getElementById('userFormError');
        const formSuccess = document.getElementById('userFormSuccess');
        formError.style.display = 'none';
        formSuccess.style.display = 'none';
        const entityId = document.getElementById('userEntity').value;
        const userId = document.getElementById('userId').value;
        const role = document.getElementById('userRole').value;
        const response = await fetch(apiBaseUrl + '/entities/' + entityId + '/users', {
            method: 'POST',
            headers: { 'Authorization': 'Bearer ' + jwtToken, 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ userId, role })
        });
        const data = await response.json();
        if (!response.ok) {
            formError.textContent = data.message || 'Erreur';
            formError.style.display = 'block';
            return;
        }
        formSuccess.textContent = data.message || 'Utilisateur ajouté';
        formSuccess.style.display = 'block';
        setTimeout(() => window.location.reload(), 800);
    });

    document.getElementById('createUserForm').addEventListener('submit', async function(e) {
        e.preventDefault();
        const formError = document.getElementById('createUserFormError');
        const formSuccess = document.getElementById('createUserFormSuccess');
        formError.textContent = '';
        formSuccess.textContent = '';
        const entityId = document.getElementById('createUserEntity').value;
        const email = document.getElementById('createUserEmail').value.trim();
        const role = document.getElementById('createUserRole').value;
        const response = await fetch(apiBaseUrl + '/users', {
            method: 'POST',
            headers: { 'Authorization': 'Bearer ' + jwtToken, 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ entityId, email, role })
        });
        const data = await response.json();
        if (!response.ok || !data.success) {
            formError.textContent = data.message || 'Erreur';
            return;
        }
        formSuccess.textContent = data.message || 'Invitation envoyée';
        setTimeout(() => window.location.reload(), 800);
    });

    document.addEventListener('click', async function(e) {
        const roleButton = e.target.closest('.open-platform-role');
        if (roleButton) {
            openPlatformRole(roleButton);
            return;
        }

        const button = e.target.closest('.delete-user-account');
        if (!button) return;
        const userId = button.getAttribute('data-user-id');
        const userEmail = button.getAttribute('data-user-email') || 'cet utilisateur';
        if (!confirm('Supprimer définitivement le compte "' + userEmail + '" ?')) return;
        const response = await fetch(apiBaseUrl + '/users/' + encodeURIComponent(userId), {
            method: 'DELETE',
            headers: { 'Authorization': 'Bearer ' + jwtToken, 'Content-Type': 'application/json' },
            credentials: 'include'
        });
        const data = await response.json();
        if (!response.ok || !data.success) {
            alert(data.message || 'Erreur lors de la suppression');
            return;
        }
        window.location.reload();
    });
});
</script>

<?php require_once __DIR__ . '/../includes/footer.php'; ?>
