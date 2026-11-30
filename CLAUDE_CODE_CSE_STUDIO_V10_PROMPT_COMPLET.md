# PROMPT MAÎTRE — CSE STUDIO V10
## Refonte de qualité quasi finale : compositeur MEL hebdomadaire, éditeur de diapositives, moteur graphique, images fiables, export PowerPoint/Canva

> **INSTRUCTION À CLAUDE CODE :** Lis **l'intégralité** de ce document, analyse le dépôt GitHub réellement présent, exécute les tests existants, puis **implémente** la V10. Je ne veux ni une simple étude, ni une maquette, ni des extraits de code sans intégration. Je veux une application finie, testée, documentée et préparée pour publication sur GitHub Pages. Privilégie la qualité réelle, la précision visuelle et la fiabilité à l'accumulation de nouvelles fonctionnalités. Ne présente jamais une fonction simulée comme fonctionnelle.

---

## 0. TON RÔLE ET TA MISSION

Tu agis simultanément comme :

- **Architecte logiciel senior** JavaScript / applications Web statiques et solutions hybrides facultatives.
- **Développeur frontend senior** : UX des outils de production, formulaires, édition et prévisualisation WYSIWYG.
- **Ingénieur de rendu et de génération de documents** : PowerPoint modifiable (PptxGenJS / JSZip), mesures typographiques, géométrie, images, liens et fidélité du rendu.
- **Directeur artistique / designer de communication interne** : lisibilité, alignements, équilibre, cohérence des templates et respect de l'identité graphique du CSE.
- **Ingénieur qualité** : tests unitaires, d'intégration, de parcours utilisateur, tests visuels, tests de non-régression, vérification des archives PPTX et des exports.

**Mission : réaliser une V10 de CSE Studio proche d'une version définitive utilisable chaque semaine par des bénévoles non techniciens.** Cette version doit rendre le travail du CSE plus rapide, plus intuitif, plus fiable et sensiblement plus professionnel visuellement.

**Priorités absolues (dans cet ordre) :**

1. **Aucune perte de données ni régression** des fonctionnalités métier existantes.
2. **Édition complète des diapositives directement dans CSE Studio**, y compris couverture, calendriers, infos, pages permanentes, programmes et règlement.
3. **Création, conservation, duplication et adaptation d'un MEL complet de semaine en semaine sans tout ressaisir.**
4. **Fidélité visuelle de l'aperçu Web et de l'export PowerPoint**, avec alignements précis et polices correctes.
5. **Images réelles intégrées aux PPTX** ; ne plus générer silencieusement de cadres gris.
6. **Auto-layout intelligent et sobre** : le contenu tient sur **une seule diapositive** chaque fois que cela reste lisible et logique ; espaces blancs excessifs éliminés ; blocs facultatifs réellement rétractables.
7. **Fluidité UX, robustesse, sauvegardes, contrôles avant publication, performance et accessibilité**.

Le nom du projet est **CSE Studio — Thales LAS Massy**. Le produit prépare les communications des bénéficiaires du CSE ; il ne remplace pas l'outil de gestion des inscriptions.

---

## 1. CONTEXTE MÉTIER : CE QUE FAIT VRAIMENT L'APPLICATION

### 1.1. Outils du CSE et usages

- **CSE Studio** : application Web où les bénévoles saisissent des fiches et composent des diapositives ainsi que le **MEL hebdomadaire complet**.
- **Canva** : support de diffusion / mise en page utilisé par le CSE. Les présentations exportées doivent pouvoir y être importées, puis éventuellement réunies à la présentation Canva partagée.
- **PowerPoint** : autre destination des exports `.pptx`. Les diapositives doivent y rester modifiables, même si le travail normal de modification doit se faire **dans CSE Studio**.
- **Up Expert / Kalidea** : outil distinct qui gère les activités, inscriptions, avantages et bénéficiaires. **Ne pas en refaire la gestion dans CSE Studio.**

Références à conserver dans les paramètres (modifiables par les administrateurs) :

- Dépôt : `https://github.com/mGresset/CSE_Massy`
- Site : `https://mgresset.github.io/CSE_Massy/`
- Compositeur : `https://mgresset.github.io/CSE_Massy/mel.html`
- Portail bénéficiaires du CSE : `https://cethaleslasmassy.portailce.com/`
- Exemple de présentation Canva partagée : `https://canva.link/rewv8gx5iilr8kz`

Le lien d'une activité peut être **« Aucun lien »**, **« Portail CSE »** ou **« Lien personnalisé »** ; aucun lien direct profond Up Expert/Kalidea ne doit être inventé. **Pour les permanences, « Aucun lien » doit être le choix initial**. Si un bouton n'a pas de lien valide, ne pas afficher un faux bouton actif.

### 1.2. Le MEL, ce n'est pas juste un PowerPoint isolé

Le terme **MEL du CSE** désigne ici la **communication hebdomadaire composée d'un ensemble ordonné de diapositives**. Le CSE la prépare à partir d'informations récurrentes et de nouvelles activités. Le besoin crucial est de pouvoir **reprendre le MEL de la semaine précédente, le dupliquer, l'actualiser et ne changer que les informations qui évoluent**, tout en préservant le reste.

Il faut prendre comme matériau de référence le fichier PDF réel `2026-W46 - Mel du CSE.pdf` (33 pages) **s'il est fourni ou déjà présent dans l'espace de travail**. Étudie toutes les pages et toutes les compositions pertinentes : couverture, ouverture/fermeture du CSE, prêt de matériel, informations, dernières chances, voyages, randonnées, activités, partenaires, animations, récapitulatifs/plannings, modalités d'inscription et règlement. Utilise les visuels de référence fournis et les captures des défauts V9.1–V9.6.2. **Ne publie pas les véritables noms, e-mails, dates ou annonces internes issus du PDF dans les exemples du dépôt public.** Les démonstrations doivent être fictives/anonymisées.

### 1.3. Processus normal d'un bénévole — scénario essentiel

1. Il ouvre CSE Studio depuis GitHub Pages.
2. Il voit les MEL existants et la bibliothèque de fiches.
3. Il choisit **« Nouveau MEL à partir de la semaine précédente »** (fonction centrale) ou **« MEL vierge »**.
4. La couverture, les permanences, les pages d'informations permanentes et le règlement sont repris automatiquement ; la nouvelle semaine et les dates sont mises à jour.
5. Les activités sont reclassées selon le statut d'inscription **à la date de référence de la nouvelle semaine** : dernière chance, nouveauté, en cours, etc.
6. Il ajoute les activités nouvelles depuis la bibliothèque ou en crée une.
7. Il modifie **n'importe quelle diapositive** depuis CSE Studio ; si nécessaire, une correction ne concerne que cette semaine, sans modifier la fiche source.
8. Il vérifie les modèles et les visuels dans un vrai aperçu 16:9.
9. Il effectue un contrôle final, puis **exporte tout le MEL en `.pptx` unique, modifiable et complet**, prêt pour Canva ou PowerPoint.
10. La semaine suivante, il repart du MEL précédent **sans refaire à la main les pages inchangées**.

Ce flux doit être facile à comprendre sans explication technique.

---

## 2. POINT DE DÉPART TECHNIQUE : V9.6.2, PAS UN PROJET VIERGE

La dernière base de développement fournie dans nos échanges est **CSE Studio V9.6.2**. Vérifie **la version réellement présente dans le dépôt local et sur `main`** : elle peut être antérieure ou plus récente. Ne suppose pas que le numéro du README prouve la version exacte : inspecte les sources et les commits.

L'architecture existante utilise des fichiers HTML/JS/CSS statiques, une bibliothèque locale, IndexedDB, PptxGenJS, JSZip et Supabase facultatif. Les principaux fichiers actuellement connus sont :

```text
index.html, mel.html
css/app.css, css/slide.css
js/app/main.js, ui.js, views.js, editor.js, composer.js, cloud.js
js/core/model.js, compose.js, store.js, migrate.js, images.js, dates.js, cloud-sync.js
js/engine/templates.js, layout.js, metrics.js, render-html.js, icons.js
js/export/pptx.js
js/pricing.js
js/cloud-config.js
vendor/jszip.min.js, vendor/pptxgen.min.js
assets/bandeau-cse.jpg, assets/bandeau-cse.data.js
supabase/schema.sql, supabase/v9_migration.sql, autres migrations
supabase/functions/canva-publish/ [expérimental s'il est présent]
tests/run.js, tests/visual.html, tests/*.test.js
```

**Important :** les fichiers précis peuvent avoir évolué. Vérifie leur existence et leurs API avant de modifier quoi que ce soit. Conserve les capacités déjà présentes ; n'introduis pas une nouvelle architecture incompatible pour de simples corrections graphiques.

### Obligations de démarrage

1. Inspecter le dépôt et ses branches ; identifier le dernier état stable.
2. Créer une branche dédiée `feature/cse-studio-v10` ou équivalent ; ne pas écraser `main` sans autorisation.
3. Exécuter les tests existants (`node tests/run.js`) et consigner le résultat **avant** modification.
4. Lire les README/notes de version et examiner les fixtures et tests visuels existants.
5. Analyser les captures d'écran des défauts récents : cartouche tarifaire, suppléments isolés, images absentes, grands espaces blancs, densité mal gérée, date dupliquée, rendu partenaire trop vide.
6. Vérifier le modèle de données et les clés existantes ; prévoir une migration non destructive.
7. Présenter un plan succinct de développement, puis **coder effectivement**. Ne pas attendre une validation pour chaque détail mineur de style ; prendre des décisions argumentées compatibles avec les besoins.
8. Signaler explicitement toute fonction dont la réussite dépend d'un compte externe (Canva/Supabase/proxy d'images).

---

## 3. PRINCIPES NON NÉGOCIABLES DE LA V10

- **Tout ce qu'on voit dans une diapositive doit pouvoir être modifié dans l'application** via une interface adaptée (contenu, disposition ou propriété) : titres, dates, illustrations, infos, badges, programmes, légendes, liens, ordre, statut, etc. Les éléments de charte officiellement verrouillés (bandeau CSE) peuvent rester protégés par défaut, avec remplacement autorisé seulement par un administrateur si nécessaire.
- **La bibliothèque source et la personnalisation hebdomadaire sont distinctes** : modification globale vs modification pour le MEL courant, avec indications claires pour éviter les erreurs.
- **Aucune donnée n'est supprimée ou écrasée silencieusement.**
- **Les templates sont des systèmes de composition**, pas des fonds d'image figés. Ils reçoivent un contenu structuré et se recalculent.
- **Pas de texte coupé silencieusement.** La présence de texte incomplet bloque ou avertit explicitement l'export.
- **Pas de cadre gris à la place d'une image requise sans explication**. Une image cassée est traitée comme une erreur visible et résoluble.
- **Les animations tape-à-l'œil sont à éviter** ; il faut une communication CSE sérieuse, lisible, moderne, sobre et homogène.
- **Les calculs tarifaires T1–T10 et les dates restent corrects** : une refonte graphique ne doit jamais modifier les valeurs métier.
- **GitHub Pages reste suffisant pour le cœur du produit.** Une fonction nécessitant un service tiers est optionnelle, isolée et clairement documentée.
- **Ne pas promettre ou déclarer comme « testé » un parcours qui ne l'est pas.**

---

## 4. ÉDITEUR DE DIAPOSITIVES : TOUT MODIFIER DANS CSE STUDIO

### 4.1. Deux niveaux d'édition

**Mode A — Modifier la fiche source (global)** : change les informations de la bibliothèque et peut se répercuter dans tous les MEL qui utilisent cette fiche.

**Mode B — Personnaliser cette diapositive / ce MEL uniquement (local au numéro)** : titre, sous-titre, description, ordre des sections, dates affichées, image retenue/cadrage, tarifs visibles ou non, points, statut/badge, textes, contacts, liens, options de modèle. Le lien avec la fiche source reste explicite.

Afficher clairement : « Modification de la fiche (toutes les semaines) » / « Modification de cette diapositive uniquement ». Prévoir **« Annuler la personnalisation »** par champ ou pour la page, après confirmation.

### 4.2. Édition de TOUTES les familles de pages

L'édition depuis l'application doit fonctionner pour :

- **Couverture** : titre du MEL, numéro et dates de semaine, sous-titre, éditorial, bloc important, nouveautés et dernières chances sélectionnées, encart libre, photos et priorités d'affichage. Éditable même une fois le MEL composé.
- **Ouvertures et permanences** : calendrier du CSE et calendrier du prêt matériel, états et horaires par date, notes, légende, titre, contact et bouton facultatif.
- **Informations importantes** : titre, chapeau, sections, encarts, visuels et ordre.
- **Activités** : tous les champs et tarifs facultatifs.
- **Dernières chances / nouveautés / en cours** : sélection automatique ou manuelle des activités, ordre des cartes, titres et annotations de rubrique, exclusions et exceptions.
- **Annonces** : concerts, spectacles, événements, communications à date, éventuellement multi-activités.
- **Partenaires** : logo, nom, remise, code promo, conditions, texte, période, lien.
- **Plannings** : lignes ou cartes d'activités futures, dates, catégories, filtre, ordre, style tableau/liste.
- **Règlement et modalités** : titre ET **sous-titre visibles et modifiables**, sections, paragraphes, encarts et pagination.
- **Pages permanentes** : contenu réutilisable modifiable et pouvant être décliné une semaine donnée.

Ne pas obliger à exporter vers PowerPoint pour corriger un détail d'une slide.

### 4.3. Interface d'édition recommandée

- Trois zones cohérentes : **navigation / pages**, **grand aperçu 16:9**, **panneau de propriétés** (ou mode plein écran pour les petits écrans).
- Clic sur un élément de l'aperçu → focus sur le champ correspondant ; éventuellement édition directe du texte là où le moteur le permet.
- Formulaire par sections claires, avec champs conditionnels ; pas de champs superflus.
- Aperçu mis à jour sans perdre le focus, le scroll, le curseur ni le texte en cours de frappe.
- **Glisser-déposer intelligent** pour réordonner blocs et pages là où les contraintes métier le permettent ; guides d'alignement et grille d'accrochage si un placement manuel fin est proposé.
- **Aucune liberté de déplacement non contrôlée** qui casserait le rendu adaptatif : un mode « avancé » peut déplacer un bloc dans des zones approuvées, pas produire des éléments qui sortent de la diapositive.
- **Annuler / rétablir** les modifications récentes ; sauvegarde automatique visible ; confirmation des actions destructrices ; restauration depuis une version précédente.
- Ajouter, dupliquer, archiver, exclure, rétablir ; bien distinguer les actions.
- Aperçu plein écran et zoom utiles ; garde-fous quand la slide a trop de texte.
- Compatibilité clavier et lecteur d'écran ; libellés explicites, boutons actifs et accessibles.

### 4.4. Édition sans perte de contenu

Stocker des **données structurées**, et non le texte rendu avec des retours à la ligne imposés. Les champs riches doivent préserver paragraphes, listes, intertitres, emphases et liens. Les décisions de layout sont recalculées, jamais écrites comme contenu métier.

---

## 5. MEL HEBDOMADAIRE : DUPLIQUER, RÉUTILISER, METTRE À JOUR

### 5.1. Liste et état des MEL

Créer une vraie vue « Mes MEL » :

- recherche par année/semaine et titre ;
- indicateurs « brouillon », « à relire », « validé », « publié/archivé » ;
- date de référence et date de dernière modification ;
- nombre de pages et alertes éventuelles ;
- actions **Ouvrir, Dupliquer vers la semaine suivante, Renommer, Prévisualiser, Exporter, Archiver**.

### 5.2. « Créer le MEL de la semaine suivante » : fonctionnement attendu

Lors du clic :

1. Proposer la semaine ISO suivante ou une date choisie.
2. Dupliquer le MEL source, ses pages, ses modifications propres à cette édition, ses pages fixes, calendriers et notes utiles.
3. Mettre à jour le titre, les dates, la semaine ISO, le statut de diffusion.
4. **Recalculer le classement** des activités sur la nouvelle date de référence, sans effacer les personnalisations manuelles.
5. Signaler les contenus qui nécessitent vérification : événements passés, inscriptions terminées, permanences à remettre à jour, mentions datées ou images absentes.
6. Ne pas remettre en nouveauté une activité déjà annoncée pendant plusieurs semaines simplement parce qu'on vient de dupliquer le MEL.
7. Pour une activité dont l'inscription se termine cette semaine, proposer « Dernière chance » et la sortir des listes « En cours » pour éviter les doublons inutiles.
8. Conserver à l'identique les pages de règlement et informations permanentes non modifiées.
9. Afficher un **rapport de différences** : pages conservées, nouvelles, déplacées, expirées, exclues, à relire.
10. Ne modifier en aucun cas le MEL précédent : il doit rester consultable et exportable dans son état publié.

### 5.3. Actualisation non destructive

La commande « Actualiser les activités depuis la bibliothèque » doit fonctionner même après plusieurs heures de retouches manuelles : elle ajoute les nouveautés mais **ne supprime pas les titres, positions, exceptions, exclusions, photos ni textes propres à la semaine**. Prévoir des identifiants stables de fiche, de page et d'édition ; éviter les doublons. Les conflits éventuels doivent être présentés avant toute écriture destructive.

### 5.4. Source vivante vs snapshot du MEL publié

Introduire une distinction claire :

- **Brouillon** : les fiches peuvent encore se synchroniser avec la bibliothèque, avec surcharges locales éventuelles.
- **MEL publié/figé** : conserve une version/snapshot du contenu effectivement diffusé, afin qu'une modification ultérieure de la fiche source n'altère pas rétroactivement l'archive.
- **Reprise d'une semaine précédente** : duplique le snapshot puis propose les mises à jour nécessaires.

Si une migration du modèle de données est requise, prévoir son fonctionnement sur les sauvegardes de V9.6.2 et les anciennes V6–V9.5, sans perte.

### 5.5. Ordre éditorial OBLIGATOIRE du MEL

L'ordre principal est fixe, même si les pages d'une rubrique peuvent être réordonnées :

1. **Couverture** — toujours première, éditable.
2. **Ouvertures et permanences** — toujours immédiatement après la couverture : CSE et prêt de matériel, l'un et/ou l'autre selon la semaine.
3. **Informations importantes**.
4. **Dernières chances** (inscriptions qui se terminent bientôt).
5. **Nouvelles activités**.
6. **Activités en cours d'inscription**.
7. **Annonces et événements** (concerts, spectacles, opérations ponctuelles).
8. **Partenaires et offres**.
9. **Plannings et futures activités par catégorie**.
10. **Règlement / modalités d'inscription** — toujours en dernière partie.

Si une rubrique est vide, elle peut être masquée. Les pages d'ouverture restent juste après la couverture. Un utilisateur ne doit pas pouvoir déplacer accidentellement un règlement au milieu des voyages ou une permanence après les partenaires. Les exemptions manuelles doivent être explicites et visibles.

### 5.6. Automatisations hebdomadaires

À partir de la date de référence **Europe/Paris**, sans confusion UTC :

- Dernière chance : inscriptions encore ouvertes, fermeture entre J et J+7 inclus (fenêtre paramétrable) ; exclusion du complet/clos/annulé, sauf forçage intentionnel.
- Nouveautés : nouvelle annonce éditoriale ou fiche marquée nouvelle et pertinente cette semaine ; ne pas répéter automatiquement la même nouveauté pendant trop longtemps.
- En cours : inscriptions ouvertes hors « dernières chances » et « nouveautés » si la politique CSE le demande.
- Plannings : activités futures pertinentes, classées par catégorie et par date.
- Couverture : résumé automatique configurable et textes manuels prioritaires.
- Détection des dates passées, liens invalides, activités déjà incluses plusieurs fois.

Le statut « nouveauté » et « dernière chance » doit être **sobre** : nouveauté en vert pastel (`#EAF5ED`, texte `#3E7657`), dernière chance en orange pastel (`#FFF1E5`, texte `#A75B2C`). Petits encarts latéraux ou étiquettes de carte ; **pas de stickers géants ni de rouge vif**.

---

## 6. BIBLIOTHÈQUE DES FICHES ET FORMULAIRES MÉTIER

### 6.1. Types de fiches

- Activité (voyage, week-end, randonnée, sortie, sport, atelier, concert, animation…).
- Information.
- Offre partenaire.
- Calendrier de permanence / ouverture / prêt de matériel.
- Page permanente / service.
- Règlement ou modalités.

### 6.2. Champs d'une activité (affichés conditionnellement)

- Titre, sous-titre, catégorie, éventuelle rubrique MEL, statut éditorial.
- Description, programme, points forts, conditions, formalités, annotations.
- Lieu, adresse éventuellement, dates et heures d'activité.
- Ouverture et limite d'inscription ; état des inscriptions (auto, ouvertes, bientôt, complet, closes, annulé).
- Une ou plusieurs photos, titre de photo facultatif, choix du recadrage et ordre des visuels.
- Nombre minimum / maximum de participants, âge minimum, public éligible.
- Contacts/référents multiples : **nom et adresse e-mail** ; téléphone et fonction non nécessaires par défaut (conserver les anciens champs s'ils existent dans l'import).
- Points facultatifs : valeur + compteur **Séjour long**, **Séjour court** ou **Séjour FRANCE**.
- Bilan carbone et unité si renseignés.
- Tarifs facultatifs, voir section dédiée.
- Lien : aucun, portail CSE ou personnalisé.
- État de validation interne et notes destinées aux bénévoles (non diffusées par défaut).

**Règle de date** : dès que la date de départ est choisie, préremplir la date de fin avec la même date si elle est absente ou antérieure ; interdire une date de fin antérieure à la date de début ; afficher l'erreur près du champ. Ne pas décaler les dates par des conversions UTC intempestives.

**Contacts** : dans la slide, montrer le **nom**, pas l'e-mail brut ; clic sur le nom → lien `mailto:` (si e-mail valide). Dans l'export PowerPoint, le nom porte l'hyperlien aussi. Plusieurs référents sont possibles. Si pas d'e-mail, le nom est du texte simple (pas de bouton inerte).

### 6.3. Catégories initiales et administration

Dans l'ordre défini par le CSE, **Informations toujours en premier** :

Informations, Voyages, Week-ends, Sorties culturelles, Animations, Musique, Œnologie, Randonnées, Sport, Sports mécaniques, Parapente, Couture, Dessin, La Ruche.

Permettre de **créer, renommer, réordonner, personnaliser (couleur/pictogramme) et supprimer** une catégorie. Une suppression d'une catégorie utilisée exige un reclassement explicite, pas une destruction silencieuse des fiches. Catégories personnalisées incluses dans les sauvegardes et, si le cloud est activé, partagées selon les autorisations.

### 6.4. Calendriers / permanences (point historique important)

États :

- **Vert = Ouvert** : horaires standards.
- **Rouge = Fermé**.
- **Orange = Horaire particulier** : l'utilisateur peut saisir une plage libre (`9h-12h`, `14h-17h`, `9h-12h / 14h-16h`, etc.) par jour.

Exigences :

- clic sur une date **sans faire remonter la page en haut** ni perdre le scroll/focus ;
- sélection d'une **plage de dates** (du… au…) avec application d'un même état/horaire ; possibilité d'exclure samedis/dimanches et jours choisis ;
- modification individuelle ensuite ;
- légende dynamique : seulement les états réellement utilisés, sans répétition inutile, avec restitution compréhensible des horaires orange ;
- horaires accessibles et lisibles dans l'aperçu et PPTX ;
- lien **« Aucun » par défaut** ; bouton visible uniquement lorsqu'une URL valide est choisie ;
- modèles pour permanence CSE et prêt de matériel, éventuellement deux calendriers distincts sous la couverture.

---

## 7. TARIFS CSE : MÉTIER PRÉSERVÉ, PRÉSENTATION FINIE

### 7.1. Logique tarifaire (ne pas casser)

Tarifs facultatifs, notamment T1–T10 selon un barème de subvention configurable. Valeurs de départ du logiciel : T1 **70 % de subvention** à T10 **25 %** par pas de 5 points, **à faire confirmer par le CSE**. Exemple : prix extérieur 2 400 € → T1 720 €, T10 1 800 € si arrondi adéquat. Prévoir aussi saisie manuelle, tarif fixe, participation en % et surcharge par tranche. Le prix extérieur n'est pas systématiquement obligatoire hors mode qui en dépend.

### 7.2. Rendu graphique EXACTEMENT attendu

**Référence : derniers correctifs V9.4.1 à V9.6.2 et captures associées.** Le CSE souhaite un **cartouche petit, bas-gauche, élégant et discret**, pas un large bandeau écrasant le descriptif.

- **10 tranches sur 3 lignes : 4 / 4 / 2**.
- Les colonnes doivent être parfaitement régulières ; **T1, T5 et T9 commencent strictement au même x** ; T2/T6/T10 idem ; T3/T7, T4/T8 idem.
- Libellés **T1…T10 alignés à gauche dans chaque cellule** ; **prix alignés à droite dans une sous-zone dédiée**. Les symboles `€` doivent se terminer sur des alignements verticaux identiques à l'intérieur d'une colonne.
- Dernière ligne : **T9, T10 et « Extérieur : X € »**. Le tarif extérieur est légèrement plus visible, mais **reste dans les limites du rectangle** ; sa fin est alignée sur le bord utile des montants à droite, sans dépassement ni espace démesuré.
- Le bord droit du cartouche se termine **près du texte le plus long** avec une marge constante et mesurée, pas 100 px de vide inutile.
- Un fin trait violet vertical reste **à l'intérieur du cartouche** avec des marges haute/basse identiques et sans toucher la bordure.
- Si le champ `Supplément single : 150 €` existe, **le placer en haut à droite dans la zone d'en-tête du cartouche lorsque la largeur le permet**, pas isolé au-dessous des dix tranches. S'il est trop long, choisir une disposition alternative propre dans le même cartouche ou un encart de note clairement intégré ; ne pas le tronquer.
- Les montants ont des espaces insécables correctement gérés (`1 050 €`) et restent lisibles après import dans PowerPoint/Canva.
- Quand les tarifs sont désactivés, **le cartouche disparaît totalement et ne réserve aucun espace**. Les autres blocs s'étendent/recomposent automatiquement.
- Sur les autres modèles (immersif, essentiel, animation), afficher une synthèse proportionnée plutôt qu'une grille T1–T10 gigantesque, sauf demande explicite.

Mettre en place une **géométrie de grille déterministe** : sous-colonnes réservées au libellé et au montant, largeur basée sur les métriques de la police réellement utilisée, marges cohérentes, ancrage à gauche et droite indépendant du texte. **Ne pas résoudre l'alignement par des espaces ou caractères invisibles** ; utiliser des x/w/align calculés.

---

## 8. DESIGN / TYPOGRAPHIE / ALIGNEMENTS : OBJECTIF QUASI FINAL

Il s'agit de la partie la plus importante de cette V10. Traite chaque détail comme un travail d'édition professionnelle, pas comme un générateur de blocs approximatif.

### 8.1. Format, charte et composants

- Format des diapositives **16:9** (référence du moteur existant : 1200 × 675 unités logiques), fond clair, bandeau CSE **HD** en haut, bande inférieure sobre dans la charte.
- Le bandeau fourni est un élément de marque : conserver ses proportions et sa qualité, **ne jamais l'étirer, pixeliser ou remplacer par une image générique**.
- Palette : bleu marine / bleu CSE, violet contrôlé, pastels pour les statuts ; fonds neutres. Éviter l'effet « gros blocs générés automatiquement » et les badges agressifs.
- Un **système de design tokens** partagé : espacements, marges, rayons, épaisseurs, styles de badge, palettes, tailles de police, hauteurs de ligne, alignements.
- Unifier les marges de tous les modèles ; mêmes styles pour les éléments identiques (lien, contact, statut, tarifs).
- Catégories accompagnées de **pictogrammes vectoriels cohérents** (avion, valise, marche, montagne, musique, couture, dessin, sport, ruches, mécanique, parapente, culture, information, permanence…). Pas de pictogrammes arbitraires ou mal adaptés.

### 8.2. Polices : cohérence RIGOUREUSE Web / PowerPoint

- Définir clairement **une police standard disponible dans les exports**, actuellement **Arial** dans la V9, avec une solution de remplacement métriquement proche documentée. Ne pas charger une police différente par modèle sans justification.
- Utiliser une **source unique de métriques et de styles** pour l'aperçu HTML et l'export PPTX (taille, graisse, interligne, marges, alignement, césure, hauteur).
- Vérifier la conversion des unités (**px logiques de slide ↔ points PowerPoint**) au lieu de coder des valeurs indépendantes dans chaque moteur.
- Rendre le texte **éditable dans le PPTX** sans le transformer en capture d'écran.
- Corps de texte de préférence **14–16 pt PPTX**, **jamais sous 12 pt** pour le contenu principal en mode normal. Titres 24–34 pt selon template et longueur ; sous-titres 15–21 pt ; étiquettes et micro-infos peuvent descendre vers 10–11 pt si réellement lisibles et non critiques.
- Ne pas augmenter artificiellement la police si cela pousse le texte contre les bords. Ne pas réduire systématiquement toute une fiche à 10 pt dès qu'un champ est renseigné.
- Calculer la hauteur réelle selon nombre de lignes, métriques, graisse, largeur et espaces. Prévenir les retours à la ligne différents entre aperçu et PPTX.
- S'assurer que les caractères français (accents, ligatures, € et apostrophes typographiques) restent corrects ; privilégier des espaces insécables appropriés avant €.
- **Alignements verticalement et horizontalement propres**, y compris baseline des chiffres, symbole €, tailles de badges, bouton « Plus d'infos », contacts, bandeau, titres et sous-titres.

### 8.3. Règles d'auto-layout ADAPTATIF

Une slide peut contenir plus ou moins de rubriques : photo, sous-titre, date, description, temps forts, contacts, participants, points, tarifs, bilan carbone, statut, lien. **Le contenu dicte la disposition, pas l'inverse.**

Processus de mise en page recommandé :

1. Déterminer les blocs réellement présents : masquer les blocs vides **avant** de réserver leur espace.
2. Mesurer les textes et photos ; déterminer les contraintes de lisibilité et dimensions minimales.
3. Tester les compositions pertinentes : image gauche vs large, une vs deux colonnes de texte, infos latérales vs cartouches, tarifs compacts bas-gauche, répartition sur une ou deux rangées.
4. Réduire les marges excessives et les espacements avant de réduire la police.
5. **Agrandir** intelligemment le texte de fiches partenaires ou informations courtes au lieu de laisser un grand rectangle blanc.
6. Rééquilibrer la taille d'une photo pour remplir utilement l'espace lorsqu'il y a peu de texte (sans déformation).
7. Passer à 2 colonnes **quand cela améliore effectivement la lecture** et les hauteurs, pas systématiquement.
8. Réduire légèrement la police dans les limites des seuils lisibles, garder la hiérarchie titre/corps.
9. Si le contenu ne tient toujours pas, proposer **une deuxième diapositive uniquement si c'est indispensable**. Une continuation inutile est un défaut. Une continuation justifiée ne doit jamais couper un mot ou supprimer une liste.

**Important : réduire les grands espaces blancs**, en particulier la bande blanche sous une description courte, sur les fiches partenaires et sur les pages contenant 2 à 4 blocs. N'essaye pas de remplir chaque centimètre de décoration ; vise un équilibre éditorial cohérent, avec des marges intentionnelles mais pas d'énormes vides accidentels.

### 8.4. Densité contrôlée

Prévoir **Automatique / Aéré / Compact** ; pour chaque mode, expliciter le comportement sur la taille des photos, les marges et les polices. Le mode automatique choisit une composition lisible et fournit un avertissement lorsqu'un contenu excède vraiment une diapositive.

### 8.5. Titrage

- Exploiter la largeur disponible après pictogramme et éventuel badge.
- Ne pas laisser un bloc de titre minuscule à gauche avec un grand vide incohérent à droite.
- Détection des dates/sous-titres répétés : si « Du 15 au 28 février 2027 » est déjà dans le sous-titre, **ne pas le réimprimer automatiquement une seconde fois** sans intérêt.
- Les titres longs peuvent passer proprement à deux lignes, sans chevauchement avec le statut ou les photographies.

### 8.6. Statuts et fiches partenaires

- Nouveauté : étiquette vert pastel discrète.
- Dernière chance : encart orange clair, de préférence sur le côté, avec date limite ; ni gros rond rouge ni élément en biais.
- Partenaire : petit encart clairement libellé **« Partenaire CSE »**. Si le contenu est court, en agrandir la police / le visuel et recentrer le contenu verticalement de manière contrôlée ; éviter les 50 % de slide vide sans intention.

### 8.7. Fiches avec plusieurs éléments

Les pages avec plusieurs activités, partenaires ou annonces doivent compacter **intelligemment les espaces entre cartes**. Les cartes doivent former une grille régulière, cohérente, avec des hauteurs adaptées et **sans textes trop petits**. Une grille 1–6 éléments ne doit pas produire les mêmes marges qu'une page à élément unique.

### 8.8. Contrôles de débordement

Ajouter des contrôles programmatiques dans le moteur :

- aucun élément hors du cadre 16:9 ni du contenu utile hors bandeau/pied ;
- pas de rectangles textuels qui se chevauchent (sauf superposition explicitement voulue et documentée) ;
- pas de police sous le minimum autorisé pour le texte principal ;
- pas de mot tronqué sans alerte ;
- pas de cadre gris pour une image annoncée comme intégrée ;
- pas de badge/texte sur une photo illisible sans contraste ou fond adapté ;
- pas de prix € décalés dans la grille T1–T10.

Le bilan doit afficher des alertes compréhensibles à l'utilisateur avant export : « 2 textes trop longs », « 1 image inaccessible », « activité non validée », etc.

---

## 9. LES TEMPLATES : COUVERTURE FONCTIONNELLE ET QUALITÉ DE RENDU

Conserver au minimum les 13 familles actuellement disponibles, et les faire fonctionner sur le modèle de données unifié :

1. **Couverture hebdomadaire** : récapitulatif important, nouveautés, dernières chances, zones manuelles, édition complète après création.
2. **Calendrier de permanences** : statut par date, plages, horaires orange, légende dynamique, lien facultatif.
3. **Information** : message administratif, sections, pictogrammes et informations importantes.
4. **Classique activité** : voyages et activités détaillées ; description, plusieurs photos possibles, tarifs optionnels compacts, points, contacts.
5. **Immersif** : grande photo et informations courtes, titres visibles.
6. **Essentiel / affiche** : annonce courte, pictogramme/visuel, date, bouton lien.
7. **Animation / événement** : ateliers, spectacles, concerts, temps forts, programme.
8. **Nouveautés mosaïque** : 1 à 6 activités, étiquettes sobres, mise en page automatique selon quantité.
9. **Dernières chances** : date de fin et J−x visibles, orange pastel, cartes compactes.
10. **Offre partenaire** : remise, conditions, échéance, code, contact, encart « Partenaire CSE ».
11. **Programme à venir — liste** : ordre chronologique / catégories, adaptatif.
12. **Programme à venir — tableau** : dates, activité, catégorie, lieu, sans micro-police illisible.
13. **Règlement / modalités** : titres, sous-titres modifiables, sections, pagination maîtrisée et toujours en fin de MEL.

Ajouter un gabarit uniquement si une lacune fonctionnelle le justifie. **Mieux vaut 13 modèles irréprochables que 25 modèles instables.** Prévoir une **prévisualisation des modèles avec une vraie fiche de démonstration** et une indication « recommandé pour ce contenu ».

---

## 10. GESTION DES IMAGES : CORRECTION STRUCTURELLE ET FIABLE

C'est un point critique. **L'aperçu Web affiche parfois une image trouvée sur Internet, mais le PPTX exporté contient un rectangle gris ou aucune photo.** Cela ne doit plus arriver silencieusement.

### 10.1. Sources d'image acceptées

- Import de fichier local : JPEG/JPG, PNG, WebP (convertir proprement si nécessaire), avec limites et vérification de type/taille.
- Collage d'une image réelle depuis le presse-papiers ; confirmer qu'elle est bien stockée localement, pas simplement liée.
- Glisser-déposer de fichier image.
- Saisie d'une **URL d'image directe** ou éventuellement import depuis un site autorisé ; détecter si elle renvoie réellement un fichier image. Ne pas supposer qu'une URL de page HTML est une URL d'image.
- Plusieurs photos sur une fiche avec ordre/cadrage et alt text facultatif.

### 10.2. Ce qu'il faut comprendre techniquement : CORS

Un site **GitHub Pages 100 % client** ne peut pas récupérer en binaire toutes les images distantes : les règles **CORS des domaines sources** s'appliquent. **Ne promets jamais de contourner CORS par du JavaScript magique**, et n'installe pas un proxy public tiers incontrôlé ni une solution qui viole les conditions d'utilisation des images.

### 10.3. Pipeline d'image demandé

Définir un **pipeline unique** pour aperçu et export :

1. Sélection de l'image (fichier/collage/URL).
2. Vérification du type MIME, du contenu, de la dimension, des droits/limites et du chargement.
3. Si récupérable, conversion en `Blob`/`ArrayBuffer` ou data URL canonique et **copie locale IndexedDB** ; déduplication par identifiant robuste ; éviter les doublons de même image.
4. Si non récupérable : message clair **avant** de terminer la fiche, avec « Importer depuis l'ordinateur », « Coller une image », « Ouvrir l'URL » ; conserver la source distante comme référence seulement, sans déclarer l'image prête pour l'export.
5. Prévisualisation à partir de **la même ressource résolue** que celle qui sera embarquée dans le PPTX, pas une image `img src=URL` différente du chemin exportable.
6. Redimensionnement/rotation/cadrage (`cover`, `contain`) avec respect des proportions, EXIF si nécessaire ; qualité satisfaisante pour des slides HD, éviter surcompression ou pixelisation.
7. Préflight au moment de l'export : toutes les images requises ont des octets réellement disponibles ? En cas d'échec : **bloquer la génération du PPTX incomplet** ou demander explicitement de retirer/remplacer l'image ; ne jamais masquer l'échec derrière un cadre gris.
8. Intégrer l'image dans `ppt/media` du PowerPoint (pas une référence HTTP qui exige Internet), vérifier que les images de la slide sont présentes et affichées.
9. Inclure les images dans les sauvegardes JSON portables et restaurer aussi celles des fiches archivées ou dans la corbeille quand elles font partie de la sauvegarde.
10. Prévoir la suppression des images orphelines **sans supprimer celles encore référencées dans un MEL publié/snapshot**.

Si une solution d'import automatique d'URL de sites sans CORS est indispensable, proposer **une fonction serveur facultative contrôlée par le CSE**, avec domaine autorisé, vérification MIME/poids, limitations, sécurité SSRF (pas d'IP locale/interne, pas de redirection non contrôlée), journalisation minimale, authentification et quotas. Elle ne doit **pas** être une dépendance pour les imports de fichiers locaux ni l'usage normal de GitHub Pages. Documenter honnêtement les limites des URLs bloquées.

### 10.4. Tests images OBLIGATOIRES

Tester et démontrer séparément :

- photo JPG importée depuis ordinateur ;
- PNG transparent ;
- collage presse-papiers ;
- URL directe avec CORS autorisé ;
- URL bloquée par CORS ;
- URL invalidée/404 ;
- plusieurs photos d'une même fiche ;
- photo très large et photo portrait ;
- sauvegarde/restauration sur un autre navigateur/instance ;
- export d'un MEL de plusieurs pages avec images ;
- ouverture du PPTX et contrôle du **nombre et de la présence réelle des médias** dans son ZIP.

**Critère d'acceptation :** si l'image est déclarée « prête à exporter » dans l'éditeur, elle doit apparaître correctement dans le PPTX. Si elle n'est pas intégrable, l'utilisateur doit le savoir avant l'export et recevoir une action pour corriger.

---

## 11. EXPORT POWERPOINT, CANVA ET DOCUMENT COMPLET

### 11.1. PowerPoint : objets réellement modifiables

- Export d'une diapositive seule, d'une sélection de pages ou du **MEL complet en un seul `.pptx`**.
- Textes = zones de texte ; formes = formes ; pictogrammes = vecteurs quand possible ; liens cliquables ; images = médias embarqués ; pas une capture aplatie de la slide.
- Une **seule diapositive par activité par défaut** ; continuation uniquement lorsqu'impossible de respecter les seuils de lisibilité.
- Numérotation facultative, pied et bandeau cohérents.
- Noms de fichiers explicites : `CSE_MEL_2027_Semaine_XX.pptx` ou équivalent.
- Respect des liens `mailto:` des référents et de la destination « Plus d'infos ».
- Préflight des pages exclues, des textes tronqués, liens, photos et fiches à valider.
- Export fiable pour une présentation de **33, 50 voire 70 diapositives** ; progression et message d'erreur précis plutôt que blocage silencieux.

### 11.2. Aperçu = export : un seul moteur

L'aperçu et le PPTX doivent partir du **même modèle de layout immuable** : coordonnées, mesures, styles, retours de ligne, couleurs, marges, emplacements des images. Le navigateur doit montrer au plus près ce qu'obtiendra un utilisateur après import PPTX dans Canva/PowerPoint.

Pour chaque template et variante de contenu, produire :

- capture HTML ;
- fichier PPTX réel ;
- image/PDF rendu à partir du PowerPoint (LibreOffice ou PowerPoint si disponible) ;
- comparaison automatisée ou visuelle documentée ;
- correction si écart significatif, troncature, alignement incorrect ou image perdue.

### 11.3. Canva

- Conserver le lien de présentation Canva configurable et le bouton **« Ouvrir Canva »**.
- L'import PPTX dans Canva doit rester la solution fiable et documentée.
- **Ne pas affirmer que le lien `canva.link` suffit à autoriser un ajout automatique.** Une modification directe d'un design existant exige une intégration Canva officiellement autorisée et potentiellement un serveur sécurisé/une autorisation OAuth ou une application de service éligible.
- Si une API Canva adaptée est réellement disponible pour le compte du CSE, prévoir une intégration optionnelle testée sur une présentation de test. Sinon, garder cette fonction désactivée et expliquer clairement les prérequis. Pas de faux bouton « publié ».

### 11.4. MEL complet réutilisable et diffusable

Prévoir une interface de validation finale du MEL : aperçu de toutes les pages, ordre, nombre de diapositives, statut des images, statut des fiches, date de référence, lien de destination, règlement en dernier. Depuis cette interface, pouvoir **retourner éditer directement n'importe quelle page** et revenir au contrôle final sans perdre son travail.

---

## 12. PERFORMANCE, FIABILITÉ, SAUVEGARDES ET SÉCURITÉ

### 12.1. Performance ressentie

- Un MEL de 33 slides doit rester fluide en navigation/édition. Le travail sur une seule fiche ne doit pas reconstruire inutilement les 33 slides à chaque caractère.
- Prévoir cache des mesures et visuels, re-rendu ciblé, sauvegarde débouncée avec statut fiable, traitements d'images asynchrones, indicateur d'export.
- Mesurer l'impact réel en temps et mémoire (ne pas inventer de chiffres). Définir des budgets de performance réalistes et remonter les mesures.
- Réduire les gros `data:` dupliqués dans le DOM et gérer les `ObjectURL` correctement.

### 12.2. Sauvegarde et restauration

- Autosave local, sauvegardes JSON complètes et portables, images comprises.
- Migration sans perte depuis V9.6.2 et anciennes sauvegardes V6/V7/V8/V9.x.
- Créer un instantané avant toute migration majeure, suppression ou import en remplacement.
- Corbeille et restauration ; signaler les conflits ; ne pas perdre les personnalisations locales d'un MEL.
- Sauvegarde d'un MEL publié/snapshot indépendant de l'évolution ultérieure des fiches sources.
- Si plusieurs bénévoles doivent accéder à la même bibliothèque, maintenir **Supabase facultatif** avec RLS et rôles Rédacteur/Relecteur/Administrateur. Tester le cas de conflit sur une vraie instance si les accès existent, sinon indiquer que seul un serveur simulé a été testé.
- Empêcher les doublons au premier raccordement cloud et conserver les versions de conflit restaurables.

### 12.3. Sécurité

- Le dépôt GitHub Pages est public : ne pas y inclure de vraies listes de bénéficiaires, e-mails internes, fichiers du MEL réel, token privé, clé de service Supabase, secret Canva ou image confidentielle.
- Valider les URLs et le type des fichiers ; traiter les entrées comme non fiables ; prévenir les injections HTML/scripts et les protocoles dangereux.
- Ne pas inclure de proxy arbitraire non sécurisé.
- Journaliser les erreurs sans révéler les données personnelles.
- Contrôler les droits RLS côté base : pas seulement via une interface qui masque des boutons.
- Les contacts référents ont leurs e-mails dans les données, mais **on n'affiche que les noms sur les diapositives** ; avertir que les hyperliens `mailto:` peuvent être inspectés dans le PPTX.

### 12.4. Accessibilité / responsive

- Application utilisable sur écran portable standard, grand écran et tablette ; si l'édition complète sur mobile n'est pas réaliste, proposer une UX mobile claire avec fonctions essentielles sans casser le rendu.
- États de chargement, alertes et erreurs compréhensibles, contrastes, focus visible, saisie au clavier, labels, messages de validation contextualisés.
- Aucun saut en haut de page lors de la sélection de dates ou de saisies conditionnelles.

---

## 13. PLAN DE TESTS D'ACCEPTATION V10 — TESTS OBLIGATOIRES

Ne te limite pas à faire passer `node tests/run.js`. Ajoute des tests représentatifs et utilise de vrais exports. Les scénarios suivants sont des critères de livraison :

### A. Parcours complet du bénévole / MEL hebdomadaire

**A01.** Créer un MEL vierge pour une semaine : couverture éditable, permanences juste après, règlement à la fin.

**A02.** Créer une activité dans la bibliothèque, l'ajouter au MEL, l'éditer, sauvegarder, recharger l'application et la retrouver sans perte.

**A03.** Personnaliser le titre et le descriptif d'une activité dans un MEL uniquement : la fiche bibliothèque et un autre MEL restent inchangés.

**A04.** Modifier la fiche source : les MEL en brouillon qui la référencent voient la mise à jour ; le MEL publié archivé conserve son contenu figé.

**A05.** Dupliquer semaine 46 vers 47 : les permanences, règlement et informations permanentes sont conservés ; la date et le numéro de semaine changent ; la semaine 46 reste intacte.

**A06.** Recalculer les rubriques : dernière chance / nouveauté / en cours selon la nouvelle date, sans perdre les retouches manuelles.

**A07.** Ajouter une page d'information libre, l'insérer dans la bonne rubrique, modifier ses textes directement dans l'application.

**A08.** Modifier la couverture après composition ; y ajouter un message important ; constater sa présence dans l'export.

**A09.** Exclure puis réinclure une diapositive ; enregistrer/recharger : le choix reste intact et l'ordre du MEL reste conforme.

**A10.** Réordonner des pages à l'intérieur d'une rubrique ; tenter de déplacer le règlement avant les ouvertures : l'application préserve l'ordre éditorial.

**A11.** MEL de 33 pages : navigation rapide, aperçu accessible, sauvegarde, export complet, tout le contenu présent.

**A12.** MEL de 50–70 pages : pas de blocage non expliqué ; progression d'export ; validation de l'intégrité du PPTX.

### B. Typographie, lisibilité, cadrage et alignements

**B01.** Activité courte sans photo ni tarifs : police et illustration ajustées, pas de grand bloc blanc inutile.

**B02.** Activité moyenne avec deux photos + tarifs + points + participants : une seule slide lisible si le contenu le permet.

**B03.** Activité longue (400–900 mots) : répartition rationnelle, alerte de dépassement, continuation uniquement si nécessaire, aucun texte perdu.

**B04.** Désactivation des tarifs : aucun cartouche fantôme ni place réservée ; recomposition des autres blocs.

**B05.** Cartouche T1–T10 : ordre 4/4/2, T1/T5/T9 alignés à gauche, prix/€ alignés à droite, extérieur et T9/T10 sur la dernière ligne, tout à l'intérieur du rectangle.

**B06.** « Supplément single » court : intégré en haut à droite du cartouche ; supplément long : disposition alternative sans troncature ni ligne isolée au-dessous.

**B07.** Barre violette : marges égales, ni dépassement ni collage au bord supérieur/inférieur.

**B08.** Les montants `900 €`, `1 050 €`, `2 250 €`, `3 000 €` s'alignent correctement avec des espaces insécables ; test de prix plus grands (ex. `12 500 €`).

**B09.** Police et interligne : même nombre de lignes dans l'aperçu et dans le PPTX, aucune baisse sous le seuil lisible.

**B10.** Titre long + sous-titre + badge « Nouveauté » : pas de collision ; date pas répétée deux fois.

**B11.** Dernière chance en orange pastel latéral, nouveauté en vert pastel : taille contrôlée, rien au-dessus de la photo.

**B12.** Partenaire avec une petite remise et quelques lignes : titre/description agrandis, faible espace blanc accidentel.

**B13.** 1, 2, 3, 4, 5, 6 cartes dans la même page : grilles cohérentes, espacements proportionnés, pas de micro-police.

**B14.** Programme futur avec 20 entrées : pagination propre et titres/colonnes alignés.

**B15.** Règlement avec titres, sous-titre, listes, paragraphes et texte volumineux : aucun texte invisible et page finale correcte.

**B16.** Tous les 13 modèles : aucune forme hors cadre, pas de chevauchement involontaire ; capture de comparaison HTML/PPTX.

### C. Images — priorité absolue

**C01.** JPG local visible en aperçu et réellement embarqué dans le PPTX.

**C02.** PNG transparent visible et sans fond gris inattendu.

**C03.** Image collée du presse-papiers exportée et encore présente après fermeture/réouverture du navigateur.

**C04.** Lien Web direct autorisant CORS : import local effectif, image intégrée dans le PPTX et portable hors connexion.

**C05.** URL bloquée par CORS : message d'erreur explicite et solution de repli ; aucun « succès » d'export avec photo grise.

**C06.** URL 404/HTML : rejet propre, pas de plantage de l'éditeur.

**C07.** Photo portrait, paysage, grande résolution : respect du cadrage sans déformation.

**C08.** Deux images sur une fiche : les deux apparaissent dans le PPTX aux bons endroits.

**C09.** Sauvegarde JSON / restauration dans un autre environnement : les images restent disponibles.

**C10.** Inspection ZIP interne du PPTX : `ppt/media/` contient tous les médias requis ; rendu après conversion sans cadre gris.

### D. Formulaires et liens

**D01.** Date début : date fin préremplie au même jour ; date fin antérieure bloquée.

**D02.** Calendrier : clic sur plusieurs jours sans saut de scroll.

**D03.** Sélection « du… au… » puis horaires particuliers orange : mises à jour enregistrées et légende adaptée automatiquement.

**D04.** Permanence sans lien : aucun bouton inerte ; avec lien personnalisé : bouton fonctionnel en PPTX.

**D05.** Contact nom/e-mail : nom seul visible sur slide ; clic = `mailto:` dans HTML et PPTX ; sans e-mail = texte neutre.

**D06.** Catégorie créée puis renommée, reclassée et réutilisée : sauvegarde/rechargement et pictogramme adaptés.

**D07.** Barème T1–T10 : calculs exacts et séparés du rendu.

**D08.** Validation : brouillon, à relire, approuvé, export averti lorsque non validé ; pas de faux statut sécurisé en mode local.

### E. Sécurité / migrations / publication

**E01.** Ancien JSON V9.6.2 importé : aucune perte de fiches, images, MEL, pages et surcharges ; possibilité de retour via sauvegarde.

**E02.** Import de sauvegarde ancienne V6/V7/V8 selon parcours existant : pas de destruction silencieuse.

**E03.** Récupération d'un conflit Supabase : version locale sauvegardée, non publiée automatiquement.

**E04.** Dépôt GitHub public : aucune donnée réelle du MEL 2026-W46, aucun secret.

**E05.** Site déployable sous `/CSE_Massy/` avec chemins relatifs, bandeau HD chargé, icônes et bibliothèques disponibles.

**E06.** PPTX complet importable dans Canva : l'utilisateur peut sélectionner et éditer les textes sans dépendre de CSE Studio pour visualiser le fichier.

**E07.** Clavier / focus / responsive : parcours de création et édition faisable sans perte de données.

---

## 14. MÉTHODE DE DÉVELOPPEMENT ET CONTRÔLE QUALITÉ ATTENDUS

### Phase 1 — Diagnostic initial

- Inspection réelle des sources et de l'état du dépôt.
- Baseline des tests ; inventaire des problèmes graphiques ; bilan de ce qui fonctionne vs non.
- Analyse du MEL PDF de référence s'il est disponible.
- Diagramme bref du modèle bibliothèque → MEL → pages → layout → export.

### Phase 2 — Sécurisation de la donnée et du réemploi hebdomadaire

- Modèle des MEL/snapshots et des personnalisations locales.
- Création du MEL à partir de la semaine précédente.
- Préservation des éditions, stabilité des ID, migrations et sauvegardes.
- Gestion de toutes les familles de pages depuis l'éditeur.

### Phase 3 — Moteur graphique V10

- Tokens, métriques, calculs de placement, colonnes, redimensionnement de textes et photos.
- Finition des 13 modèles avec la priorité : classique, couverture, permanences, partenaires, derniers délais, nouveautés, plannings et règlement.
- Cartouche tarifs finalisé.
- Absence de grandes zones vides accidentelles et limitation des suites.

### Phase 4 — Pipeline images fiable et exports

- Import / validation / stockage / préflight / médias PPTX.
- Gestion d'erreurs claire et alternative légale/technique quand CORS bloque.
- Comparaison aperçu/PPTX, liens et formes modifiables.

### Phase 5 — Tests de production et finitions

- `node tests/run.js` + nouveaux tests V10 + tests e2e (Playwright ou équivalent si autorisé) dans un vrai navigateur.
- Génération de PDF/rendus d'un MEL témoin de **33 pages**, anonymisé, avec tous les modèles.
- **Captures avant/après** des cas difficiles (voyage tarifé, partenaire court, calendrier, couverture dense, règlement long).
- Vérification minutieuse des alignements avec des mesures géométriques, pas seulement « ça semble bon ».
- Corrections des bugs révélés jusqu'à ce que les critères d'acceptation soient satisfaits.

### Références graphiques à prioriser

Les captures fournies dans nos échanges démontrent les défauts à ne pas reproduire :

- Cartouche tarifs trop haut, puis trop large ; extérieur qui dépasse ; `€` désalignés ; T1/T5/T9 non alignés ; barre violette qui touche le cadre ; supplément single seul sous les tranches.
- Grande bande blanche sous une fiche voyage malgré photos et texte.
- Partenaire avec trop de blanc et typographie trop petite.
- Couverture insuffisamment éditable.
- Calendrier qui fait remonter la page après sélection d'une date.
- Photo issue du Web visible dans l'aperçu mais **cadre gris dans le PPTX**.

Conserve ces cas comme **fixtures de non-régression visuelle** et teste-les dans la nouvelle version.

---

## 15. LIVRABLES À ME REMETTRE

Je veux une **V10 réelle, complète et proche de la version finale**, contenant :

1. **Le code V10 intégral**, compatible GitHub Pages, sur une branche / pull request dédiée si accès GitHub autorisé ; autrement fournir l'arborescence, les fichiers modifiés et une archive de déploiement.
2. **Une migration non destructive** des données et un guide d'installation / mise à jour sans perdre les MEL précédents.
3. **Le MEL témoin** de 33 pages (fictif/anonymisé) généré depuis CSE Studio en `.pptx` réellement modifiable.
4. **Un dossier de captures** montrant les modèles et les corrections avant/après, avec exemples tarifé / non tarifé / partenaire / couverture / calendrier / règlement.
5. **Un rapport de tests** indiquant tests exécutés, réussites, échecs, limites de vérification et tests manuels nécessaires. Pas de pourcentage de réussite inventé.
6. **Un inventaire des améliorations concrètes** et des défauts corrigés (fichiers/modifications concernés).
7. **Un guide bénévoles** court : créer une fiche → créer/dupliquer un MEL → éditer des pages → vérifier les images → exporter.
8. **Une documentation technique** : modèle de données, mécanisme de snapshot, images, preview/PPTX, règles d'auto-layout, tests, limitations CORS et Canva.
9. **Des instructions de rollback** : comment revenir à V9.6.2 et restaurer une sauvegarde.
10. Si une fonctionnalité (API Canva, serveur image, collaboration réelle) dépend d'accès externes, **isoler ce prérequis** et fournir un fonctionnement local complet sans en faire une fausse promesse.

### Définition de « V10 terminée »

La V10 n'est **pas** terminée seulement parce que le projet compile ou parce que les tests unitaires passent. Elle est terminée lorsque :

- un bénévole crée une fiche et obtient une slide graphique propre **sans passer par PowerPoint pour corriger le contenu** ;
- il réutilise le MEL de la semaine précédente en conservant les pages et réglages fixes ;
- il peut modifier **toutes les diapositives** dans l'application, y compris la couverture, le règlement et les plannings ;
- les textes sont lisibles, les polices cohérentes, les montants et pictogrammes parfaitement alignés ;
- les espaces inutilisés sont limités et aucune continuation n'est générée sans raison réelle ;
- les photos déclarées prêtes dans l'éditeur apparaissent réellement dans le PPTX ;
- le MEL `.pptx` complet s'ouvre sans erreur, avec des textes/éléments modifiables et sans image grise ;
- les données V9.6.2 et les anciens MEL peuvent être repris sans perte ;
- la procédure de déploiement GitHub Pages et de retour arrière est reproductible ;
- les captures HTML et PowerPoint ont été examinées côte à côte pour les 13 modèles.

**Traite cette mission comme un travail de qualité produit destiné à un usage récurrent, pas comme une démo.** Chaque détail de police, marge, alignement, image, prix, date et comportement d'édition compte. Préfère corriger en profondeur un modèle ou une interaction problématique plutôt que cacher le problème ou le reporter. N'arrête pas le travail après un simple plan ; implémente, vérifie et livre le code.

---

## 16. PREMIÈRE ACTION QUE TU DOIS EFFECTUER MAINTENANT

1. Vérifie la branche et la version exacte du dépôt ; cherche le code **V9.6.2** et les derniers correctifs éventuels.
2. Lance `node tests/run.js` et documente le résultat brut.
3. Fais l'inventaire des 13 templates et des chemins d'export image.
4. Identifie les fonctions actuelles de duplication/actualisation d'un MEL et leurs limites.
5. Propose un **plan d'implémentation court et priorisé**, puis passe directement aux modifications du code.
6. Travaille d'abord sur la **duplication hebdomadaire non destructive**, l'**édition de toutes les pages**, le **moteur de mise en page partagé** et le **pipeline image/PPTX** ; ce sont les quatre piliers de V10.
7. À la fin, prépare une PR ou une archive testée et **une liste vérifiable de toutes les fonctionnalités livrées**.

**Tu es responsable de la qualité du résultat. Chaque critère ci-dessus doit être implémenté, testé ou explicitement déclaré non résolu avec la raison concrète.**
