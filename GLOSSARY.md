# Montage vidéo

Transformer une vidéo face caméra brute en vidéo montée, puis la relire et la corriger.

## Matière

**Rush** :
La vidéo brute filmée, avant toute coupe.
_Avoid_ : source, brut

**Prise** :
Un rush et tout ce qu'on en tire (transcription, réglages, montage), rangés dans un dossier `prise-*`.
_Avoid_ : projet, take

**Série** :
Un groupe de prises qui vont ensemble (même tournage ou même thème).

**Montage** :
La vidéo finie, issue du rush après coupes, étalonnage, sous-titres et habillage.
_Avoid_ : rendu, vidéo montée

**Livrable** :
Le dossier publié d'une prise terminée : le montage et ses à-côtés (légende, miniature).
_Avoid_ : export

## Relecture

**Phrase** :
Un groupe de mots du rush, séparé du suivant par une pause de plus de 0,6 s ou par une ponctuation de fin.
_Avoid_ : segment, ligne

**État** (d'une phrase) :
Gardée (aucun mot coupé), coupée (tous les mots coupés) ou partielle.

**Coupe** :
Une plage de mots retirée du montage, avec sa raison.

**Illustration** :
Un clip ou un écran inséré par-dessus une phrase.
_Avoid_ : insert, b-roll

**Note** :
Ce que le relecteur écrit sur une phrase.
_Avoid_ : commentaire

**Consignes** :
L'ensemble des notes d'une prise, mises en forme pour être données à Claude.
_Avoid_ : retours, export des notes

**Banque** :
Les clips réutilisables entre prises pour illustrer.

**Écrans** :
Les captures OBS disponibles pour illustrer.

**Index** (de la banque) :
La liste de la banque avec une ligne par fichier (durée, orientation, étiquettes), qu'on cherche par grep. Tenue par le skill `banque`.

**Style** :
Les règles de montage mesurées sur un reel de quelqu'un d'autre (coupes, cadrage, sous-titres, son), rangées dans `styles/<nom>/`. Une source de la charte, jamais copiée entière.
_Avoid_ : steal, template

**Charte** :
Les choix visuels propres à la chaîne de dooc (couleurs, polices, formes, règles d'habillage), dans `charte.md`, tirés de plusieurs styles.
