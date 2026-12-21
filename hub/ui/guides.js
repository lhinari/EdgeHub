/* Guides du Edge Hub : un par widget, en français et en anglais.
   Chaque guide : use (à quoi il sert), how (l'utiliser), custom (réglages dans iCUE), hub (réglages dans Edge Hub, s'il y en a), tips (bon à savoir).
   Rendus avec translate="no" : le moteur de traduction n'y touche pas, la langue est choisie ici. */
window.GUIDES = {
  start: {
    fr: { t: 'Bien démarrer', use: 'Edge Hub relie les widgets « Edge » de ton XENEON EDGE à Wave Link, Discord ou Steam, et garde ce qu’iCUE ne sait pas régler.',
      how: ['Installe Edge Hub : il démarre avec Windows et reste près de l’horloge.', 'Dans iCUE, ouvre le XENEON EDGE, puis « Widgets » : importe les fichiers .icuewidget (bouton +).', 'Pose les widgets sur l’écran et choisis leur taille (S, M, L ou XL) dans iCUE.', 'Reviens ici : chaque widget posé apparaît dans « Widgets ». Dans iCUE, touche un widget pour ouvrir ses réglages.'],
      hub: ['Les formes communes : arrondis, espaces, verre, graisse des titres, accessibilité.', 'Ce qui s’écrit ou se choisit dans une liste : tâches, planning, agenda, palettes, commissions, canaux de Wave Link.'],
      custom: ['Thème, couleur, fond, taille du texte et affichage : dans les réglages de chaque widget.', 'Les widgets suivent la langue d’iCUE.'],
      tips: ['Deux copies du même widget ? Donne-leur deux noms différents dans iCUE (réglage « Nom dans le Hub ») : chacune aura ses propres listes.', 'Le « Mode démo » d’un widget (réglage iCUE) montre de fausses données, pratique pour essayer.', 'Tes réglages sont sauvegardés tout seuls : page Mes données.'] },
    en: { t: 'Getting started', use: 'Edge Hub links the "Edge" widgets on your XENEON EDGE to Wave Link, Discord or Steam, and holds what iCUE cannot set.',
      how: ['Install Edge Hub: it starts with Windows and stays near the clock.', 'In iCUE, open the XENEON EDGE, then "Widgets": import the .icuewidget files (+ button).', 'Place the widgets on the screen and pick their size (S, M, L or XL) in iCUE.', 'Come back here: every placed widget shows up in "Widgets". In iCUE, tap a widget to open its settings.'],
      hub: ['The shared shapes: corners, spacing, glass, title weight, accessibility.', 'What you write or pick from a list: tasks, schedule, calendar, palettes, commissions, Wave Link channels.'],
      custom: ['Theme, color, background, text size and display: in each widget’s settings.', 'Widgets follow the iCUE language.'],
      tips: ['Two copies of the same widget? Give them two names in iCUE ("Name in the Hub" setting): each gets its own lists.', 'A widget’s "Demo mode" (iCUE setting) shows fake data, handy to try it out.', 'Your settings are backed up automatically: My data page.'] }
  },
  mixer: {
    fr: { use: 'Le son de Wave Link sur l’Edge : un fader et un bouton muet par canal, dans le mix choisi.',
      how: ['Glisse un fader du doigt pour régler un canal ; plusieurs doigts à la fois marchent.', 'Touche l’icône d’un canal ou son bouton rond pour le couper.', 'Les onglets en haut changent de mix (Son perso, Stream…).'],
      hub: ['Mix au démarrage, canaux affichés (masque ceux que tu ne touches jamais).'],
      custom: ['Niveau du mix, pourcentages, boutons muet.'],
      tips: ['Wave Link doit être ouvert, et Edge Hub en marche : c’est lui qui parle à Wave Link.'] },
    en: { use: 'Wave Link audio on the Edge: one fader and one mute button per channel, in the chosen mix.',
      how: ['Slide a fader with your finger to set a channel; several fingers at once work.', 'Tap a channel’s icon or its round button to mute it.', 'The tabs at the top switch mix (Personal, Stream…).'],
      hub: ['Mix at startup, channels shown (hide those you never touch).'],
      custom: ['Mix level, percentages, mute buttons.'],
      tips: ['Wave Link must be open, and Edge Hub running: it is what talks to Wave Link.'] }
  },
  compact: {
    fr: { use: 'Le micro en grand et l’essentiel de Wave Link dans une petite place.',
      how: ['Le gros bouton coupe ou rallume ton micro dans les mix choisis.', 'Les faders règlent le niveau des mix, les pastilles coupent un canal.'],
      hub: ['Micro, mix où il est coupé, faders et pastilles affichés.', 'Les mix où agissent les pastilles.'],
      custom: ['Thème, fond, couleur et taille du texte.'],
      tips: ['Taille S idéale : il tient à côté d’un plus gros widget.'] },
    en: { use: 'Your mic in big and the Wave Link essentials in a small space.',
      how: ['The big button mutes or unmutes your mic in the chosen mixes.', 'Faders set the mix levels, dots mute a channel.'],
      hub: ['Mic, mixes where it is muted, faders and pills shown.', 'Mixes the pills act on.'],
      custom: ['Theme, background, color and text size.'],
      tips: ['Size S fits best: it sits next to a bigger widget.'] }
  },
  music: {
    fr: { use: 'Ce qui joue sur ton PC : pochette, titre, artiste, lecture, morceau précédent et suivant.',
      how: ['Touche lecture, pause, précédent ou suivant.', 'Marche avec Apple Music, Spotify, FocalSonic et les lecteurs qui s’affichent dans les contrôles média de Windows.'],
      custom: ['Pochette floutée en fond : oui ou non.'],
      tips: ['Windows ne donne ni la progression, ni le volume, ni les paroles : le widget ne les montre donc pas.'] },
    en: { use: 'What’s playing on your PC: cover, title, artist, play, previous and next.',
      how: ['Tap play, pause, previous or next.', 'Works with Apple Music, Spotify, FocalSonic and any player shown in Windows media controls.'],
      custom: ['Blurred cover in the background: on or off.'],
      tips: ['Windows gives neither progress, volume nor lyrics, so the widget does not show them.'] }
  },
  clock: {
    fr: { use: 'L’heure et la date en grand, avec trois fuseaux horaires.',
      how: ['Rien à toucher : elle se met à l’heure de Windows.'],
      custom: ['Trois fuseaux choisis parmi 35 villes, secondes, format 24 h ou 12 h, date.'],
      tips: ['Un fuseau vide est masqué.'] },
    en: { use: 'Time and date in big, with three time zones.',
      how: ['Nothing to touch: it follows the Windows clock.'],
      custom: ['Three zones picked from 35 cities, seconds, 24 h or 12 h format, date.'],
      tips: ['An empty zone is hidden.'] }
  },
  pc: {
    fr: { use: 'Les capteurs du PC (températures, charge, ventilateurs) en anneaux ou en barres.',
      how: ['Choisis les capteurs dans les réglages du widget dans iCUE (ils viennent d’iCUE).'],
      custom: ['Style anneaux ou barres, température et vitesse maximales des jauges.'],
      tips: ['Si un capteur manque, vérifie qu’iCUE le voit (page Tableau de bord d’iCUE).'] },
    en: { use: 'PC sensors (temperatures, load, fans) as rings or bars.',
      how: ['Pick the sensors in the widget settings in iCUE (they come from iCUE).'],
      custom: ['Rings or bars, maximum temperature and speed of the gauges.'],
      tips: ['If a sensor is missing, check that iCUE sees it (iCUE Dashboard page).'] }
  },
  graph: {
    fr: { use: 'L’historique des capteurs du PC en courbes, avec minimum et maximum.',
      how: ['Choisis les capteurs dans les réglages du widget dans iCUE.'],
      custom: ['Capteurs, durée affichée (1 à 30 minutes), échelle fixe ou automatique, courbe remplie, maximums.'],
      tips: ['L’historique repart de zéro quand iCUE recharge le widget.'] },
    en: { use: 'PC sensor history as graphs, with minimum and maximum.',
      how: ['Pick the sensors in the widget settings in iCUE.'],
      custom: ['Sensors, time shown (1 to 30 minutes), fixed or automatic scale, filled curve, maximums.'],
      tips: ['History starts over when iCUE reloads the widget.'] }
  },
  timer: {
    fr: { use: 'Un minuteur Pomodoro pour travailler par sessions, avec pauses.',
      how: ['Touche lecture pour lancer, pause pour arrêter, la flèche pour passer à la phase suivante.', 'Les onglets choisissent Concentration, Pause ou Longue pause.'],
      custom: ['Durée de chaque phase, sessions avant la longue pause, son à la fin, enchaînement automatique.'],
      tips: ['Il continue même si iCUE recharge le widget.'] },
    en: { use: 'A Pomodoro timer to work in sessions, with breaks.',
      how: ['Tap play to start, pause to stop, the arrow to skip to the next phase.', 'Tabs pick Focus, Break or Long break.'],
      custom: ['Length of each phase, sessions before the long break, sound at the end, auto-continue.'],
      tips: ['It keeps running even if iCUE reloads the widget.'] }
  },
  tasks: {
    fr: { use: 'Une liste de tâches écrite ici, cochée du doigt sur l’Edge.',
      how: ['Écris les tâches dans Edge Hub, une par ligne.', 'Touche une tâche sur l’Edge pour la cocher.'],
      hub: ['Les tâches, une par ligne.', 'Boutons « Retirer les tâches faites » et « Tout décocher ».'],
      custom: ['Titre, tâches faites en bas.'],
      tips: ['Les cases cochées s’enregistrent dans le Hub : il doit être en marche.'] },
    en: { use: 'A to-do list written here, checked with your finger on the Edge.',
      how: ['Write the tasks in Edge Hub, one per line.', 'Tap a task on the Edge to check it.'],
      hub: ['The tasks, one per line.', '"Remove done tasks" and "Uncheck all" buttons.'],
      custom: ['Title, done tasks at the bottom.'],
      tips: ['Checked boxes are saved in the Hub: it must be running.'] }
  },
  nextlive: {
    fr: { use: 'Le compte à rebours jusqu’à ton prochain live, d’après ton planning.',
      how: ['Écris ton planning dans Edge Hub, un live par ligne : « Mercredi 19:00 = Jeu ».'],
      hub: ['Le planning, un live par ligne.'],
      custom: ['Durée d’un live (pour afficher « En direct »), secondes le jour J.'],
      tips: ['Les jours s’écrivent en français ou en anglais.'] },
    en: { use: 'Countdown to your next stream, from your schedule.',
      how: ['Write your schedule in Edge Hub, one stream per line: "Wednesday 19:00 = Gaming".'],
      hub: ['The schedule, one stream per line.'],
      custom: ['Stream length (to show "Live"), seconds on the day.'],
      tips: ['Days can be written in French or English.'] }
  },
  weather: {
    fr: { use: 'Le temps qu’il fait, les prochaines heures et les prochains jours.',
      how: ['Écris ta ville dans les réglages du widget, dans iCUE.'],
      custom: ['Ville, heures et jours affichés, vent.'],
      tips: ['Données Open-Meteo, gratuites et sans compte.'] },
    en: { use: 'Current weather, the next hours and the next days.',
      how: ['Type your city in the widget settings in iCUE.'],
      custom: ['City, hours and days shown, wind.'],
      tips: ['Open-Meteo data, free and with no account.'] }
  },
  warframe: {
    fr: { use: 'Warframe d’un coup d’œil : cycles des mondes, fissures, Baro Ki’Teer et sortie du jour.',
      how: ['Rien à toucher : tout se met à jour seul.'],
      custom: ['Plateforme, cycles affichés.'],
      tips: ['Le service public de Warframe a parfois du retard : le widget recalcule les cycles lui-même.'] },
    en: { use: 'Warframe at a glance: world cycles, fissures, Baro Ki’Teer and the daily sortie.',
      how: ['Nothing to touch: everything updates by itself.'],
      custom: ['Platform, cycles shown.'],
      tips: ['The public Warframe service sometimes lags: the widget computes the cycles itself.'] }
  },
  scenes: {
    fr: { use: 'Les scènes d’OBS Studio ou de Meld Studio en tuiles, avec live, REC, clip et capture.',
      how: ['Touche une scène pour l’afficher.', 'Lancer ou couper le live se fait en deux appuis.'],
      custom: ['Logiciel de stream, commandes affichées, deux appuis pour le live, scènes verticales de Meld, colonnes.'],
      tips: ['OBS : dans Outils > Paramètres du serveur WebSocket, active le serveur (port 4455) et copie le mot de passe dans les réglages iCUE du widget.', 'Avec OBS, Clip enregistre le tampon de relecture : démarre-le dans OBS pour allumer le bouton.', 'Meld Studio : il suffit de l’ouvrir.'] },
    en: { use: 'OBS Studio or Meld Studio scenes as tiles, with live, REC, clip and screenshot.',
      how: ['Tap a scene to show it.', 'Going live or ending the stream takes two taps.'],
      custom: ['Streaming software, controls shown, two taps for live, Meld vertical scenes, columns.'],
      tips: ['OBS: in Tools > WebSocket Server Settings, turn the server on (port 4455) and copy the password into the widget settings in iCUE.', 'With OBS, Clip saves the replay buffer: start it in OBS to light up the button.', 'Meld Studio: just open it.'] }
  },
  chat: {
    fr: { use: 'Le chat Twitch en direct, par Streamer.bot.',
      how: ['Remonte la liste du doigt pour relire ; « Nouveaux messages » ramène en bas.'],
      custom: ['Taille du texte, commandes masquées, badges, comptes ignorés (bots).'],
      tips: ['Streamer.bot doit être ouvert, serveur WebSocket activé (port 8080).'] },
    en: { use: 'Live Twitch chat, through Streamer.bot.',
      how: ['Scroll up with your finger to read back; "New messages" goes back down.'],
      custom: ['Text size, hidden commands, badges, ignored accounts (bots).'],
      tips: ['Streamer.bot must be open, with its WebSocket server on (port 8080).'] }
  },
  alerts: {
    fr: { use: 'Les follows, abos, bits, raids, récompenses et dons, avec les compteurs de la session.',
      how: ['Les événements arrivent tout seuls ; le bouton remet les compteurs à zéro.'],
      custom: ['Événements affichés, compteurs.'],
      tips: ['Les tests envoyés depuis Streamer.bot ne sont pas comptés.'] },
    en: { use: 'Follows, subs, bits, raids, rewards and donations, with session counters.',
      how: ['Events show up by themselves; the button resets the counters.'],
      custom: ['Events shown, counters.'],
      tips: ['Tests sent from Streamer.bot are not counted.'] }
  },
  actions: {
    fr: { use: 'Les actions d’un groupe Streamer.bot en gros boutons.',
      how: ['Dans Streamer.bot, mets les actions voulues dans un groupe (par défaut « Edge »).', 'Touche un bouton pour lancer l’action.'],
      custom: ['Groupe, titre, colonnes.', 'Un emoji au début du nom d’une action devient l’icône du bouton.'],
      tips: ['Mot de passe Streamer.bot éventuel : dans les réglages iCUE du widget.'] },
    en: { use: 'A Streamer.bot action group as big buttons.',
      how: ['In Streamer.bot, put the actions you want in a group ("Edge" by default).', 'Tap a button to run the action.'],
      custom: ['Group, title, columns.', 'An emoji at the start of an action name becomes the button icon.'],
      tips: ['Streamer.bot password, if any: in the widget’s iCUE settings.'] }
  },
  avatar: {
    fr: { use: 'Les expressions et les raccourcis de ton modèle VTube Studio.',
      how: ['Touche une expression pour l’allumer ou l’éteindre, un raccourci pour le lancer.', 'La première fois, accepte le widget dans VTube Studio.'],
      custom: ['Expressions, raccourcis, colonnes.'],
      tips: ['API de VTube Studio activée (port 8001).'] },
    en: { use: 'Expressions and hotkeys of your VTube Studio model.',
      how: ['Tap an expression to toggle it, a hotkey to trigger it.', 'The first time, allow the widget in VTube Studio.'],
      custom: ['Expressions, hotkeys, columns.'],
      tips: ['VTube Studio API turned on (port 8001).'] }
  },
  palette: {
    fr: { use: 'Tes palettes de couleurs en grandes pastilles, valeurs au toucher.',
      how: ['Touche une couleur : elle s’affiche en grand avec ses codes HEX, RVB et TSL.', 'Les onglets changent de palette.'],
      hub: ['Palettes, une par ligne : « Nom = #FFA6CB Rose, #E9C46F Or ».'],
      custom: ['Codes des couleurs affichés ou non.'],
      tips: ['Le nom après le code est facultatif.'] },
    en: { use: 'Your color palettes as big swatches, values on tap.',
      how: ['Tap a color: it shows in big with its HEX, RGB and HSL codes.', 'Tabs switch palette.'],
      hub: ['Palettes, one per line: "Name = #FFA6CB Pink, #E9C46F Gold".'],
      custom: ['Color codes shown or not.'],
      tips: ['The name after the code is optional.'] }
  },
  reference: {
    fr: { use: 'Tes images de référence en grand, pour dessiner.',
      how: ['Glisse tes images dans le dossier Références (bouton ci-dessous).', 'Sur l’Edge, glisse le doigt ou touche les flèches pour changer d’image.'],
      hub: ['Le bouton qui ouvre le dossier Références.'],
      custom: ['Diaporama (manuel ou de 5 s à 5 min), cadrage, ordre au hasard, nom de l’image.'],
      tips: ['PNG, JPG, WebP, GIF et AVIF.'] },
    en: { use: 'Your reference images in big, to draw from.',
      how: ['Drop your images in the References folder (button below).', 'On the Edge, swipe or tap the arrows to change image.'],
      hub: ['The button that opens the References folder.'],
      custom: ['Slideshow (manual or 5 s to 5 min), fit, random order, image name.'],
      tips: ['PNG, JPG, WebP, GIF and AVIF.'] }
  },
  commissions: {
    fr: { use: 'Le suivi de tes commissions : client, type, étape et échéance.',
      how: ['Dans Edge Hub, écris une commission par ligne : « Client ; Type ; Étape ; 24/12 ».', 'Sur l’Edge, le bouton › passe à l’étape suivante.'],
      hub: ['Les commissions, une par ligne.'],
      custom: ['Étapes (séparées par des virgules), commissions livrées affichées ou non.'],
      tips: ['L’échéance devient orange à 3 jours et rouge en retard.'] },
    en: { use: 'Track your commissions: client, type, stage and due date.',
      how: ['In Edge Hub, write one commission per line: "Client ; Type ; Stage ; 24/12".', 'On the Edge, the › button moves to the next stage.'],
      hub: ['The commissions, one per line.'],
      custom: ['Stages (comma separated), delivered commissions shown or not.'],
      tips: ['The due date turns orange 3 days before and red when late.'] }
  },
  steam: {
    fr: { use: 'Tes derniers jeux Steam en jaquettes, lancés d’un appui.',
      how: ['Touche une jaquette : « Jouer » apparaît. Touche encore pour lancer le jeu.'],
      hub: ['Jeux masqués, un nom par ligne.'],
      custom: ['Nombre de jeux, jaquettes portrait ou bandeau, deux appuis, noms.'],
      tips: ['Les jeux viennent de ta bibliothèque Steam installée, du plus récent au plus ancien.'] },
    en: { use: 'Your latest Steam games as covers, launched with a tap.',
      how: ['Tap a cover: "Play" shows up. Tap again to launch the game.'],
      hub: ['Hidden games, one name per line.'],
      custom: ['Number of games, portrait or banner covers, two taps, names.'],
      tips: ['Games come from your installed Steam library, most recent first.'] }
  },
  agenda: {
    fr: { use: 'Tes prochains rendez-vous, venus de tes calendriers ou écrits ici.',
      how: ['Dans Edge Hub, colle le lien iCal secret de ton agenda (Google, Outlook…) : « Nom = lien ».', 'Ou écris des rendez-vous : « 24/12 14:00 = Titre », « Lundi 18:00 = Titre ».'],
      hub: ['Liens de calendriers et rendez-vous écrits à la main.'],
      custom: ['Jours affichés, rendez-vous passés du jour.'],
      tips: ['Ce lien donne accès à ton agenda : ne le partage pas.'] },
    en: { use: 'Your upcoming events, from your calendars or written here.',
      how: ['In Edge Hub, paste your calendar’s secret iCal link (Google, Outlook…): "Name = link".', 'Or write events: "24/12 14:00 = Title", "Monday 18:00 = Title".'],
      hub: ['Calendar links and events written by hand.'],
      custom: ['Days shown, past events of the day.'],
      tips: ['That link gives access to your calendar: don’t share it.'] }
  },
  chrono: {
    fr: { use: 'Un chronomètre de session avec tours, et ton total du jour.',
      how: ['Touche lecture pour lancer, le drapeau pour un tour, la flèche pour remettre à zéro.'],
      custom: ['Tours, dixièmes de seconde.'],
      tips: ['Il continue même si iCUE recharge le widget.'] },
    en: { use: 'A session stopwatch with laps, and your total for the day.',
      how: ['Tap play to start, the flag for a lap, the arrow to reset.'],
      custom: ['Laps, tenths of a second.'],
      tips: ['It keeps running even if iCUE reloads the widget.'] }
  },
  discord: {
    fr: { use: 'Discord sur l’Edge pendant que tu joues ou dessines : serveurs, salons, messages, notifications et appel vocal.',
      how: ['Relie Discord une fois : page Connexions, carte Discord (5 minutes).', 'Touche un serveur, puis un salon pour lire. « Rejoindre » t’amène dans un salon vocal.', 'L’étoile en haut d’un salon l’ajoute à tes favoris, tous serveurs réunis.', 'Dans l’appel, touche quelqu’un pour régler son volume (0 à 200 %) ou le couper pour toi. « Audio » change le micro et le casque.', 'Pour répondre, touche « Répondre » : le salon s’ouvre dans l’appli Discord. Discord ne laisse pas un widget écrire à ta place.'],
      hub: ['Le lien avec Discord : page Connexions.'],
      custom: ['Écran d’ouverture en petite taille, notifications, noms, volume sur les pastilles, te montrer dans la liste, bouton Quitter.'],
      tips: ['L’appli Discord doit être ouverte sur ce PC.', 'Les messages privés et les pastilles rouges comptent ce qui arrive pendant que le Edge Hub est ouvert.', 'Tuile colorée = la personne parle.'] },
    en: { use: 'Discord on your Edge while you play or draw: servers, channels, messages, notifications and voice calls.',
      how: ['Link Discord once: Connections page, Discord card (5 minutes).', 'Tap a server, then a channel to read it. "Join" takes you into a voice channel.', 'The star at the top of a channel adds it to your favorites, across all servers.', 'In a call, tap someone to set their volume (0 to 200%) or mute them for you. "Audio" changes your mic and headset.', 'To reply, tap "Reply": the channel opens in the Discord app. Discord does not let a widget write for you.'],
      hub: ['The link with Discord: Connections page.'],
      custom: ['Opening screen in small sizes, notifications, names, volume on the avatars, show yourself in the list, Leave button.'],
      tips: ['The Discord app must be open on this PC.', 'Direct messages and red badges count what arrives while Edge Hub is open.', 'A colored tile = that person is talking.'] }
  }
};
