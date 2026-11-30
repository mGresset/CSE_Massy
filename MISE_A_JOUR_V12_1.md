# CSE Studio V12.1.0 — Revue de finition

## Périmètre
Mise à jour incrémentale de la V12.0, sans migration du schéma de stockage. Les activités, paramètres, personnalisations, plannings, imports Vie du CSE, sauvegardes et MEL restent pris en charge. La charte existante reste le réglage par défaut.

## Corrections de présentation
- Écrans : navigation entièrement visible sur plusieurs lignes si nécessaire, hauteur d’en-tête répercutée dans le positionnement des panneaux, grille responsive, retour à la ligne des boutons et libellés, dimensions minimales des champs, boîtes de dialogue adaptatives, colonnes et dates du planning alignées, montants calculés alignés à droite, cartes MEL adaptées aux écrans intermédiaires. Le tableau du planning conserve un défilement horizontal interne sur les petits écrans pour préserver la lisibilité.
- Moteur : capitales et gras mesurés avant composition ; test de la taille minimale exacte ; contrôle des lignes restantes et des points de suspension ; aucun texte placé dans un cadre incapable de contenir une ligne ; diagnostic explicite. Recalcul des textes si une retouche réduit le cadre et conservation des limites de lignes. La mise en page automatique et les pages de suite restent disponibles.
- Aperçu : vérification réelle du débordement horizontal/vertical dans Chromium ; cadre de texte physiquement borné ; contour d’alerte pour les contenus qui ne tiennent pas. Pas de réduction silencieuse par CSS qui ferait diverger l’aperçu du PPTX.
- Personnalisation : choix À gauche, Centré, À droite, Justifié. Conservation de l’alignement dans les paramètres de page et application à chaque paragraphe. Pictogramme centré dans les vignettes sans photo qui dupliquaient le libellé de catégorie.
- Export : blocage des géométries invalides et des textes qui dépassent leur boîte ; avertissements existants conservés pour les contenus tronqués et les chevauchements. Contrôle final recommandé avant diffusion. L’export volontaire d’un contenu explicitement raccourci reste possible conformément à la logique V12.

## Vérifications réalisées
- 27 suites `node tests/run.js` : toutes réussies, dont 10 nouveaux cas de mise en page.
- 40 combinaisons : 10 vues principales à 320, 390, 1024 et 1440 pixels dans un DOM Chromium isolé, données fictives et stockage simulé, sans réseau. Aucun débordement horizontal détecté dans les éléments contrôlés, aucune erreur JavaScript relevée.
- 28 diapositives fictives, 13 modèles, images intégrées. Aucun dépassement de boîte de texte détecté par le contrôle DOM. Export PPTX vérifié (28 diapositives, 20 médias), conversion LibreOffice réussie, contrôle des limites de page via les coordonnées de texte et inspection des planches.

## Installation
Exporter une sauvegarde JSON (médias inclus). Si le site est en V12.0, utiliser le ZIP de correctifs et remplacer les fichiers à leur chemin respectif ; sinon utiliser le ZIP complet. Les archives commencent directement à la racine du site (`index.html`, `mel.html`, `css/`, `js/`...). Valider dans GitHub, attendre GitHub Pages puis recharger avec Ctrl+Maj+R. La version d’interface et les paramètres de cache sont passés à V12.1 / 12.1.0.

## Limites et contrôle en conditions réelles
Le serveur local direct était bloqué par la politique du navigateur ; le banc isolé ne constitue pas un test de production de GitHub Pages, ni une validation des interactions de tous les formulaires. Le véritable import Canva et Supabase multi-postes ne sont pas vérifiés. Les contenus arbitrairement longs et les retouches manuelles extrêmes peuvent encore déclencher des alertes : il faut corriger la fiche ou accepter une suite pour préserver la lisibilité. Les instantanés publiés gardent leurs données, mais le rendu peut évoluer lorsque le moteur est mis à jour ; archiver les exports finaux.
