---
name: banque
description: Tenir l'index de la banque (clips, photos, écrans OBS, musique, sons du NAS) pour trouver une illustration par grep sans ouvrir une vidéo - scan ffprobe + planche contact, étiquettes écrites en lisant les planches, recherche, rejet. Utiliser quand dooc dit « indexe la banque », « j'ai ajouté des clips », « cherche un plan de… », ou avant de choisir les clips d'un montage.
---

# Banque

Idée reprise du skill `/broll` de Melvynx (`github.com/Melvynx/video-agent-skills`, MIT). La banque est lue **une fois** ; ensuite chaque montage trouve « établi électronique » par un grep, sans ouvrir de vidéo.

Commandes depuis `~/git/video-ia`. Tout vit sur le NAS (`//192.168.1.252/video-ia`, autre racine : `VIDEO_IA=...`) :

```text
banque/clips, banque/musique, banque/sons, ecrans/   les fichiers, jamais déplacés ni modifiés
banque/index.json        une entrée par fichier : type, durée, orientation, son, date, GPS, étiquettes, utilisé dans
banque/index.md          la même chose, une ligne par fichier, la plus récente en haut : ce qu'on greppe
banque/.planches/<id>.jpg  6 images du clip en 3x2 (photo : l'image réduite)
banque/.etiquettes/lot-NN.json  les étiquettes écrites
```

## Ajouter (nouveaux fichiers)

1. `node test-pitch/outils/banque-index.mjs` : lit seulement les fichiers inconnus (~1 s chacun) ; un fichier disparu passe `absent`.
2. Étiqueter les entrées sans `etiquettes` : lire leur planche et écrire `banque/.etiquettes/lot-NN.json` (NN suivant) :

```json
{ "<id>": { "titre": "5 mots max", "description": "ce qu'on voit, une phrase", "ambiance": "atelier",
  "mots": ["mots-clés en français", "synonymes", "termes techniques"], "lieu": "bureau",
  "moi": false, "defauts": ["flou de bougé", "son parasite", "sombre"], "debut_propre": 0 } }
```

   `moi` = dooc visible (main seule : oui seulement si sûr). `debut_propre` = seconde où la partie nette commence (case k sur 6 ≈ k/6 de la durée). Les mots du nom de fichier choisis par dooc (« 3s-utiles », « son-parasite ») sont des consignes : les reporter dans `defauts` et `debut_propre`. Plus de 10 fichiers à étiqueter : sous-agents Haiku par lots de 5, lancés ensemble, chacun écrit son `lot-NN.json` avec les mêmes règles.
3. `node test-pitch/outils/banque-index.mjs --fusion` : fusionne les lots et refait `index.md`. Un lot invalide ou un id manquant : le refaire.
4. Dire à dooc en une ligne ce qui est entré (« 4 clips ajoutés : imprimante 3D, Dell ouvert… »).

## Chercher

```bash
grep -i -E "électronique|arduino|établi" //192.168.1.252/video-ia/banque/index.md
grep -i "ram" //192.168.1.252/video-ia/banque/index.md | grep -v "flou"
```

Mots de ce que l'image doit montrer, synonymes joints par `|`. Classer : colle à la phrase, puis jamais utilisé, puis vertical (reel), puis sans défaut. Lire ensuite la planche des 2 ou 3 meilleurs : les étiquettes aident à trouver, seuls les yeux valident. Rien ne colle → la banque manque de cette image : le dire dans le rapport, ne jamais prendre un clip au hasard.

## Après un montage

Ajouter la prise (`prise-180136`) dans `utilise` des clips gardés, dans `index.json`, puis `node test-pitch/outils/banque-index.mjs --md`. Les montages suivants préfèrent les clips neufs.

## Rejeter

`"statut": "rejete"` sur l'entrée dans `index.json`, puis `--md` : il ne sort plus. Le fichier n'est jamais supprimé.
