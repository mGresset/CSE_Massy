# CSE Studio V12.1

**Application de création et de diffusion des activités du CSE — version 12.1.0.**

CSE Studio permet de centraliser les fiches des commissions, d'importer les activités du PowerPoint « Vie du CSE », de préparer les communications en fonction des dates d'inscription et de composer des MEL hebdomadaires modifiables. L'export est un fichier PowerPoint `.pptx`, importable dans Canva. L'identité graphique de Thales LAS Massy est fournie par défaut et personnalisable.

- [Site GitHub Pages](https://mgresset.github.io/CSE_Massy/)
- [Compositeur du MEL](https://mgresset.github.io/CSE_Massy/mel.html)
- [Mode de démonstration fictif](https://mgresset.github.io/CSE_Massy/?demo=1)
- [Guide de mise à jour V12.1](MISE_A_JOUR_V12_1.md) · [Guide du planning V12](MISE_A_JOUR_V12.md) · [Historique des versions](CHANGELOG.md)

## Le circuit de travail des bénévoles

**Vie du CSE (.pptm ou .pptx) → Bibliothèque unique → Planning des activités → MEL hebdomadaire → PowerPoint → Canva.**

1. Importer les diapositives « Fiche d'activité » du PowerPoint des commissions, ou créer les fiches manuellement.
2. Vérifier les informations, les tarifs et les photos ; confirmer les créations et mises à jour proposées.
3. Ouvrir **Planning activités**. Renseigner les dates d'ouverture/clôture des inscriptions, la commission et les règles de diffusion.
4. Choisir la date de diffusion du MEL et vérifier les activités éligibles.
5. Cliquer sur **Générer le MEL**. Choisir le MEL de cette date (brouillon), reprendre le précédent ou créer un nouveau MEL.
6. Relire le contenu, compléter la couverture, les permanences et les informations, contrôler la mise en page et les validations internes.
7. Exporter le PowerPoint, l'importer dans Canva puis diffuser par les canaux habituels. Le MEL peut ensuite être figé comme publié dans CSE Studio.

## Fonctionnalités

| Menu | Fonction |
|---|---|
| Tableau de bord | Vue synthétique et accès aux fiches/MEL |
| Bibliothèque | Fiches modifiables, recherche, catégories, activités et informations réutilisables |
| Planning activités | Liste, recherche, filtres commission/statut, dates, diffusion anticipée et génération du MEL |
| Importer PPTX | Extraction de la structure Vie du CSE et des images intégrées |
| Mes MEL | Historique, duplication, statut, archivage et export |
| Composer le MEL | Organisation des pages, retouches propres à la semaine, aperçu, contrôle final, export |
| Modèles | Treize modèles graphiques existants |
| Paramètres | Identité, bandeau, couleurs, libellés, tarifs, catégories, seuils et partage facultatif |
| Sauvegardes & exports | Sauvegarde JSON complète avec photos et restauration |

## Planning V12 : règles de diffusion

Le planning est une vue de la **même bibliothèque**, pas une base de données supplémentaire. Les activités importées apparaissent immédiatement dans la liste. Une mise à jour du PowerPoint peut actualiser une fiche existante au lieu de créer un doublon.

Chaque fiche possède un titre, une commission, des dates d'activité, des dates d'inscription et un mode de diffusion. La commission est distincte de la catégorie éditoriale ; lorsqu'elle manque, la catégorie peut servir de libellé de secours dans la liste.

Le calcul utilise la **date de diffusion choisie**, non la date du jour. Les dates civiles sont interprétées en Europe/Paris. Seuils par défaut : 7 jours d'annonce avant ouverture, 7 jours de dernière chance. Modifiables dans Planning activités ou Paramètres → Règles éditoriales.

| Situation | Comportement par défaut |
|---|---|
| Avant le début de la fenêtre d'annonce | Pas de fiche diffusée |
| Fenêtre d'annonce, avant ouverture | Annonce de l'activité avec date réelle d'ouverture |
| Ouverture des inscriptions | Nouveauté pendant la fenêtre de nouveauté configurée |
| Période d'inscription | Inscriptions en cours |
| Fin d'inscription proche | Dernière chance, sauf exclusion de cette rubrique |
| Date de clôture | Encore éligible ce jour-là |
| Après clôture | Retrait des activités des pages de diffusion |
| Complet, annulé, archivé ou passé | Non diffusé automatiquement |
| Dates manquantes/incohérentes | À compléter avant diffusion automatique |

Modes individuels : **Automatique / date choisie**, **Pendant les inscriptions uniquement**, **Annoncer dès maintenant**, **Ne pas diffuser**. Le mode automatique peut utiliser une première date de diffusion spécifique. Pour avancer l'ouverture réelle, modifier la date d'inscription ; CSE Studio ne change pas les inscriptions sur le portail externe. Les statuts manuels « fermé », « complet » et « annulé » sont respectés. Une ouverture indiquée comme prochaine alors que sa date est déjà passée doit être reprogrammée.

Les nouveaux MEL composés automatiquement et les reprises depuis l'interface utilisent ce pilotage. Les anciens MEL restent manuels jusqu'à activation explicite de la case **Pilotage par dates d'inscription** dans le compositeur, ou actualisation depuis le planning. La désactivation réintègre les pages en réserve. Les pages hors période sont conservées en réserve avec leurs retouches, et réintégrées si elles redeviennent éligibles. Les exclusions manuelles restent conservées. Les dates d'inscription de la bibliothèque prévalent sur les anciennes surcharges locales en mode piloté ; relire les retouches visuelles manuelles. Les MEL publiés avec instantané ne sont pas recalculés.

Le planning ne déclenche ni envoi automatique de courriel, ni création programmée en tâche de fond : il prépare le MEL à la demande à partir de la date choisie.

## Importer le PowerPoint « Vie du CSE »

Accepte les fichiers `.pptm` et `.pptx` (35 Mo maximum). Lecture locale dans le navigateur, sans exécuter les macros. Le module identifie les champs du modèle « Fiche d'activité » et ignore les diapositives générales de réunion. Les textes, dates, participants, prix, tranches, subventions et images sont repris ; les montants absents ne sont pas inventés. Le modèle graphique source n'est pas reproduit : le moteur CSE Studio génère les pages de diffusion.

Vérifier la correspondance avec une fiche existante avant de confirmer l'import. Un rapprochement unique titre/commission/date est présélectionné ; en cas de report de l'activité, sélectionner explicitement la fiche à mettre à jour. Les valeurs absentes lors d'une mise à jour ne remplacent pas automatiquement les données existantes. Les nouvelles fiches et les fiches réimportées restent à valider avant diffusion. Budgets internes, décisions et commentaires sont conservés dans les données source mais ne sont pas ajoutés automatiquement aux pages de diffusion.

## Composition et personnalisation

Ordre éditorial : couverture, ouvertures et permanences, informations importantes, dernières chances, nouvelles activités, inscriptions en cours, annonces et événements, partenaires, plannings, règlement. Les sections vides n'ont pas besoin de page. Les annonces avant ouverture sont classées dans Annonces et événements, sauf placement explicite choisi sur la fiche.

Le moteur adapte automatiquement la densité, les blocs, les photos et les tarifs. Les treize modèles, le cartouche de prix avec jusqu'à dix tranches, les tarifs fixes et les subventions uniques restent disponibles. Les éléments peuvent être modifiés dans l'application : source pour toutes les semaines, ou retouche de la page pour ce MEL uniquement.

Dans Paramètres → Identité graphique et diapositives : nom du CSE, titre MEL, bandeau (image, hauteur, visibilité et cadrage), couleurs et libellés. Dans les propriétés d'une page : retouches avancées des éléments existants, texte, couleur, position, dimensions, image et visibilité. La police du moteur reste Arial ; le texte incrusté dans un bandeau est modifié en remplaçant son image. Vérifier les chevauchements après tout déplacement manuel important.

## Images et exports

Privilégier les fichiers image importés ou collés. Les images Web sont téléchargées si leur serveur l'autorise ; une restriction CORS ne peut pas être contournée par un site statique. Le contrôle final signale les images indisponibles. L'export est bloqué si une image ne peut pas être intégrée, sauf choix explicite de recalculer la composition sans cette image. La publication est également bloquée en présence d'erreurs bloquantes détectées par les contrôles.

Les exports PPTX contiennent des textes, formes, liens et images intégrés. Canva peut modifier le rendu selon ses propres polices et importateurs ; contrôler le résultat après import. Aucun ajout direct dans un Canva existant ni envoi de mail n'est activé.

## Installation / mise à jour GitHub Pages

1. Avant mise à jour, exporter une sauvegarde JSON complète depuis l'application.
2. Décompresser l'archive V12.1 complète, ou appliquer le correctif **uniquement sur une V12.0**.
3. Copier les fichiers et dossiers à la racine du dépôt (`index.html`, `mel.html`, `js/`, `css/`, `assets/`, `vendor/`...). Ne pas créer un dossier intermédiaire supplémentaire.
4. Valider les modifications, attendre GitHub Pages et actualiser la page avec Ctrl+Maj+R.
5. Vérifier les activités, les images, les réglages, un MEL existant et le nouveau menu Planning activités. Si nécessaire, restaurer la sauvegarde JSON.

Le schéma de sauvegarde et les clés de stockage existants sont conservés. Les nouveaux champs ont des valeurs par défaut ; aucune réinitialisation des données n'est demandée.

## Architecture technique et sauvegardes

Application HTML/CSS/JavaScript statique. `js/core/model.js` normalise les données, `js/core/compose.js` pilote les règles éditoriales et la planification, `js/app/planning.js` présente le planning, `js/import/vie-du-cse.js` lit le contenu OOXML via JSZip. `js/engine/` gère les mesures, le layout et les modèles ; `js/export/pptx.js` produit le PowerPoint avec PptxGenJS. Les photos sont stockées dans IndexedDB et les données de travail dans le stockage local ; la sauvegarde JSON inclut aussi les médias référencés par les retouches des pages en réserve.

Le partage facultatif Supabase (dossier `supabase/`) conserve son architecture et ses règles de sécurité. Les nouveaux champs font partie des données de fiche et des documents MEL existants. Ne jamais placer une clé service-role ou des documents internes de réunion dans un dépôt public. L'intégration Supabase réelle à plusieurs postes doit être vérifiée par l'administrateur avant diffusion ; aucun nouveau serveur n'est requis pour le mode local.

## Qualité graphique V12.1

- Interface responsive : boutons et libellés repliables, grilles et champs adaptatifs, cartes alignées, menus accessibles sur plusieurs lignes, tableau du planning défilant dans son propre cadre.
- Diapositives : mesure préalable des majuscules et du gras, taille minimale exacte testée, contrôle du nombre de lignes après ajustement, cadres trop petits signalés, alignement justifié disponible dans l’éditeur graphique.
- Le rendu HTML et le PowerPoint restent pilotés par le même moteur. Un texte trop long n’est jamais agrandi arbitrairement : les pages de suite restent possibles. Le contrôle final signale les anomalies ; les éléments hors cadre et les textes dépassant leur boîte bloquent l’export dans l’application jusqu’à correction.
- Les vignettes sans photo emploient un pictogramme vectoriel centré lorsque le libellé de catégorie apparaît déjà à côté.

## Tests et limites connues

- `node tests/run.js` : 27 suites de tests, y compris les 10 contrôles supplémentaires de `tests/v121-layout.test.js`.
- `python tests/e2e/visual-audit.py . /tmp/cse-audit-v121` : contrôle isolé de 10 vues à 4 largeurs (320, 390, 1024 et 1440 px), et des 28 diapositives du jeu fictif V10 avec photos. Nécessite Python, Playwright et Chromium. Pas d’accès réseau ou de stockage persistant : les interactions complètes ne sont pas certifiées par ce test.
- `node tests/export-v121-review.js controle-v121.pptx` : génère 28 diapositives de contrôle, couvrant les 13 modèles. Le fichier testé contient 20 médias et a été ouvert dans LibreOffice. Les coordonnées des textes extraits après conversion ne dépassent pas la page. L’inspection graphique des planches complète ces contrôles.
- `node tests/e2e/ui-check.js` : parcours navigateur historique à lancer sur un serveur autorisé. Le test direct du site local est resté bloqué par l’environnement ; vérifier le parcours réel sur GitHub Pages.
- L’import réel de Canva et la synchronisation Supabase multi-postes restent à valider. Le template Vie du CSE initial était vierge ; les tests d'import utilisent des données fictives. Les textes ou personnalisations extrêmes peuvent nécessiter une correction ou une diapositive de suite. Conserver les PPTX des MEL publiés : les données des instantanés sont préservées, mais une mise à jour du moteur peut modifier leur rendu si on les réexporte.

Voir le [guide V12.1](MISE_A_JOUR_V12_1.md) et le [CHANGELOG](CHANGELOG.md) pour les changements et le retour arrière.
