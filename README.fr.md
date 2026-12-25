<p align="center">
  <img src="hub/src-tauri/icons/128x128@2x.png" width="128" alt="Edge Hub">
</p>

<h1 align="center">Edge Hub</h1>

<p align="center"><b>23 widgets tactiles pour le Corsair XENEON EDGE, réglés depuis une seule appli Windows.</b></p>

<p align="center">
  <a href="https://github.com/lhinari/EdgeHub/stargazers"><img alt="Étoiles" src="https://img.shields.io/github/stars/lhinari/EdgeHub?style=flat&logo=github&label=Stars&color=0a7cff"></a>
  <a href="https://github.com/lhinari/EdgeHub/releases"><img alt="Téléchargements" src="https://img.shields.io/github/downloads/lhinari/EdgeHub/total?style=flat&logo=github&label=Downloads&color=44cc11"></a>
  <a href="https://github.com/lhinari/EdgeHub/releases/latest"><img alt="Version" src="https://img.shields.io/github/v/release/lhinari/EdgeHub?style=flat&label=Release&color=a84dff"></a>
  <img alt="Windows" src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078d4?style=flat&logo=windows&logoColor=white">
  <img alt="Rust" src="https://img.shields.io/badge/Rust-natif-b7410e?style=flat&logo=rust&logoColor=white">
  <img alt="Tauri" src="https://img.shields.io/badge/Tauri-2-24c8db?style=flat&logo=tauri&logoColor=white">
  <img alt="iCUE" src="https://img.shields.io/badge/iCUE-5.47%2B-ffd400?style=flat">
</p>

<p align="center">
  <a href="https://github.com/lhinari/EdgeHub/releases/latest"><img alt="Télécharger" src="https://img.shields.io/badge/T%C3%A9l%C3%A9charger-Edge%20Hub%20pour%20Windows-0a7cff?style=for-the-badge&logo=windows&logoColor=white&labelColor=555"></a>
  <a href="https://www.corsair.com/newsroom/press-release/corsair-launches-open-widget-platform-for-the-xeneon-edge-14-5-lcd-touchscreen-on-elgato-marketplace"><img alt="XENEON EDGE" src="https://img.shields.io/badge/Fait%20pour-XENEON%20EDGE-a84dff?style=for-the-badge&labelColor=555"></a>
</p>

<p align="center"><a href="README.md">English</a> · <b>Français</b></p>

Edge Hub fait de l'écran tactile XENEON EDGE de 14,5" un tableau de bord pour ton bureau : un mixeur Wave Link qu'on règle au doigt, Discord (salons, messages, vocal), ta musique, les capteurs du PC, la météo, ton agenda, ton stream (OBS Studio, Meld Studio, Streamer.bot, VTube Studio), des outils de dessin et plus encore. Chaque widget est un widget iCUE normal ; le thème, les couleurs et les options de chacun se règlent dans iCUE. L'appli Edge Hub les relie à Wave Link, Discord, Steam et ton agenda, garde tes listes et règle les formes communes (arrondis, espacements, verre), avec un aperçu en direct de ton écran.

Tout se passe sur ton PC : pas de compte, pas de cloud. L'appli est un petit programme natif en Rust (Tauri 2) qui se range près de l'horloge et ne parle aux widgets que sur `127.0.0.1`. En français et en anglais.

## Captures

<table>
  <tr><td align="center"><img src="docs/screenshots/app.png" alt="L'appli Edge Hub : l'écran en direct et ses réglages"><br><sub>L'appli Edge Hub : l'écran en direct et ses réglages</sub></td></tr>
  <tr><td align="center"><img src="docs/screenshots/dashboard.png" alt="Tableau de bord : mixeur Wave Link, musique, horloge, capteurs"><br><sub>Tableau de bord : mixeur Wave Link, musique, horloge, capteurs</sub></td></tr>
  <tr><td align="center"><img src="docs/screenshots/voice.png" alt="Discord : serveurs, salons, messages en direct et vocal"><br><sub>Discord : serveurs, salons, messages en direct et vocal</sub></td></tr>
  <tr><td align="center"><img src="docs/screenshots/live.png" alt="Stream : scènes Meld, chat Twitch, événements, actions Streamer.bot"><br><sub>Stream : scènes Meld, chat Twitch, événements, actions Streamer.bot</sub></td></tr>
  <tr><td align="center"><img src="docs/screenshots/studio.png" alt="Atelier : images de référence, palettes, chronomètre"><br><sub>Atelier : images de référence, palettes, chronomètre</sub></td></tr>
  <tr><td align="center"><img src="docs/screenshots/day.png" alt="Ta journée : agenda, horloge, météo, liste"><br><sub>Ta journée : agenda, horloge, météo, liste</sub></td></tr>
  <tr><td align="center"><img src="docs/screenshots/games.png" alt="Jeux : ta bibliothèque Steam, lancée en deux appuis"><br><sub>Jeux : ta bibliothèque Steam, lancée en deux appuis</sub></td></tr>
</table>

## Les widgets

| | Widgets |
|---|---|
| **Son** | Mixeur Wave Link (un fader et un muet par canal, dans le mix de ton choix) · Wave Link compact (muet du micro en grand, faders de mix) · Music (ce que Windows joue : Apple Music, Spotify…) |
| **Discord** | Serveurs, salons, messages en direct, favoris, notifications, et vocal : qui parle, rejoindre, quitter, muet, micro et casque, volume de 0 à 200 % par personne |
| **Stream** | Scènes (OBS Studio ou Meld Studio : scènes, live, REC, clip, capture) · Chat (Twitch par Streamer.bot) · Événements (follows, abos, bits, raids, compteurs de la session) · Actions (un groupe d'actions Streamer.bot en boutons) · Avatar (expressions et raccourcis VTube Studio) · Prochain live (compte à rebours d'après ton planning) |
| **PC** | Mon PC (capteurs iCUE en anneaux ou barres) · Courbes (historique des capteurs) · Jeux (bibliothèque Steam) |
| **Journée** | Horloge (trois fuseaux) · Météo (Open-Meteo, sans clé) · Agenda (liens iCal) · Liste (tâches cochées au doigt) · Minuteur (Pomodoro) |
| **Dessin** | Référence (tes images, diaporama, glisser) · Palette (tes palettes en grand) · Commissions (client, étape, échéance) · Chrono (session et total du jour) |
| **Jeu** | Warframe (cycles des mondes ouverts, fissures, Baro Ki'Teer, sortie) |

Chaque widget a son guide dans l'appli (page **Guides**) : à quoi il sert, comment l'utiliser, comment le personnaliser.

## Installation

1. Télécharge `EdgeHubSetup.exe` dans les [Releases](https://github.com/lhinari/EdgeHub/releases/latest) et lance-le. L'appli n'est pas signée, donc Windows SmartScreen affiche un avertissement bleu : clique sur **Informations complémentaires**, puis **Exécuter quand même**.
2. Télécharge les fichiers `edge-*.icuewidget` qui t'intéressent dans la même release et importe-les dans iCUE (5.47 ou plus récent, 5.54 pour Music), puis place-les sur ton XENEON EDGE.
3. Ouvre Edge Hub (icône près de l'horloge) pour relier Wave Link et Discord, écrire tes listes (tâches, planning, palettes, commissions) et choisir la forme commune des cartes. Thème, fond, couleur, taille du texte et options de chaque widget se règlent dans iCUE.

Wave Link, Discord, Steam et l'agenda passent par Edge Hub : laisse-le tourner (il démarre avec Windows). Discord demande un réglage unique : Discord ne laisse piloter ton appli que par une appli que tu crées sur son portail développeur. La page **Connexions** te guide en cinq étapes.

Ensuite, Edge Hub se met à jour lui-même : il cherche les nouvelles versions sur GitHub et les installe depuis **À propos**, où tu choisis aussi le canal stable ou bêta et l’installation automatique. Les widgets se mettent à jour en important les nouveaux fichiers dans iCUE.

## Essayer les widgets sans EDGE

Le dépôt contient un simulateur : un écran de 2560 × 720 comme l'EDGE, des dispositions toutes faites, le panneau de réglages iCUE de chaque widget, des données de démo ou tes vrais logiciels, en français ou en anglais.

```
npm install
npm run build
npm run preview        # puis ouvre http://127.0.0.1:5500
```

## Compiler

Il faut Node.js 20+, Python 3 (pour le simulateur) et Rust avec les prérequis de Tauri 2.

```
npm install
npm run validate       # vérifie chaque widget avec l'outil iCUE
npm run package        # crée dist/edge-*.icuewidget
cd hub/src-tauri
npx tauri build        # crée l'installateur Windows
```

Chaque widget est dans `widgets/<catégorie>/edge-<nom>/`. Le code commun est dans `shared/lib/` et `npm run build` le copie dans chaque widget : on modifie `shared/`, jamais les copies. Pour ajouter un widget, crée son dossier dans la bonne catégorie : les scripts et l'installateur le trouvent seuls. Les icônes des widgets viennent de `scripts/icons.mjs` (`npm run icons`).

## Organisation du dépôt

```
widgets/
├── audio/          Mixeur Wave Link, Wave Link compact, Music
├── creative/       Référence, Palette, Commissions, Chrono
├── gaming/         Jeux (Steam), Warframe
├── productivity/   Horloge, Météo, Agenda, Liste, Minuteur
├── social/         Discord
├── streaming/      Scènes, Chat, Événements, Actions, Avatar, Prochain live
└── system/         Mon PC, Courbes
hub/                Edge Hub (Rust + Tauri 2) et sa fenêtre de réglages
shared/lib/         code commun à tous les widgets
scripts/            construction, paquets, icônes, serveur du simulateur
index.html          le simulateur
```


## Vie privée

Edge Hub n'écoute que sur `127.0.0.1:18950` et refuse les requêtes venant de sites web. Les réglages sont dans `%APPDATA%\EdgeHub\config.json` ; le secret de ton appli Discord et ses jetons restent dans un fichier à part et ne sont jamais envoyés aux widgets. À part GitHub, les seuls services en ligne sont ceux que tu actives : Open-Meteo (météo), warframestat.us (Warframe), tes liens d'agenda, Discord et les images de Steam. Pour chercher les mises à jour, il demande seulement à GitHub la liste des versions du projet ; l’installateur téléchargé est comparé à l’empreinte SHA-256 publiée par GitHub.

## Projet indépendant

Edge Hub n'est pas lié à Corsair. XENEON EDGE et iCUE sont des marques de Corsair ; Wave Link et Elgato de Corsair/Elgato ; Discord, Steam, Twitch, OBS Studio, Meld Studio, Streamer.bot et VTube Studio appartiennent à leurs propriétaires.
