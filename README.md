# CSE Studio V15

**Application de création et de diffusion des activités du CSE — version 14.1.0.**

CSE Studio permet de centraliser les fiches des commissions, d'importer les activités du PowerPoint « Vie du CSE », de préparer les communications en fonction des dates d'inscription et de composer des MEL hebdomadaires modifiables. L'export est un fichier PowerPoint `.pptx`, importable dans Canva. L'identité graphique de Thales LAS Massy est fournie par défaut et personnalisable.

- [Site GitHub Pages](https://mgresset.github.io/CSE_Massy/)
- [Compositeur du MEL](https://mgresset.github.io/CSE_Massy/mel.html)
- [Mode de démonstration fictif](https://mgresset.github.io/CSE_Massy/?demo=1)
- [Guide d’utilisation V15](guide.html) · [Première installation](guide.html#supabase) · [Comptes et commissions](guide.html#comptes) · [Historique des versions](CHANGELOG.md)

## Connexion et première installation

Le CSE utilise l’adresse fournie par GitHub Pages et un projet Supabase commun. Le propriétaire crée le premier administrateur dans Supabase. Celui-ci utilise ensuite **Espace partagé → Comptes et commissions** pour ajouter un collègue, choisir ses droits et lui remettre un lien privé après vérification de son code d’authentification. Les bénévoles se connectent avec leur adresse e-mail habituelle et leur mot de passe. Les administrateurs enregistrent aussi leur application d’authentification.

Le [manuel d’installation](guide.html#supabase) prépare `installer-cse.sql` et `cloud-config.js` pour ce fonctionnement sans domaine personnalisé. Il couvre la première connexion, la [création des comptes des collègues](guide.html#sb-membres) et la [récupération d’accès](guide.html#compte-perdu). Les demandes passent par le canal habituel du CSE. Pour une migration, synchronisez ou sauvegardez d’abord les saisies des anciens postes et conservez le projet et les identifiants existants.

## Préparer le MEL du vendredi en V15

**Reprendre le MEL de vendredi** réunit les commissions, les corrections de fiches et de photos, le contrôle final et l’export. À chaque export complet, la comparaison indique les fiches ajoutées ou retirées et les changements de tarifs depuis le dernier envoi consigné. Les anciens envois V14 permettent de comparer la liste des fiches. Depuis **Mes MEL → Suivi du numéro**, les commissions confirment leur relecture. Une correction rouvre le suivi de la commission concernée sur le brouillon. Après diffusion par sa messagerie, la coordination peut consigner la date réelle. Sur chaque fiche, **Commentaires et historique** regroupe les discussions et les changements avec les anciennes et nouvelles valeurs.

Pour une installation V14.1 ou V14.3 existante, exécutez `supabase/v15_migration.sql`, déployez la fonction `cse-access`, puis publiez le site V15. La mise à jour depuis les versions antérieures est détaillée dans le [manuel](guide.html#supabase). Les parcours avec exemples figurent dans les chapitres [Discussion et historique](guide.html#discuter) et [Suivi du numéro](guide.html#suivi).

## Le circuit de travail des bénévoles

**Vie du CSE (.pptm ou .pptx) → Bibliothèque unique → Planning des activités → MEL hebdomadaire → PowerPoint → Canva.**

1. Importer les diapositives « Fiche d'activité » du PowerPoint des commissions, ou créer les fiches manuellement.
2. Vérifier les informations, les tarifs et les photos ; confirmer les créations et mises à jour proposées.
3. Ouvrir **Planning activités**. Renseigner les dates d'ouverture/clôture des inscriptions, la commission et les règles de diffusion.
4. Choisir la semaine du MEL. Le planning vérifie les inscriptions au vendredi de la semaine précédente.
5. Cliquer sur **Générer le MEL**. Choisir le MEL de cette date (brouillon), reprendre le précédent ou créer un nouveau MEL.
6. Relire le contenu, compléter la couverture, les permanences et les informations, contrôler la mise en page et les validations internes.
7. Exporter le PowerPoint, l'importer dans Canva puis diffuser par les canaux habituels. Le MEL peut ensuite être figé comme publié dans CSE Studio.

## Fonctionnalités

| Menu | Fonction |
|---|---|
| Accueil | Vue synthétique et accès aux fiches/MEL |
| Bibliothèque | Fiches modifiables, recherche, catégories, activités et informations réutilisables |
| Planning | Liste, recherche, filtres commission/statut, dates, diffusion anticipée et génération du MEL |
| Importer PPTX | Extraction de la structure Vie du CSE et des images intégrées |
| Mes MEL | Historique, duplication, statut, archivage et export |
| Composer le MEL | Organisation des pages, retouches propres à la semaine, aperçu, contrôle final, export |
| Modèles | Mises en page des fiches et du MEL |
| Paramètres | Identité, bandeau, couleurs, libellés, tarifs, catégories, seuils et partage facultatif |
| Espace partagé | Connexion par e-mail, synchronisation automatique ou manuelle, comptes et droits par commission |
| Sauvegardes et exports | Sauvegarde JSON avec photos, restauration et remise à zéro |

## Planning et règles de diffusion

Le planning est une vue de la **même bibliothèque**, pas une base de données supplémentaire. Les activités importées apparaissent immédiatement dans la liste. Une mise à jour du PowerPoint peut actualiser une fiche existante au lieu de créer un doublon.

Chaque fiche possède un titre, une commission, des dates d'activité, des dates d'inscription et un mode de diffusion. La commission est distincte de la catégorie éditoriale ; lorsqu'elle manque, la catégorie peut servir de libellé de secours dans la liste.

Le calcul utilise le **vendredi d’envoi** de la semaine choisie. Les dates civiles sont interprétées en Europe/Paris. Seuils par défaut : 7 jours d'annonce avant ouverture, 7 jours de dernière chance. Modifiables dans Planning activités ou Paramètres → Règles éditoriales.

| Situation | Comportement par défaut |
|---|---|
| Avant le début de la fenêtre d'annonce | Pas de fiche diffusée |
| Fenêtre d'annonce, avant ouverture | Annonce de l'activité avec date réelle d'ouverture |
| Ouverture des inscriptions | Nouveauté pendant la fenêtre de nouveauté configurée |
| Période d'inscription | Inscriptions en cours |
| Fin d'inscription proche | Dernière chance, sauf exclusion de cette rubrique |
| Date de clôture | Encore éligible ce jour-là |
| Après clôture | Retrait des pages de diffusion et archivage automatique au lendemain de la clôture réelle |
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

## Installation et comptes

L’application fonctionne en ouvrant `index.html` depuis le site statique. Le stockage local et le format des sauvegardes des versions précédentes sont conservés. Une activité ou une inscription peut être saisie sous forme de plage en français, par exemple « 2 octobre - 3 décembre ».

Pour travailler à plusieurs, ouvrez **Espace partagé**. Un administrateur peut accorder des droits de rédaction sur une ou plusieurs commissions, donner la lecture seule, désigner un relecteur ou confier la coordination des MEL. La vérification des permissions est appliquée dans PostgreSQL. Le guide décrit l’installation, la migration des anciens comptes, la synchronisation et les deux périmètres d’effacement. [Guide d’installation et d’utilisation V15](guide.html#supabase)

## Vérifications

- Avec Node.js 22.18 ou ultérieur, `node tests/run.js` exécute les suites de dates, import, composition, droits, synchronisation, compatibilité, mise en page et export PowerPoint.
- `node tests/e2e/ui-check.js` lance les parcours dans Edge ou Chrome avec un profil temporaire. Ils couvrent notamment les formulaires sur mobile, la consultation intercommissions, la discussion, le suivi du numéro et la remise à zéro avec rechargement du navigateur.
- `node tests/integration/v13-access.cjs` exécute les migrations sur une base PostgreSQL éphémère avec PGlite. Installez le module de test `@electric-sql/pglite` ou passez son chemin au script. L’application déployée utilise ses bibliothèques embarquées.

[Historique des versions](CHANGELOG.md)
