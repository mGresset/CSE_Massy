# CSE Studio V11 — Import des fiches « Vie du CSE »

## Objectif

Une commission présente son activité dans le modèle PowerPoint commun « Vie du CSE ». Le bénévole importe le fichier `.pptm` ou `.pptx` dans CSE Studio ; le logiciel reconnaît les **diapositives Fiche d'activité**, lit leurs zones métier, récupère les photographies intégrées, puis préremplit des fiches d'activités. Les fiches sont ensuite **modifiables dans CSE Studio** et intégrables au MEL de diffusion. On ne recrée pas le modèle de la réunion : on transforme ses données en support de communication.

## Ce qui a été réellement analysé

Le document fourni, `Template_Vie_du_CSE.pptm`, comprend **5 diapositives**. La diapositive **3** porte le modèle « Fiche d’activité ». Les autres pages (vie du CSE / planning, présence, boîte à idées, divers) ne sont pas interprétées comme des activités.

**Attention : cette diapositive est vierge.** Son organisation est reconnue, mais elle ne contient aucune activité réelle à extraire. La reconnaissance des champs remplis et d'une photo a été validée sur une **copie fictive de test** construite à partir du même modèle ; le comportement avec des fiches de commissions réellement renseignées reste à confirmer.

## Champs reconnus

| Rubrique du PowerPoint de commission | Utilisation dans CSE Studio |
|---|---|
| Nom de l’activité | Titre de la fiche de diffusion |
| Commission | Catégorie suggérée si elle correspond ; conservée dans la provenance |
| Dates | Départ et retour, après interprétation prudente |
| Descriptif | Description / programme à adapter dans l'éditeur |
| Coût total, budget CSE, financement | Informations internes conservées dans la provenance ; **non publiées** automatiquement |
| Prix extérieur / personne | Prix extérieur facultatif |
| Tarif / autres informations | T1 à T10 explicitement mentionnés, tarif fixe ou subvention unique reconnue ; compléments conservés |
| Participants min./max. | Champs numériques |
| Condition d’inscription | Conditions diffusables |
| Période d’inscription | Début et fin de l'inscription si reconnaissables |
| Limite inscription/annulation prestataire | Conservée dans la provenance ; non assimilée à la date limite si ambiguë |
| Décision et commentaires de réunion | Informations internes conservées, jamais publiées automatiquement |
| Deux zones d’image | Photos JPG/PNG/WEBP/GIF embarquées et stockées dans IndexedDB |

Le modèle ne comporte **aucun tableau de tarifs à 6 colonnes imposé** : le champ `TARIF / AUTRES INFORMATIONS` est libre. L'importeur récupère les montants réellement écrits. Si le PowerPoint contient six tranches, **il importe six tranches et n'invente pas les quatre suivantes**. Les autres formes de prix qui ne sont pas reconnues sont signalées à la vérification, sans recalcul automatique.

## Utilisation pas à pas

1. Ouvrir **Importer PPTX** dans la barre du site, le tableau de bord ou la bibliothèque.
2. Choisir le `.pptm` ou `.pptx` complété par les commissions.
3. L'application affiche les **fiches d'activité reconnues**, sans copier la présentation d'origine. Les autres diapositives sont ignorées.
4. **Vérifier et corriger** titre, catégorie, dates, inscriptions, prix, tranches, participants, description et photos. Les rubriques internes peuvent être consultées dans un détail replié.
5. En cas de doublon identifié par titre et date, choisir **Mettre à jour la fiche** ou **Créer une nouvelle fiche**.
6. Importer les fiches ; cocher **Ajouter au MEL en cours** pour créer leur diapositive dans la bonne rubrique. Les nouvelles fiches restent **Brouillon** tant qu'un humain ne les valide pas.
7. Ouvrir la fiche pour la compléter dans les étapes habituelles de CSE Studio, vérifier l'aperçu, puis exporter le MEL en PPTX modifiable pour Canva.

## Images

- Les **photos intégrées** aux diapositives sources sont lues en binaire dans l'archive PowerPoint, **sans requête réseau ni CORS**.
- Les photographies sont converties en références `img:...` et stockées par le mécanisme IndexedDB déjà utilisé par CSE Studio, ce qui les rend disponibles dans les exports PPTX et les sauvegardes JSON.
- Un champ permet aussi **d'ajouter une image locale complémentaire** par activité avant l'import.
- Les images GIF peuvent être converties en image fixe lors du stockage. Les formats WMF/EMF ou les images uniquement liées par une URL externe ne sont pas convertis ; avertissement et import JPG/PNG manuel nécessaires.
- Aucun cadre gris ne doit être produit silencieusement : le contrôle existant bloque l'export si une photo référencée est indisponible.

## Sécurité et limites

- Le fichier `.pptm` est lu **comme une archive de données OOXML** ; aucune macro VBA ou ActiveX n'est exécutée.
- Les fichiers `.ppt` anciens formats ne sont pas pris en charge.
- L'importateur est spécialisé dans le **modèle Vie du CSE** fourni, grâce aux indices des zones PowerPoint (et à une heuristique de position pour les zones de texte ajoutées). Il n'est pas présenté comme un importeur universel de tout PowerPoint.
- La date, le prix et la commission sont interprétés selon des règles explicites ; les ambiguïtés doivent être vérifiées. Aucune valeur n'est inventée.
- **Canva** : l'export est un PPTX modifiable et importable dans Canva. L'insertion directe dans la présentation Canva commune n'est pas activée par ce module.
- **Vie privée** : les données de réunion importées ne sont pas publiées dans le code GitHub. Les commentaires et budgets restent dans les fiches locales ; les sauvegardes JSON contenant ces données doivent être conservées dans un espace privé.
- Le formulaire d'import a été contrôlé par examen du code, mais le test interactif Chrome/Chromium sur localhost est bloqué dans l'environnement de développement. La première validation de l'interface doit donc être réalisée sur GitHub Pages.

## Installation GitHub Pages

1. Faire une sauvegarde JSON de la version actuelle.
2. Extraire l'archive V11, copier **son contenu** à la racine du dépôt (`index.html`, `mel.html`, `js/`, `css/`, `vendor/`...).
3. Faire **Commit changes** puis attendre le déploiement GitHub Pages.
4. Actualiser le site avec `Ctrl+Maj+R`.
5. Ouvrir « Importer PPTX » et tester un fichier de commission renseigné.

Le schéma de sauvegarde existant n'est pas changé. Les fonctions V10 (13 modèles, bibliothèque, reprises hebdomadaires, MEL publié figé, tarifs, contrôles et export PPTX) sont conservées.

## Tests réalisés

- `node tests/run.js` : **24 fichiers de tests réussis** (dont les tests de l'importeur V11).
- Lecture du véritable fichier `.pptm` fourni : **5 pages, une fiche d'activité détectée et reconnue vierge**.
- Lecture d'une copie fictive remplie : titre, commission, dates, périodes, prix extérieur, **6 tranches**, supplément et photo détectés.
- Génération d'une diapositive à partir de cette copie fictive, puis ouverture du PPTX dans LibreOffice : **une diapositive, deux fichiers médias (bandeau + photo)**, textes et prix visibles.

## Fichiers V11

- `js/import/vie-du-cse.js` : extraction OOXML, zones de saisie, images, dates, tarifs et mapping.
- `js/app/vie-import-view.js` : écran d'import, vérifications et création des fiches.
- `tests/v11-import-vie.test.js` : tests de reconnaissance, six tranches, image et subvention unique.
- `tests/export-v11-import-demo.js` : export de démonstration depuis une fiche de test remplie (pour tests locaux).
