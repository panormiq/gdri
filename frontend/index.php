<?php
/**
 * Page d'accueil - GDRI
 * Fichier : index.php
 */

require_once 'config/config.php';
require_once 'auth/session.php';
require_once 'includes/functions.php';

$page_title = 'Cinq solutions d’automatisation';
$page_description = 'Cinq solutions concrètes : prospects, administratif, tableaux de bord, assistant IA et logiciel métier. Prix indicatif, tarif réel suivant devis.';
$extra_styles = [url('assets/css/public-site.css')];

require_once 'includes/header.php';
?>

<main class="public-site">
<!-- Section Hero -->
<section class="hero public-hero">
    <div class="container">
        <div class="hero-content">
            <span class="eyebrow">Solutions</span>
            <h1>Les projets qui rapportent le plus</h1>
            <p class="hero-description">
                Cinq solutions concrètes, du premier flux automatisé jusqu’au logiciel métier.
                Prix indicatif, tarif réel suivant devis.
            </p>
            <div class="hero-actions">
                <a href="#solutions" class="btn btn-primary btn-large">Voir les cinq solutions</a>
                <a href="<?php echo url('pages/audit.php'); ?>" class="btn btn-secondary btn-large">Nous écrire</a>
            </div>
        </div>
    </div>
</section>

<section class="section" id="solutions">
    <div class="container">
        <div class="section-title">
            <span class="eyebrow">Cinq solutions</span>
            <h2>Ce que nous mettons en place</h2>
            <p>Prix indicatif. Tarif réel suivant devis.</p>
        </div>

        <div class="offer-list">
            <article class="offer-card">
                <span class="case-number">01</span>
                <div class="offer-copy">
                    <h3>Automatisation des prospects</h3>
                    <p>Collecte des prospects, enrichissement, CRM, notifications et relances.</p>
                    <p class="offer-action"><a class="text-link" href="<?php echo url('pages/audit.php'); ?>?demande=prospects">Demander un devis</a></p>
                </div>
                <p class="offer-price"><span>Prix indicatif</span>500 à 1&nbsp;200&nbsp;€ <small>et plus</small></p>
            </article>

            <article class="offer-card">
                <span class="case-number">02</span>
                <div class="offer-copy">
                    <h3>Automatisation administrative</h3>
                    <p>Génération de documents, classement, extraction de données et notifications.</p>
                    <p class="offer-action"><a class="text-link" href="<?php echo url('pages/audit.php'); ?>?demande=administratif">Demander un devis</a></p>
                </div>
                <p class="offer-price"><span>Prix indicatif</span>400 à 1&nbsp;000&nbsp;€ <small>et plus</small></p>
            </article>

            <article class="offer-card">
                <span class="case-number">03</span>
                <div class="offer-copy">
                    <h3>Tableaux de bord automatisés</h3>
                    <p>Récupération de données, calculs, rapports et indicateurs.</p>
                    <p class="offer-action"><a class="text-link" href="<?php echo url('pages/audit.php'); ?>?demande=tableaux">Demander un devis</a></p>
                </div>
                <p class="offer-price"><span>Prix indicatif</span>500 à 1&nbsp;500&nbsp;€ <small>et plus</small></p>
            </article>

            <article class="offer-card">
                <span class="case-number">04</span>
                <div class="offer-copy">
                    <h3>Assistant IA pour entreprise</h3>
                    <p>Recherche dans les documents, réponses aux questions internes et assistance client.</p>
                    <p class="offer-action"><a class="text-link" href="<?php echo url('pages/audit.php'); ?>?demande=assistant">Demander un devis</a></p>
                </div>
                <p class="offer-price"><span>Prix indicatif</span>700 à 2&nbsp;000&nbsp;€ <small>et plus</small></p>
            </article>

            <article class="offer-card">
                <span class="case-number">05</span>
                <div class="offer-copy">
                    <h3>Logiciel métier personnalisé</h3>
                    <p>Une petite application adaptée aux processus d’une entreprise.</p>
                    <p class="offer-action"><a class="text-link" href="<?php echo url('pages/audit.php'); ?>?demande=logiciel">Demander un devis</a></p>
                </div>
                <p class="offer-price"><span>Prix indicatif</span>1&nbsp;000 à 3&nbsp;000&nbsp;€ <small>et plus</small></p>
            </article>
        </div>
    </div>
</section>

<!-- Section Méthode -->
<section class="section section-alt">
    <div class="container">
        <div class="section-title">
            <span class="eyebrow">Notre méthode</span>
            <h2>Partir du terrain, pas de la technologie</h2>
        </div>
        
        <div class="method-grid">
            <article class="method-step">
                <span>1</span>
                <h3>Observer</h3>
                <p>Nous décrivons avec vous le processus actuel, ses volumes et ses points de blocage.</p>
            </article>
            <article class="method-step">
                <span>2</span>
                <h3>Prioriser</h3>
                <p>Nous distinguons les gains rapides des chantiers qui demandent plus de préparation.</p>
            </article>
            <article class="method-step">
                <span>3</span>
                <h3>Expérimenter</h3>
                <p>Nous validons la solution sur un périmètre maîtrisé avant de l’étendre.</p>
            </article>
        </div>
    </div>
</section>

<section class="section" id="contact">
    <div class="container">
        <div class="section-title">
            <span class="eyebrow">Contact</span>
            <h2>Parler d’un projet</h2>
            <p>Le formulaire s’adapte à votre demande. Le tarif réel est fixé suivant devis.</p>
        </div>
        <div class="section-action">
            <a href="<?php echo url('pages/audit.php'); ?>" class="btn btn-primary btn-large">Décrire mon besoin</a>
        </div>
    </div>
</section>
</main>

<?php require_once 'includes/footer.php'; ?>

