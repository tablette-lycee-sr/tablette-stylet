# Atelier d'annotation au stylet

Prototype autonome en HTML, CSS et JavaScript, destiné à être testé sur une tablette Lenovo Tab K11 avec son stylet.

## Lancer le prototype

- Ouvrir `index.html` dans un navigateur récent.
- Pour un test sur tablette, publier les trois fichiers (`index.html`, `styles.css`, `app.js`) sur un dépôt GitHub puis activer GitHub Pages.
- Aucun serveur, compte, bibliothèque externe ou installation n'est nécessaire.

## Fonctions incluses

- Stylet et souris pour dessiner ; le doigt ne dessine pas et sert à déplacer la zone de travail.
- Stylo avec variation d'épaisseur selon la pression lorsqu'elle est transmise par le matériel.
- Surligneur, gomme, quatre couleurs, réglage d'épaisseur.
- Annuler / rétablir, zoom, ajustement à la fenêtre.
- Chargement d'une image comme fond de copie.
- Sauvegarde et réouverture d'un projet JSON (fond + annotations).
- Export PDF via la boîte d'impression du navigateur : choisir « Enregistrer au format PDF ».

## Limites connues de cette première version

- Le fond est une image (PNG, JPG, WEBP…), pas encore un PDF multipage.
- L'export PDF passe par l'impression du navigateur. Vérifier l'aperçu et choisir les marges minimales / aucune marge si le navigateur le propose.
- Le rejet de la paume dépend aussi du système Android et du stylet. Le prototype ignore les événements tactiles sur la surface d'écriture ; le comportement doit être vérifié sur la K11.
- La fluidité réelle et la pression doivent être évaluées sur le matériel cible. `getCoalescedEvents()` est utilisé lorsqu'il est disponible, avec repli sur l'événement standard.
- Les annotations sont conservées en coordonnées normalisées et redessinées sur le canvas. Le dessin est lissé par courbes quadratiques, mais ce prototype n'est pas encore un moteur d'encrage professionnel avec prédiction de trajectoire.

## Compatibilité navigateur

Le prototype utilise les Pointer Events, disponibles dans les versions modernes de Chrome et Firefox. Il n'impose donc pas Chrome. En revanche, la qualité de transmission de la pression, la fréquence des événements et le rejet de la paume peuvent varier selon le navigateur, Android et le stylet. Tester les deux navigateurs sur la tablette reste la meilleure façon de trancher.

## Évolutions possibles

1. Import et affichage de PDF multipages.
2. Export PDF direct avec pages de dimensions adaptées.
3. Enregistrement automatique local (IndexedDB).
4. Prédiction de trajectoire et moteur de lissage plus avancé.
5. Outils de sélection, déplacement et suppression d'annotations.
