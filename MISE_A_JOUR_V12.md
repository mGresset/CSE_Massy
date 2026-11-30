# CSE Studio V12 — Planning de diffusion des activités

## Prise en main

- Dans « Planning activités », sélectionner la date d'envoi envisagée pour le MEL. La liste montre l'éligibilité des activités à cette date, pas seulement leur état aujourd'hui.
- Cliquer sur « Planifier » pour changer les dates, la commission ou les règles d'annonce. Par défaut : annonce 7 jours avant ouverture, dernière chance à J−7. Les seuils sont réglables.
- « Générer le MEL » propose une actualisation du brouillon de la même date, une reprise du MEL précédent ou un nouveau MEL. Les MEL publiés ne sont jamais modifiés automatiquement.
- Les activités non éligibles sont mises en réserve avec leur page et ses retouches. Les changements de dates dans la bibliothèque ou le planning sont repris lors de l'ouverture du compositeur, du contrôle ou de l'export. Le mode manuel reste possible dans le compositeur.
- Pour avancer une ouverture réelle, changer sa date. Cette opération ne modifie pas le portail des inscriptions. Pour simplement annoncer plus tôt, changer le mode ou la date de première diffusion.
- Après import d'un PowerPoint, valider les données avant diffusion ; la liste est automatiquement alimentée. Une fiche importée sans dates d'inscription complètes apparaît comme « à compléter » et n'est pas automatiquement insérée.

## Exemple de simulation (fictif)

Inscriptions du 11 janvier au 1er février 2027, seuils de 7 jours :
- 3 janvier : non diffusée ; 4 janvier : annonce ; 11 janvier : nouveauté ; 18 janvier : inscriptions en cours ; 25 janvier au 1er février : dernière chance ; 2 février : clôturée et retirée du MEL.

## Préservation des données

Le schéma et les clés de stockage ne changent pas. `settings.announceDays`, `item.commission`, `item.melPublishFrom`, `item.melPublishMode`, `issue.scheduleEnabled` et `issue.scheduleParked` sont des ajouts normalisés. Les anciens MEL conservent le mode manuel. Les retouches locales des dates d'inscription sont ignorées pour le rendu en mode planifié afin de privilégier la date source ; elles restent enregistrées. Les pages en réserve restent référencées dans les sauvegardes d'images.

## Vérification

`node tests/run.js` exécute les 26 fichiers de tests, y compris les 9 scénarios V12 sur la période, la préannonce, les modes, les données manquantes, l'ordre, les mosaïques, le report, les sauvegardes et les instantanés.

Limites : Chromium bloque la navigation locale dans l'environnement de développement. Vérifier le menu et ses commandes sur GitHub Pages. La synchronisation réelle Supabase, une vraie fiche remplie du modèle de commission, l'import Canva et la diffusion par mail ne sont pas validés. CSE Studio génère un MEL à la demande ; il ne publie ni n'envoie de mail automatiquement.

## Installation et retour arrière

Sauvegarder le JSON et les photos avant installation. Déployer l'archive complète ou le correctif à partir de la V11.1, en préservant les chemins des fichiers. Les anciens documents de mise à jour restent dans le dépôt. Pour revenir en arrière, restaurer le code V11.1 et la sauvegarde JSON antérieure (les nouveautés V12 peuvent ne pas être interprétées par la V11.1).
