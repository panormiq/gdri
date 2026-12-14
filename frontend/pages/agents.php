<?php
/**
 * Page Nos Agents IA - GDRI
 * Fichier : pages/agents.php
 */

require_once '../config/config.php';
require_once '../auth/session.php';
require_once '../includes/functions.php';

$page_title = 'Cas concrets d’automatisation';
$extra_styles = [url('assets/css/public-site.css')];

require_once '../includes/header.php';
?>

<main class="public-site">
<section class="hero public-hero public-hero--compact">
    <div class="container">
        <div class="hero-content">
            <span class="eyebrow">Cas concrets</span>
            <h1>Ce que l’automatisation change au quotidien</h1>
            <p class="hero-description">
                Nous ne partons pas d’un catalogue d’outils. Nous partons d’une tâche qui prend du temps,
                puis nous construisons la réponse adaptée à vos règles métier.
            </p>
            <div class="hero-actions">
                <a href="<?php echo url('pages/audit.php'); ?>" class="btn btn-primary">Étudier mon cas</a>
                <a href="<?php echo url('pages/audit.php'); ?>" class="btn btn-secondary">Nous écrire</a>
            </div>
        </div>
    </div>
</section>

<section class="section case-detail-section">
    <div class="container">
        <div class="case-detail-list">
            <article class="case-detail">
                <div class="case-detail-heading">
                    <span class="case-number">01</span>
                    <h2>Trier les e-mails et traiter les urgences</h2>
                </div>
                <div class="case-detail-columns">
                    <div><h3>La situation</h3><p>Une boîte partagée reçoit des demandes très différentes. L’équipe lit tout, transfère manuellement et risque de répondre trop tard aux sujets prioritaires.</p></div>
                    <div><h3>Ce qui peut être automatisé</h3><p>Reconnaître le motif, repérer le niveau d’urgence, orienter vers le bon service et préparer une réponse à valider.</p></div>
                    <div><h3>Le résultat recherché</h3><p>Une file de traitement plus claire, des délais mieux maîtrisés et une équipe qui garde la décision finale.</p></div>
                </div>
            </article>

            <article class="case-detail">
                <div class="case-detail-heading">
                    <span class="case-number">02</span>
                    <h2>Exploiter les informations de vos documents</h2>
                </div>
                <div class="case-detail-columns">
                    <div><h3>La situation</h3><p>Des pièces reçues en PDF, Word ou image doivent être ouvertes, vérifiées puis saisies dans un tableau ou un logiciel métier.</p></div>
                    <div><h3>Ce qui peut être automatisé</h3><p>Identifier le type de document, extraire les champs utiles, signaler les données manquantes et préparer l’intégration.</p></div>
                    <div><h3>Le résultat recherché</h3><p>Moins de ressaisie, une information structurée et des anomalies visibles avant validation.</p></div>
                </div>
            </article>

            <article class="case-detail">
                <div class="case-detail-heading">
                    <span class="case-number">03</span>
                    <h2>Alléger les tâches administratives répétitives</h2>
                </div>
                <div class="case-detail-columns">
                    <div><h3>La situation</h3><p>Copier des données, renommer des fichiers, relancer un interlocuteur ou mettre à jour un statut prend quelques minutes, mais revient sans cesse.</p></div>
                    <div><h3>Ce qui peut être automatisé</h3><p>Déclencher une suite d’actions à partir de règles précises, avec contrôles, journal d’exécution et étapes de validation.</p></div>
                    <div><h3>Le résultat recherché</h3><p>Des processus réguliers, traçables et moins dépendants des manipulations manuelles.</p></div>
                </div>
            </article>

            <article class="case-detail">
                <div class="case-detail-heading">
                    <span class="case-number">04</span>
                    <h2>Surveiller les réseaux sociaux sans tout lire</h2>
                </div>
                <div class="case-detail-columns">
                    <div><h3>La situation</h3><p>Les notifications, commentaires et messages sont nombreux. Un signal sensible ou une demande importante peut être noyé dans le flux.</p></div>
                    <div><h3>Ce qui peut être automatisé</h3><p>Collecter les événements autorisés, les qualifier selon vos critères et alerter la bonne personne lorsqu’une action est nécessaire.</p></div>
                    <div><h3>Le résultat recherché</h3><p>Une veille ciblée et réactive, sans demander à l’équipe de surveiller chaque canal en permanence.</p></div>
                </div>
            </article>
        </div>
    </div>
</section>

<section class="section section-alt">
    <div class="container">
        <div class="cta-inline">
            <div>
                <span class="eyebrow">Votre situation est différente&nbsp;?</span>
                <h2>Décrivez-nous votre processus</h2>
                <p>L’audit sert précisément à comprendre vos contraintes, vos outils et le rôle que votre équipe doit conserver.</p>
            </div>
            <a href="<?php echo url('pages/audit.php'); ?>" class="btn btn-primary btn-large">Demander un audit</a>
        </div>
    </div>
</section>
</main>

<?php require_once '../includes/footer.php'; ?>

