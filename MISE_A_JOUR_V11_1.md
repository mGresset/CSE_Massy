# CSE Studio V11.1 — identité graphique personnalisable

Cette version est construite sur l'archive V11 (import des fiches « Vie du CSE »). Le schéma de sauvegarde et les clés localStorage/IndexedDB restent compatibles.

## Paramètres > Identité et liens / Identité graphique et diapositives

- Nom de l'organisme et titre du MEL : le sous-titre de l'application suit ces réglages. Le titre du numéro peut toujours être modifié dans le compositeur.
- Bandeau : import fichier, collage depuis le presse-papiers dans la zone dédiée, ou import URL quand les octets sont accessibles. Affichage facultatif, hauteur 35–176,25 px (sur un espace 1200 × 675), recadrage couvrir/contenir/étirer et point focal. La zone utile de la page est redistribuée. Le bouton de rétablissement revient au bandeau officiel.
- Palette : couleurs principales des diapositives, bordures et textes. Les catégories restent réglables séparément dans Paramètres > Catégories.
- Libellés récurrents : remplacement du libellé généré (correspondance exacte ou préfixe de rubrique), ajout de libellés personnalisés, retour aux valeurs par défaut.

## Composer le MEL > Propriétés de la page > Personnalisation graphique avancée

Sur chaque page non publiée :
- définir un bandeau spécifique ou conserver le bandeau commun ;
- sélectionner les textes, images et formes simples déjà générés (y compris les titres de couverture, les libellés et les encarts) ;
- modifier le texte, sa taille cible, sa couleur, son gras et son alignement ;
- remplacer les images existantes, ajuster le cadrage et le point focal ;
- modifier position et dimensions, couleur de remplissage des formes simples, masquer, rétablir les éléments ;
- réinitialiser la totalité des retouches de la page.

Les modifications sont locales au MEL ; les formulaires de la bibliothèque restent le moyen recommandé de modifier les données métier (dates, tarifs, descriptifs, photos, liens) dans toutes les semaines. Les retouches avancées utilisent une empreinte de l'élément d'origine : une recomposition qui ne reconnaît plus l'élément signale la retouche devenue obsolète au lieu de l'appliquer à un autre texte. Les alertes de débordement et de chevauchement restent visibles. Les coordonnées manuelles restent sous la responsabilité de l'utilisateur.

Le bandeau officiel existant est une image plate : son texte interne ne peut pas être modifié comme du texte natif. Il est possible de remplacer cette image en totalité. La police du moteur reste Arial pour conserver la cohérence des mesures Web/PPTX. Les pictogrammes vectoriels ne constituent pas des groupes de dessin librement décomposables dans cet éditeur ; il ne s'agit pas d'un logiciel de dessin libre complet.

## Export et sauvegarde

- Le bandeau officiel à hauteur d'origine reste dans le masque PowerPoint, sans recompression. Les variantes personnalisées sont des images natives sur la page ; les pages sans bandeau n'utilisent pas ce masque.
- Les retouches utilisent le même modèle de rendu HTML/PPTX. Un lien d'image bloqué par CORS n'est pas accepté comme image intégrée : importer le fichier ou coller l'image.
- Les images de design référencées sont incluses dans les sauvegardes JSON, protégées de la suppression des images orphelines et prises en compte dans les instantanés des MEL. La synchronisation documentaire Supabase transmet les nouvelles références accompagnées de leurs octets lorsque disponibles.
- Les MEL déjà publiés gardent leur apparence historique, y compris les anciens numéros créés avant l'introduction de ces réglages.

## Validation

Commande : `node tests/run.js`. 25 suites réussies, dont 12 vérifications spécifiques V11.1. Contrôle du PPTX : versions avec bandeau personnalisé, officiel et absent, image native, texte modifiable et nombre de médias. Démo convertie dans LibreOffice, première diapositive inspectée visuellement.

Limites : Chromium bloque la navigation locale dans l'environnement de développement (`ERR_BLOCKED_BY_ADMINISTRATOR`) ; les parcours interactifs de l'éditeur et les essais réels Supabase/Canva doivent encore être validés sur le site déployé. Les restrictions CORS des sites tiers ne peuvent pas être levées par GitHub Pages.

## Déploiement

Sauvegarder le projet au format JSON avant installation. Décompresser le ZIP à la racine du dépôt GitHub existant, remplacer les fichiers correspondants, effectuer un commit et recharger l'application avec Ctrl+Maj+R. Les fichiers HTML portent un nouveau suffixe de cache `11.1.0`.
