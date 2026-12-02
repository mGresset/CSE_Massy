# CSE Studio V13

La V13.1 ajoute une liste de préparation du vendredi, le suivi du partage par fiche et la comparaison des versions. Retrouvez les exemples et la configuration détaillée dans le [guide d’utilisation intégré](guide.html). Si la migration V13 est déjà installée, la V13.1 utilise le même schéma.

## Préparer le MEL du vendredi

Dans **Planning**, choisissez un jour de la semaine à préparer. Le planning affiche le numéro du MEL et son vendredi d’envoi. Par exemple, le MEL de la semaine 50, qui commence le lundi 7 décembre 2026, est préparé pour le **vendredi 4 décembre**. Les inscriptions qui se terminent ce vendredi restent éligibles. La duplication propose la semaine suivante, y compris au changement d’année.

Cliquez sur **Générer le MEL**, relisez les diapositives puis exportez le PowerPoint. Les fiches portent les mentions **Nouveauté** et **Dernière chance**. La couverture générale conserve sa sélection. Le courriel reste à envoyer par le circuit habituel du CSE.

Dans une fiche ou dans le planning, ouvrez **Saisir une plage de dates**, écrivez par exemple « 2 octobre - 3 décembre », puis cliquez sur **Appliquer**. Les deux dates restent modifiables. L’année proposée apparaît sous le champ. L’import PowerPoint emploie la même lecture et propose l’année courante à Paris quand le texte ne la précise pas. Une période qui traverse le Nouvel An peut s’écrire « 27 décembre 2026 – 3 janvier 2027 ».

Les activités passent dans les archives le lendemain de la clôture des inscriptions, selon la date à Paris. L’application vérifie les échéances à l’ouverture, pendant l’utilisation et à la reprise de l’onglet. Dans **Bibliothèque**, cochez **Afficher les archives**. Prolonger la clôture réactive une activité archivée automatiquement. Une archive manuelle conserve son statut.

## Installer la mise à jour

1. Téléchargez une sauvegarde JSON depuis **Outils → Sauvegardes et exports**.
2. Déployez les fichiers V13 à la racine du site existant. Les adresses de l’application et du compositeur restent utilisables.
3. Si vous utilisez le partage, appliquez la migration de la section suivante avant de reconnecter l’équipe.
4. Ouvrez la bibliothèque puis un brouillon. Son numéro de semaine est conservé et sa diffusion est recalée au vendredi précédent. Les anciennes mosaïques des brouillons sont remplacées par les fiches correspondantes. Les numéros publiés avec instantané restent consultables avec leurs pages d’origine.

## Activer l’espace partagé

Le fonctionnement local est disponible dès l’ouverture du site. Pour le travail à plusieurs, utilisez le même projet Supabase sur tous les postes.

1. Dans le **SQL Editor** du projet, exécutez les scripts dans cet ordre sur une installation neuve. Pour une instance déjà en V9 à V12.1, seul le dernier script est nécessaire. [Schéma initial](supabase/schema.sql) · [Migration V9](supabase/v9_migration.sql) · [Migration V13](supabase/v13_migration.sql)
2. Dans **Authentication**, activez la connexion par e-mail avec vérification de l’adresse. Autorisez les nouvelles inscriptions si les bénévoles doivent pouvoir activer leur compte eux-mêmes. Configurez l’envoi des e-mails et les URL de redirection correspondant aux pages réelles du site, y compris `mel.html` si elle sert à se connecter. [Connexion par e-mail dans Supabase](https://supabase.com/docs/guides/auth/auth-email-passwordless)
3. Créez et vérifiez le premier utilisateur administrateur dans Supabase. Dans le SQL Editor, exécutez la commande suivante avec son adresse réelle. Sur une installation existante, un administrateur déjà déclaré conserve ses droits.

```sql
insert into public.cse_members(user_id, role)
select id, 'admin' from auth.users where lower(email) = lower('admin@exemple.fr')
on conflict (user_id) do update set role = excluded.role, commissions = null;
```

4. Renseignez l’URL du projet et sa **clé publique** dans **Espace partagé → Configuration**. Pour préconfigurer tous les appareils, renseignez ces mêmes valeurs dans [cloud-config.js](js/cloud-config.js). Gardez les clés secrètes et `service_role` côté serveur.
5. Connectez-vous par le lien reçu par e-mail. Dans **Comptes et commissions**, choisissez **Autoriser un compte**, renseignez l’adresse et les droits. Le bénévole peut alors demander son lien depuis l’application. Le compte apparaît en attente jusqu’à sa première connexion si son adresse n’est pas encore vérifiée.

| Accès | Actions dans l’espace partagé |
|---|---|
| Lecture seule | Consulter les fiches et les diapositives de toutes les commissions |
| Rédaction par commission | Créer, planifier et modifier les fiches des commissions attribuées, consulter les autres fiches et les MEL |
| Relecture et validation | Lire les fiches et synchroniser leur statut éditorial |
| Coordination | Modifier les fiches de toutes les commissions, composer et partager les MEL |
| Administration | Gérer les comptes, les droits, les réglages partagés, les fiches et les MEL |

Les anciens comptes **Rédacteur** conservent leur accès de coordination. Pour les limiter, ouvrez **Modifier**, choisissez **Rédaction par commission** et sélectionnez leurs commissions. Le champ **Commission responsable** de la fiche détermine les droits. Pour une ancienne fiche sans commission, un administrateur ou un coordinateur doit renseigner ce champ. **Retirer** révoque l’accès au serveur.

## Travailler depuis deux postes

Chaque navigateur conserve une copie locale. La synchronisation automatique est activée par défaut pour les comptes autorisés. Elle démarre à la connexion, envoie les modifications après trois secondes de pause et recherche les nouveautés de l’équipe toutes les minutes lorsque l’onglet est visible. Elle reprend au retour sur l’onglet ou au rétablissement du réseau. Les mises à jour reçues qui pourraient interrompre une saisie attendent la sortie du champ ou la fermeture du dialogue.

Dans **Espace partagé**, vous pouvez consulter l’état du partage, cliquer sur **Synchroniser maintenant** ou désactiver la synchronisation automatique pour ce navigateur. Hors ligne, une session déjà ouverte garde les modifications sur l’appareil en attendant la prochaine connexion. Après un effacement uniquement local, la prochaine synchronisation peut récupérer les données présentes sur le serveur.

Les diapositives d’un MEL publié utilisent son instantané. Une correction de la fiche source sert aux brouillons et aux prochaines éditions.

En cas de modification concurrente, consultez le bilan dans **Espace partagé**. Il indique les éléments reçus, envoyés ou en conflit. Les copies locales récupérées restent disponibles pour comparer ou reprendre le travail. La déconnexion ferme l’accès à l’application partagée sur ce navigateur. Les données déjà téléchargées sur le poste y restent jusqu’à leur effacement.

## Repartir de zéro

- **Effacer cet appareil** supprime les fiches, MEL, réglages, photos, archives, corbeille, instantanés et données migrées de ce navigateur. La connexion à l’espace partagé et les fichiers JSON téléchargés sont conservés.
- **Effacer aussi l’espace partagé** est réservé à l’administrateur. Cette action efface également les fiches, documents MEL, réglages et journaux du serveur. Les comptes et leurs droits sont conservés. Une ancienne copie sur un autre poste doit être effacée avant sa prochaine synchronisation.

Les deux actions demandent de saisir **EFFACER**. En mode local ou connecté, vous pouvez télécharger une sauvegarde avant de confirmer. Pour sauvegarder l’état le plus récent du partage avant une remise à zéro, synchronisez d’abord l’appareil administrateur et vérifiez le bilan.
