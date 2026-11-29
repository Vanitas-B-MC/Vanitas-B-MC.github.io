# Fichiers de Bad Apple (ASCII)

La page `easter-egg/badapple.html` (code secret « badapple ») lit deux fichiers à placer ici :

| Fichier | Contenu |
|---|---|
| `video.mp4` | la vidéo, sans son (elle n'est jamais affichée telle quelle, seulement convertie en ASCII) |
| `musique.mp3` | la version 8 bits de la musique |

Sans `musique.mp3`, la page utilise le son de la vidéo. Sans `video.mp4`, elle affiche « SIGNAL PERDU ».

Rien n'est téléchargé tant que le visiteur n'a pas cliqué sur « Lancer ».

## Réduire la taille (ffmpeg)

L'ASCII fait au plus 200 colonnes : une vidéo de 240 px de large en niveaux de gris suffit largement.

```
ffmpeg -i source.mp4 -vf "scale=240:-2,hue=s=0" -an -c:v libx264 -crf 32 -preset slow -pix_fmt yuv420p video.mp4
ffmpeg -i reprise-8bits.mp3 -ac 1 -b:a 96k musique.mp3
```

Pour Bad Apple (environ 3 min 40), on obtient en général 2 à 4 Mo pour la vidéo et 2 à 3 Mo pour la musique.

Si la musique n'a pas tout à fait la même durée que la vidéo, la synchro se fait sur la musique : couper le silence du début de la musique (`-ss 0.5` par exemple) suffit en général à caler les deux.

## Droits

Vérifier les conditions de la vidéo et de la reprise 8 bits choisies (crédit de l'auteur, usage non commercial…) et les citer ici.
