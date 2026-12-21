/* Binkx — shared by Windows + Android:
   pinned AIs, the painted-logo intro + setup wizard, languages, holiday logos, Binkx Link radar, legal. */

/* ---------------- v1.2 boot screen: Google-style morphing loader on a flat backdrop, then the shape becomes a window
   into Binkx and grows to fill the screen (Binkx loads behind it, so opening feels smooth) ---------------- */
const BinkxBoot = (() => {
  const N = 48, TAU = Math.PI * 2;
  const SHAPES = [
    (a) => 1 + 0.09 * Math.cos(8 * a),                       // cookie
    (a) => 1 / Math.sqrt(Math.cos(a) ** 2 + (Math.sin(a) / 0.66) ** 2) * 0.92, // pill
    (a) => 1 + 0.13 * Math.cos(12 * a),                      // soft burst
    (a) => 1 + 0.1 * Math.cos(5 * a),                         // pentagon-ish
    (a) => 1 + 0.16 * Math.cos(4 * a),                        // clover
    () => 1                                                   // circle
  ];
  const COLS = ['#4285f4', '#ea4335', '#fbbc04', '#34a853', '#a142f4', '#4285f4'];
  const pts = (f, cx, cy, R, rot = 0) => Array.from({ length: N }, (_, i) => { const a = i / N * TAU; const r = f(a) * R; return [cx + r * Math.cos(a + rot), cy + r * Math.sin(a + rot)]; });
  const poly = (p, unit = '%') => p.map(([x, y]) => `${x.toFixed(2)}${unit} ${y.toFixed(2)}${unit}`).join(',');
  let el, shape, shapeIdx = 0, timer = 0, started = performance.now(), finished = false;
  const dark = matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  function start() {
    el = document.createElement('div');
    el.id = 'bootSplash';
    el.style.background = dark ? '#1b1c21' : '#eef1f8';
    el.innerHTML = '<i class="bs-shape"></i>';
    document.body.appendChild(el);
    shape = el.querySelector('.bs-shape');
    step();
    timer = setInterval(step, 620);
    if (window.BinkxNative) try { document.documentElement.classList.add('booting'); } catch (e) {}
  }
  function step() {
    const from = SHAPES[shapeIdx % SHAPES.length], to = SHAPES[(shapeIdx + 1) % SHAPES.length];
    shape.animate([{ clipPath: `polygon(${poly(pts(from, 50, 50, 44))})`, background: COLS[shapeIdx % COLS.length] },
      { clipPath: `polygon(${poly(pts(to, 50, 50, 44))})`, background: COLS[(shapeIdx + 1) % COLS.length] }],
      { duration: 560, easing: 'cubic-bezier(.34,1.45,.64,1)', fill: 'forwards' });
    shapeIdx++;
  }
  // called once Binkx has drawn itself underneath
  function done() {
    if (finished || !el) return; finished = true;
    const wait = Math.max(0, 700 - (performance.now() - started)); // never flash by too quickly
    setTimeout(async () => {
      clearInterval(timer);
      // 1. the spinning shape settles into a circle
      const fill = getComputedStyle(shape).backgroundColor;
      shape.getAnimations().forEach((x) => { if (!x.effect || !x.effect.getKeyframes().some((k) => k.transform)) x.cancel(); });
      await shape.animate([{ clipPath: `polygon(${poly(pts(SHAPES[shapeIdx % SHAPES.length], 50, 50, 44))})`, background: fill },
        { clipPath: `polygon(${poly(pts(() => 1, 50, 50, 44))})`, background: fill }], { duration: 220, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' }).finished.catch(() => {});
      // 2. hand the screen back to Binkx underneath (on Android this lets the real page show)
      try { window.binkxBootDone && window.binkxBootDone(); } catch (e) {}
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      // 3. the circle becomes a window: a see-through hole with the backdrop colour all around it, which grows to fill the screen
      const r = shape.getBoundingClientRect(), d = r.width * 0.88, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const app = document.getElementById('app');
      if (app && !window.BinkxNative) { // Windows: clip Binkx itself to a growing circle — one cheap layer, buttery on any PC
        const end = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) + 20;
        el.style.zIndex = '0'; app.style.position = 'relative'; app.style.zIndex = '1';
        shape.style.visibility = 'hidden';
        const a2 = app.animate([{ clipPath: `circle(${d / 2}px at ${cx}px ${cy}px)`, transform: 'scale(1.04)' }, { clipPath: `circle(${end}px at ${cx}px ${cy}px)`, transform: 'none' }],
          { duration: 720, easing: 'cubic-bezier(.55,0,.15,1)' });
        a2.onfinish = () => { el.remove(); app.style.zIndex = ''; app.style.position = ''; document.documentElement.classList.remove('booting'); };
        return;
      }
      const win = document.createElement('i');
      win.className = 'bs-win';
      Object.assign(win.style, { left: cx - d / 2 + 'px', top: cy - d / 2 + 'px', width: d + 'px', height: d + 'px', boxShadow: `0 0 0 ${Math.hypot(innerWidth, innerHeight) * 2}px ${el.style.background}` });
      el.appendChild(win);
      el.style.background = 'transparent';
      shape.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.15)' }], { duration: 180, fill: 'forwards' });
      const big = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) * 2 / d + 0.5;
      const a = win.animate([{ transform: 'scale(.85)' }, { transform: 'scale(1)', offset: .22 }, { transform: `scale(${big})` }], { duration: 760, easing: 'cubic-bezier(.55,0,.15,1)', fill: 'forwards' });
      if (!window.BinkxNative) [...document.body.children].filter((c) => c !== el && !c.matches('script')).forEach((c) => {
        try { c.animate([{ transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 820, easing: 'cubic-bezier(.2,0,0,1)' }); } catch (e) {}
      });
      a.onfinish = () => { el.remove(); document.documentElement.classList.remove('booting'); };
    }, wait);
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  setTimeout(done, 6000); // safety net
  return { done };
})();

/* ---------------- AIs ---------------- */
const AIS = [
  { id: 'chatneo', name: 'ChatNeo', url: 'https://chatneoai.vercel.app', bg: '#111', fg: '#fff', logo: 'ai-chatneo.png', blurb: 'Fast, friendly and made for Binkx', rec: true },
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com', bg: '#10a37f', fg: '#fff', blurb: 'The famous all-rounder' },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app', bg: 'linear-gradient(135deg,#4285f4,#9b72cb 55%,#d96570)', fg: '#fff', blurb: 'Google’s AI, great with Google apps' },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/new', bg: '#d97757', fg: '#fff', blurb: 'Thoughtful writing and coding help' },
  { id: 'grok', name: 'Grok', url: 'https://grok.com', bg: '#000', fg: '#fff', blurb: 'Quick, witty answers' },
  { id: 'perplexity', name: 'Perplexity', url: 'https://www.perplexity.ai', bg: '#20808d', fg: '#fff', blurb: 'Answers with sources' },
  { id: 'muse', name: 'Muse', url: 'https://muse.ai', bg: '#0866ff', fg: '#fff', blurb: 'Meta’s AI helper' },
  { id: 'none', name: 'No AI', url: '', bg: '#e3e3e8', fg: '#555', blurb: 'Hide the AI button', none: true }
];
const aiHost = (ai) => { try { return new URL(ai.url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const aiIcon = (ai) => ai.none ? 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="%23666" stroke-width="2"/><path d="M6.5 17.5l11-11" stroke="%23666" stroke-width="2"/></svg>').replace('%2523','%23') : ai.logo || `https://www.google.com/s2/favicons?domain=${aiHost(ai)}&sz=64`;
function pinnedAI(s) { return AIS.find((a) => a.id === (s && s.ai)) || AIS[0]; }
const isAIUrl = (u, ai) => { try { const h = new URL(u).hostname.replace(/^www\./, ''); return h === aiHost(ai) || h.endsWith('.' + aiHost(ai)); } catch (e) { return false; } };
function aiBadgeHtml(ai, size = 28) {
  return `<span class="ai-badge" style="--ai-bg:${ai.bg};--ai-fg:${ai.fg};width:${size}px;height:${size}px"><img src="${aiIcon(ai)}" alt=""></span>`;
}
// settings card: pick your pinned AI
function aiCard(body, settings, onPick) {
  const c = document.createElement('div');
  c.className = 'set-card ai-card';
  c.innerHTML = `<h3>${t('Pinned AI')}</h3><p>${t('Your AI button opens this one. ChatNeo is our pick.')}</p><div class="ai-grid"></div>`;
  const g = c.querySelector('.ai-grid');
  AIS.forEach((ai) => {
    const b = document.createElement('button');
    b.className = 'ai-opt' + (pinnedAI(settings).id === ai.id ? ' sel' : '');
    b.innerHTML = `${aiBadgeHtml(ai, 36)}<span class="ai-name">${ai.name}</span>${ai.rec ? `<span class="ai-rec">${t('Recommended')}</span>` : ''}`;
    b.onclick = () => { settings.ai = ai.id; syncNoAI(settings); g.querySelectorAll('.ai-opt').forEach((x) => x.classList.toggle('sel', x === b)); onPick && onPick(ai); };
    g.appendChild(b);
  });
  body.appendChild(c);
  return c;
}

/* ---------------- languages ---------------- */
const LANGS = [['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['pt', 'Português'], ['zh', '中文'], ['ar', 'العربية']];
// [english, es, fr, de, it, pt]
const DICT_ROWS = [
  ['Search or type a web address', 'Busca o escribe una dirección web', 'Rechercher ou saisir une adresse web', 'Suchen oder Webadresse eingeben', 'Cerca o digita un indirizzo web', 'Pesquise ou digite um endereço'],
  ['Search Google or type a web address', 'Busca en Google o escribe una dirección', 'Rechercher sur Google ou saisir une adresse', 'Mit Google suchen oder Adresse eingeben', 'Cerca con Google o digita un indirizzo', 'Pesquise no Google ou digite um endereço'],
  ['Search privately', 'Buscar en privado', 'Recherche privée', 'Privat suchen', 'Cerca in privato', 'Pesquisa privada'],
  ['New tab', 'Nueva pestaña', 'Nouvel onglet', 'Neuer Tab', 'Nuova scheda', 'Nova aba'],
  ['New ghost tab', 'Nueva pestaña fantasma', 'Nouvel onglet fantôme', 'Neuer Geister-Tab', 'Nuova scheda fantasma', 'Nova aba fantasma'],
  ['Bookmarks', 'Marcadores', 'Favoris', 'Lesezeichen', 'Preferiti', 'Favoritos'],
  ['History', 'Historial', 'Historique', 'Verlauf', 'Cronologia', 'Histórico'],
  ['Downloads', 'Descargas', 'Téléchargements', 'Downloads', 'Download', 'Downloads'],
  ['Settings', 'Ajustes', 'Paramètres', 'Einstellungen', 'Impostazioni', 'Definições'],
  ['Desktop site', 'Versión de escritorio', 'Version ordinateur', 'Desktopversion', 'Sito desktop', 'Site para computador'],
  ['Back', 'Atrás', 'Retour', 'Zurück', 'Indietro', 'Voltar'],
  ['Forward', 'Adelante', 'Suivant', 'Vorwärts', 'Avanti', 'Avançar'],
  ['Bookmark', 'Guardar', 'Favori', 'Merken', 'Salva', 'Favorito'],
  ['Saved', 'Guardado', 'Enregistré', 'Gemerkt', 'Salvato', 'Salvo'],
  ['Reload', 'Recargar', 'Actualiser', 'Neu laden', 'Ricarica', 'Recarregar'],
  ['Share', 'Compartir', 'Partager', 'Teilen', 'Condividi', 'Partilhar'],
  ['Sign in', 'Iniciar sesión', 'Se connecter', 'Anmelden', 'Accedi', 'Entrar'],
  ['Sign in with Google', 'Iniciar sesión con Google', 'Se connecter avec Google', 'Mit Google anmelden', 'Accedi con Google', 'Entrar com o Google'],
  ['Sign out', 'Cerrar sesión', 'Se déconnecter', 'Abmelden', 'Esci', 'Sair'],
  ['Account & Binkx Link', 'Cuenta y Binkx Link', 'Compte et Binkx Link', 'Konto & Binkx Link', 'Account e Binkx Link', 'Conta e Binkx Link'],
  ['You', 'Tú', 'Vous', 'Du', 'Tu', 'Você'],
  ['Look & feel', 'Aspecto', 'Apparence', 'Aussehen', 'Aspetto', 'Aparência'],
  ['Appearance', 'Modo', 'Mode', 'Modus', 'Modalità', 'Modo'],
  ['System', 'Sistema', 'Système', 'System', 'Sistema', 'Sistema'],
  ['Light', 'Claro', 'Clair', 'Hell', 'Chiaro', 'Claro'],
  ['Dark', 'Oscuro', 'Sombre', 'Dunkel', 'Scuro', 'Escuro'],
  ['Animations', 'Animaciones', 'Animations', 'Animationen', 'Animazioni', 'Animações'],
  ['Smooth', 'Suaves', 'Fluides', 'Flüssig', 'Fluide', 'Suaves'],
  ['Off', 'No', 'Non', 'Aus', 'No', 'Não'],
  ['OLED black', 'Negro OLED', 'Noir OLED', 'OLED-Schwarz', 'Nero OLED', 'Preto OLED'],
  ['New tab page', 'Página de nueva pestaña', 'Page Nouvel onglet', 'Neuer-Tab-Seite', 'Pagina Nuova scheda', 'Página de nova aba'],
  ['Greeting', 'Saludo', 'Salutation', 'Begrüßung', 'Saluto', 'Saudação'],
  ['Shortcuts', 'Accesos directos', 'Raccourcis', 'Verknüpfungen', 'Scorciatoie', 'Atalhos'],
  ['Add shortcut', 'Añadir acceso', 'Ajouter un raccourci', 'Verknüpfung hinzufügen', 'Aggiungi scorciatoia', 'Adicionar atalho'],
  ['When Binkx opens', 'Al abrir Binkx', 'À l’ouverture de Binkx', 'Beim Öffnen von Binkx', 'All’apertura di Binkx', 'Ao abrir o Binkx'],
  ['When Binkx starts', 'Al iniciar Binkx', 'Au démarrage de Binkx', 'Beim Start von Binkx', 'All’avvio di Binkx', 'Ao iniciar o Binkx'],
  ['My tabs', 'Mis pestañas', 'Mes onglets', 'Meine Tabs', 'Le mie schede', 'As minhas abas'],
  ['Search', 'Búsqueda', 'Recherche', 'Suche', 'Ricerca', 'Pesquisa'],
  ['Search engine', 'Buscador', 'Moteur de recherche', 'Suchmaschine', 'Motore di ricerca', 'Motor de pesquisa'],
  ['Search suggestions', 'Sugerencias', 'Suggestions', 'Suchvorschläge', 'Suggerimenti', 'Sugestões'],
  ['Browsing', 'Navegación', 'Navigation', 'Surfen', 'Navigazione', 'Navegação'],
  ['Text size', 'Tamaño del texto', 'Taille du texte', 'Textgröße', 'Dimensione testo', 'Tamanho do texto'],
  ['Dark websites', 'Webs oscuras', 'Sites sombres', 'Dunkle Websites', 'Siti scuri', 'Sites escuros'],
  ['Desktop sites', 'Webs de escritorio', 'Sites ordinateur', 'Desktop-Websites', 'Siti desktop', 'Sites de computador'],
  ['Block ads & trackers', 'Bloquear anuncios y rastreadores', 'Bloquer pubs et traqueurs', 'Werbung & Tracker blockieren', 'Blocca pubblicità e tracker', 'Bloquear anúncios e rastreadores'],
  ['Privacy', 'Privacidad', 'Confidentialité', 'Datenschutz', 'Privacy', 'Privacidade'],
  ['Clear browsing data', 'Borrar datos', 'Effacer les données', 'Browserdaten löschen', 'Cancella dati', 'Limpar dados'],
  ['About', 'Acerca de', 'À propos', 'Über', 'Info', 'Sobre'],
  ['Search settings', 'Buscar ajustes', 'Rechercher un paramètre', 'Einstellungen suchen', 'Cerca impostazioni', 'Pesquisar definições'],
  ['Pinned AI', 'IA fijada', 'IA épinglée', 'Angeheftete KI', 'IA fissata', 'IA fixada'],
  ['Your AI button opens this one. ChatNeo is our pick.', 'Tu botón de IA abre esta. ChatNeo es nuestra favorita.', 'Votre bouton IA ouvre celle-ci. ChatNeo est notre choix.', 'Dein KI-Knopf öffnet diese. ChatNeo ist unser Tipp.', 'Il pulsante IA apre questa. ChatNeo è la nostra scelta.', 'O botão de IA abre esta. A ChatNeo é a nossa escolha.'],
  ['Recommended', 'Recomendada', 'Recommandée', 'Empfohlen', 'Consigliata', 'Recomendada'],
  ['Language', 'Idioma', 'Langue', 'Sprache', 'Lingua', 'Idioma'],
  ['Copy link', 'Copiar enlace', 'Copier le lien', 'Link kopieren', 'Copia link', 'Copiar link'],
  ['Paste', 'Pegar', 'Coller', 'Einfügen', 'Incolla', 'Colar'],
  ['Paste & go', 'Pegar e ir', 'Coller et aller', 'Einfügen & los', 'Incolla e vai', 'Colar e ir'],
  ['Paste and go', 'Pegar e ir', 'Coller et aller', 'Einfügen & los', 'Incolla e vai', 'Colar e ir'],
  ['Link copied', 'Enlace copiado', 'Lien copié', 'Link kopiert', 'Link copiato', 'Link copiado'],
  ['Open in new tab', 'Abrir en pestaña nueva', 'Ouvrir dans un nouvel onglet', 'In neuem Tab öffnen', 'Apri in nuova scheda', 'Abrir em nova aba'],
  ['Open in ghost tab', 'Abrir en pestaña fantasma', 'Ouvrir en onglet fantôme', 'In Geister-Tab öffnen', 'Apri in scheda fantasma', 'Abrir em aba fantasma'],
  ['Download image', 'Descargar imagen', 'Télécharger l’image', 'Bild herunterladen', 'Scarica immagine', 'Transferir imagem'],
  ['Share link', 'Compartir enlace', 'Partager le lien', 'Link teilen', 'Condividi link', 'Partilhar link'],
  ['Update now', 'Actualizar ahora', 'Mettre à jour', 'Jetzt aktualisieren', 'Aggiorna ora', 'Atualizar agora'],
  ['Good morning', 'Buenos días', 'Bonjour', 'Guten Morgen', 'Buongiorno', 'Bom dia'],
  ['Good afternoon', 'Buenas tardes', 'Bon après-midi', 'Guten Tag', 'Buon pomeriggio', 'Boa tarde'],
  ['Good evening', 'Buenas noches', 'Bonsoir', 'Guten Abend', 'Buonasera', 'Boa noite'],
  ['Still up', '¿Aún despierto?', 'Encore debout', 'Noch wach', 'Ancora sveglio', 'Ainda acordado'],
  ['Tabs', 'Pestañas', 'Onglets', 'Tabs', 'Schede', 'Abas'],
  ['Copyright & legal', 'Copyright y legal', 'Droits et mentions légales', 'Copyright & Rechtliches', 'Copyright e note legali', 'Direitos e informação legal'],
  ['Holiday logos', 'Logos festivos', 'Logos de fêtes', 'Feiertags-Logos', 'Loghi delle feste', 'Logótipos festivos'],
  ['Auto', 'Auto', 'Auto', 'Auto', 'Auto', 'Auto'],
  ['Advanced blocking', 'Bloqueo avanzado', 'Blocage avancé', 'Erweitertes Blockieren', 'Blocco avanzato', 'Bloqueio avançado'],
  ['Next', 'Siguiente', 'Suivant', 'Weiter', 'Avanti', 'Seguinte'],
  ['Skip', 'Saltar', 'Passer', 'Überspringen', 'Salta', 'Saltar'],
  ['Done', 'Listo', 'Terminé', 'Fertig', 'Fatto', 'Concluído'],
  ['Let’s go', '¡Vamos!', 'C’est parti', 'Los geht’s', 'Andiamo', 'Vamos lá'],
  ['Pick your language', 'Elige tu idioma', 'Choisissez votre langue', 'Wähle deine Sprache', 'Scegli la lingua', 'Escolha o idioma'],
  ['Welcome to Binkx', 'Te damos la bienvenida a Binkx', 'Bienvenue sur Binkx', 'Willkommen bei Binkx', 'Benvenuto in Binkx', 'Bem-vindo ao Binkx'],
  ['A colourful, bouncy browser that’s all yours. Let’s make it feel like home — it takes about a minute.', 'Un navegador colorido y alegre, todo tuyo. Vamos a dejarlo a tu gusto: tarda un minuto.', 'Un navigateur coloré et pétillant, rien qu’à vous. Personnalisons-le — ça prend une minute.', 'Ein bunter, verspielter Browser nur für dich. Lass ihn uns einrichten – dauert eine Minute.', 'Un browser colorato e vivace, tutto tuo. Rendiamolo tuo: ci vuole un minuto.', 'Um navegador colorido e divertido, todo seu. Vamos personalizá-lo — demora um minuto.'],
  ['Pick your colours', 'Elige tus colores', 'Choisissez vos couleurs', 'Wähle deine Farben', 'Scegli i colori', 'Escolha as cores'],
  ['Rainbow gives every tab its own colour.', 'Arcoíris da a cada pestaña su propio color.', 'Arc-en-ciel donne une couleur à chaque onglet.', 'Regenbogen gibt jedem Tab eine eigene Farbe.', 'Arcobaleno dà a ogni scheda il suo colore.', 'Arco-íris dá uma cor a cada aba.'],
  ['Light or dark?', '¿Claro u oscuro?', 'Clair ou sombre ?', 'Hell oder dunkel?', 'Chiaro o scuro?', 'Claro ou escuro?'],
  ['OLED is pure black — perfect for night time.', 'OLED es negro puro, ideal para la noche.', 'OLED, c’est du noir pur — parfait la nuit.', 'OLED ist tiefschwarz – perfekt für die Nacht.', 'OLED è nero puro, perfetto di notte.', 'OLED é preto puro — perfeito à noite.'],
  ['Pick your AI', 'Elige tu IA', 'Choisissez votre IA', 'Wähle deine KI', 'Scegli la tua IA', 'Escolha a sua IA'],
  ['One tap on the AI button opens it. You can change it any time.', 'Un toque en el botón de IA la abre. Puedes cambiarla cuando quieras.', 'Un appui sur le bouton IA l’ouvre. Modifiable à tout moment.', 'Ein Tipp auf den KI-Knopf öffnet sie. Jederzeit änderbar.', 'Un tocco sul pulsante IA la apre. Puoi cambiarla quando vuoi.', 'Um toque no botão de IA abre-a. Pode mudar quando quiser.'],
  ['How do you search?', '¿Cómo buscas?', 'Comment cherchez-vous ?', 'Wie suchst du?', 'Come cerchi?', 'Como pesquisa?'],
  ['Bring your stuff', 'Trae tus cosas', 'Apportez vos affaires', 'Nimm deine Sachen mit', 'Porta le tue cose', 'Traga as suas coisas'],
  ['Sign in with Google to send tabs, links and files between your phone and computer with Binkx Link.', 'Inicia sesión con Google para enviar pestañas, enlaces y archivos entre tu móvil y tu ordenador con Binkx Link.', 'Connectez-vous avec Google pour envoyer onglets, liens et fichiers entre téléphone et ordinateur avec Binkx Link.', 'Melde dich mit Google an, um mit Binkx Link Tabs, Links und Dateien zwischen Handy und Computer zu senden.', 'Accedi con Google per inviare schede, link e file tra telefono e computer con Binkx Link.', 'Entre com o Google para enviar abas, links e ficheiros entre telemóvel e computador com o Binkx Link.'],
  ['Maybe later', 'Quizá luego', 'Plus tard', 'Später', 'Più tardi', 'Mais tarde'],
  ['Little things you’ll love', 'Detalles que te encantarán', 'Des petits plus que vous allez adorer', 'Kleinigkeiten, die du lieben wirst', 'Piccole cose che amerai', 'Pequenos detalhes que vai adorar'],
  ['You’re all set!', '¡Todo listo!', 'Tout est prêt !', 'Alles bereit!', 'Tutto pronto!', 'Está tudo pronto!'],
  ['Enjoy Binkx. Everything you picked can be changed in Settings.', 'Disfruta de Binkx. Puedes cambiarlo todo en Ajustes.', 'Profitez de Binkx. Tout se modifie dans Paramètres.', 'Viel Spaß mit Binkx. Alles lässt sich in den Einstellungen ändern.', 'Goditi Binkx. Puoi cambiare tutto nelle Impostazioni.', 'Aproveite o Binkx. Pode mudar tudo nas Definições.'],
  ['Start browsing', 'Empezar a navegar', 'Commencer', 'Lossurfen', 'Inizia a navigare', 'Começar a navegar'],
  ['Ghost tabs', 'Pestañas fantasma', 'Onglets fantômes', 'Geister-Tabs', 'Schede fantasma', 'Abas fantasma'],
  ['Browse without leaving a trace.', 'Navega sin dejar rastro.', 'Naviguez sans laisser de trace.', 'Surfen, ohne Spuren zu hinterlassen.', 'Naviga senza lasciare tracce.', 'Navegue sem deixar rasto.'],
  ['Tab Pairs', 'Pares de pestañas', 'Paires d’onglets', 'Tab-Paare', 'Coppie di schede', 'Pares de abas'],
  ['Drop a tab onto another to see both side by side.', 'Suelta una pestaña sobre otra para verlas juntas.', 'Déposez un onglet sur un autre pour les voir côte à côte.', 'Zieh einen Tab auf einen anderen, um beide nebeneinander zu sehen.', 'Trascina una scheda su un’altra per vederle affiancate.', 'Largue uma aba sobre outra para as ver lado a lado.'],
  ['Smart bar', 'Barra inteligente', 'Barre intelligente', 'Smarte Leiste', 'Barra intelligente', 'Barra inteligente'],
  ['Slims down so it never covers a website’s buttons.', 'Se hace más fina para no tapar los botones de las webs.', 'S’affine pour ne jamais cacher les boutons d’un site.', 'Wird schmal, damit sie nie Knöpfe einer Website verdeckt.', 'Si assottiglia per non coprire mai i pulsanti dei siti.', 'Fica mais fina para nunca tapar os botões dos sites.'],
  ['Ad blocker', 'Bloqueador de anuncios', 'Bloqueur de pubs', 'Werbeblocker', 'Blocco pubblicità', 'Bloqueador de anúncios'],
  ['Faster pages with fewer ads.', 'Páginas más rápidas y con menos anuncios.', 'Des pages plus rapides, moins de pubs.', 'Schnellere Seiten mit weniger Werbung.', 'Pagine più veloci, meno pubblicità.', 'Páginas mais rápidas com menos anúncios.']
];
const ZH_AR = [
['搜索或输入网址','ابحث أو اكتب عنوان ويب'],['用 Google 搜索或输入网址','ابحث في Google أو اكتب عنوانًا'],['私密搜索','بحث خاص'],['新标签页','علامة تبويب جديدة'],['新建幽灵标签页','علامة تبويب شبح جديدة'],['书签','الإشارات المرجعية'],['历史记录','السجل'],['下载','التنزيلات'],['设置','الإعدادات'],['桌面版网站','موقع سطح المكتب'],['返回','رجوع'],['前进','تقدم'],['收藏','إضافة إشارة'],['已收藏','تم الحفظ'],['刷新','إعادة تحميل'],['分享','مشاركة'],['登录','تسجيل الدخول'],['使用 Google 登录','تسجيل الدخول باستخدام Google'],['退出登录','تسجيل الخروج'],['账号与 Binkx Link','الحساب و Binkx Link'],['你','أنت'],['外观','المظهر'],['显示模式','الوضع'],['跟随系统','النظام'],['浅色','فاتح'],['深色','داكن'],['动画','الحركات'],['流畅','سلسة'],['关闭','إيقاف'],['OLED 纯黑','أسود OLED'],['新标签页','صفحة علامة تبويب جديدة'],['问候语','التحية'],['快捷方式','الاختصارات'],['添加快捷方式','إضافة اختصار'],['打开 Binkx 时','عند فتح Binkx'],['启动 Binkx 时','عند تشغيل Binkx'],['我的标签页','علاماتي'],['搜索','البحث'],['搜索引擎','محرك البحث'],['搜索建议','اقتراحات البحث'],['浏览','التصفح'],['文字大小','حجم النص'],['深色网站','مواقع داكنة'],['桌面版网站','مواقع سطح المكتب'],['拦截广告和跟踪器','حظر الإعلانات والمتتبعات'],['隐私','الخصوصية'],['清除浏览数据','مسح بيانات التصفح'],['关于','حول'],['搜索设置','البحث في الإعدادات'],['固定的 AI','الذكاء الاصطناعي المثبت'],['AI 按钮会打开它。我们推荐 ChatNeo。','زر الذكاء الاصطناعي يفتح هذا. نوصي بـ ChatNeo.'],['推荐','موصى به'],['语言','اللغة'],['复制链接','نسخ الرابط'],['粘贴','لصق'],['粘贴并前往','لصق وانتقال'],['粘贴并前往','لصق وانتقال'],['链接已复制','تم نسخ الرابط'],['在新标签页中打开','فتح في علامة تبويب جديدة'],['在幽灵标签页中打开','فتح في علامة تبويب شبح'],['下载图片','تنزيل الصورة'],['分享链接','مشاركة الرابط'],['立即更新','حدّث الآن'],['早上好','صباح الخير'],['下午好','مساء الخير'],['晚上好','مساء الخير'],['还没睡','ما زلت مستيقظًا'],['标签页','علامات التبويب'],['版权与法律信息','حقوق النشر والمعلومات القانونية'],['节日标志','شعارات المناسبات'],['自动','تلقائي'],['高级拦截','حظر متقدم'],['下一步','التالي'],['跳过','تخطي'],['完成','تم'],['开始吧','لنبدأ'],['选择你的语言','اختر لغتك'],['欢迎使用 Binkx','مرحبًا بك في Binkx'],['一个多彩又灵动、完全属于你的浏览器。花一分钟把它变成你的样子吧。','متصفح ملوّن ومرح خاص بك. لنجعله مريحًا لك — يستغرق دقيقة واحدة.'],['选择你的颜色','اختر ألوانك'],['彩虹模式让每个标签页都有自己的颜色。','قوس قزح يمنح كل علامة تبويب لونها الخاص.'],['浅色还是深色？','فاتح أم داكن؟'],['OLED 是纯黑色——夜晚使用刚刚好。','OLED أسود تمامًا — مثالي في الليل.'],['选择你的 AI','اختر الذكاء الاصطناعي'],['点一下 AI 按钮就能打开它，随时可以更换。','نقرة واحدة على زر الذكاء الاصطناعي تفتحه. يمكنك تغييره في أي وقت.'],['你用什么搜索？','كيف تبحث؟'],['带上你的东西','أحضر أغراضك'],['使用 Google 登录，就能通过 Binkx Link 在手机和电脑之间发送标签页、链接和文件。','سجّل الدخول باستخدام Google لإرسال علامات التبويب والروابط والملفات بين هاتفك وحاسوبك عبر Binkx Link.'],['以后再说','ربما لاحقًا'],['你会爱上的小细节','تفاصيل صغيرة ستحبها'],['一切就绪！','كل شيء جاهز!'],['尽情享受 Binkx。你的所有选择都可以在设置中更改。','استمتع بـ Binkx. يمكنك تغيير كل ما اخترته من الإعدادات.'],['开始浏览','ابدأ التصفح'],['幽灵标签页','علامات التبويب الشبح'],['浏览不留痕迹。','تصفح دون ترك أي أثر.'],['标签页组合','أزواج علامات التبويب'],['把一个标签页拖到另一个上，即可并排查看。','اسحب علامة تبويب فوق أخرى لرؤيتهما جنبًا إلى جنب.'],['智能栏','الشريط الذكي'],['会自动变窄，绝不遮挡网站的按钮。','يصبح أنحف حتى لا يغطي أزرار المواقع أبدًا.'],['广告拦截','مانع الإعلانات'],['页面更快，广告更少。','صفحات أسرع وإعلانات أقل.']
];
DICT_ROWS.forEach((r, i) => { if (r.length === 6 && ZH_AR[i]) r.push(ZH_AR[i][0], ZH_AR[i][1]); });
// [english, es, fr, de, it, pt, zh, ar]
DICT_ROWS.push(
  ['Your privacy', 'Tu privacidad', 'Votre vie privée', 'Deine Privatsphäre', 'La tua privacy', 'A sua privacidade', '你的隐私', 'خصوصيتك'],
  ['Binkx keeps your stuff on your device. Here’s the short version — read it and tap agree to carry on.', 'Binkx guarda tus cosas en tu dispositivo. Aquí tienes la versión corta: léela y acepta para seguir.', 'Binkx garde vos données sur votre appareil. Voici la version courte — lisez-la et acceptez pour continuer.', 'Binkx speichert deine Sachen auf deinem Gerät. Hier die Kurzfassung – lies sie und stimme zu, um weiterzumachen.', 'Binkx tiene le tue cose sul tuo dispositivo. Ecco la versione breve: leggila e accetta per continuare.', 'O Binkx guarda as suas coisas no seu dispositivo. Aqui fica a versão curta — leia e aceite para continuar.', 'Binkx 会把你的数据保存在你的设备上。下面是简短说明——阅读后点同意即可继续。', 'يحتفظ Binkx ببياناتك على جهازك. إليك النسخة المختصرة — اقرأها ووافق للمتابعة.'],
  ['I agree to the Privacy Policy', 'Acepto la Política de privacidad', 'J’accepte la politique de confidentialité', 'Ich stimme der Datenschutzerklärung zu', 'Accetto l’informativa sulla privacy', 'Aceito a Política de Privacidade', '我同意隐私政策', 'أوافق على سياسة الخصوصية'],
  ['Privacy Policy', 'Política de privacidad', 'Politique de confidentialité', 'Datenschutzerklärung', 'Informativa sulla privacy', 'Política de Privacidade', '隐私政策', 'سياسة الخصوصية'],
  ['Read the Privacy Policy', 'Leer la Política de privacidad', 'Lire la politique de confidentialité', 'Datenschutzerklärung lesen', 'Leggi l’informativa sulla privacy', 'Ler a Política de Privacidade', '阅读隐私政策', 'اقرأ سياسة الخصوصية']
);
const DICT = {};
DICT_ROWS.forEach((r) => LANGS.forEach(([code], i) => { if (i) (DICT[code] = DICT[code] || {})[r[0]] = r[i]; }));
let LANG = 'en';
try { LANG = (JSON.parse(localStorage.getItem('binkx:settings') || localStorage.getItem('bloom:settings') || '{}').lang) || 'en'; } catch (e) {}
function t(s) { return (LANG !== 'en' && DICT[LANG] && DICT[LANG][s]) || s; }
const ORIG = new WeakMap();
function translateNode(root) {
  const d = DICT[LANG] || {};
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    if (ORIG.has(n)) n.nodeValue = ORIG.get(n);
    if (LANG === 'en') continue;
    const raw = n.nodeValue, s = raw.trim();
    if (s && (d[s] || /^([^,]+),/.test(s))) ORIG.set(n, raw);
    if (!s || s.length > 140) continue;
    if (d[s]) { n.nodeValue = raw.replace(s, d[s]); continue; }
    const m = s.match(/^([^,]+)(,.*)$/); // "Good morning, Sam"
    if (m && d[m[1]]) n.nodeValue = raw.replace(m[1], d[m[1]]);
  }
  (root.querySelectorAll ? root.querySelectorAll('[placeholder],[title],[aria-label]') : []).forEach((el) => {
    ['placeholder', 'title', 'aria-label'].forEach((a) => {
      const k = 'i18n' + a.replace('-', '');
      if (el.dataset[k]) el.setAttribute(a, el.dataset[k]);
      const v = el.getAttribute(a);
      if (LANG !== 'en' && v && d[v]) { el.dataset[k] = v; el.setAttribute(a, d[v]); }
    });
  });
}
function setLanguage(code) {
  const changed = code !== LANG;
  LANG = code;
  document.documentElement.lang = code;
  translateNode(document.body);
  return changed;
}
let i18nBusy = false;
new MutationObserver((muts) => {
  if (LANG === 'en' || i18nBusy) return;
  i18nBusy = true;
  muts.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) translateNode(n); else if (n.nodeType === 3 && n.parentNode) translateNode(n.parentNode); }));
  i18nBusy = false;
}).observe(document.documentElement, { childList: true, subtree: true });
addEventListener('DOMContentLoaded', () => setLanguage(LANG));
function langCard(body, settings, onPick) {
  const c = document.createElement('div');
  c.className = 'set-card';
  c.innerHTML = `<h3>${t('Language & translation')}</h3><div class="sr-label bxs-h">${t('App language')}</div><div class="lang-grid"></div>`;
  LANGS.forEach(([code, name]) => {
    const b = document.createElement('button');
    b.className = 'lang-opt' + (LANG === code ? ' sel' : '');
    b.textContent = name;
    b.onclick = () => { settings.lang = code; onPick && onPick(code); };
    c.querySelector('.lang-grid').appendChild(b);
  });
  body.appendChild(c);
  return c;
}

/* ---------------- holiday logos ---------------- */
function holidayNow(pref) {
  if (pref === 'off') return '';
  if (pref === 'xmas' || pref === 'newyear') return pref;
  const d = new Date(), m = d.getMonth() + 1, day = d.getDate();
  if (m === 12 && day >= 20 && day <= 27) return 'xmas';
  if ((m === 12 && day >= 29) || (m === 1 && day <= 2)) return 'newyear';
  return '';
}
const SANTA_HAT = `<svg class="fest-hat" viewBox="0 0 100 80"><path d="M8 62 C20 30 44 6 70 10 C84 12 92 26 90 40 C84 30 74 26 66 30 C58 36 54 48 52 62 Z" fill="#e53935"/><rect x="2" y="56" width="62" height="16" rx="8" fill="#fff"/><circle cx="91" cy="44" r="9" fill="#fff"/></svg>`;
function applyHoliday(pref) {
  const h = holidayNow(pref);
  const root = document.documentElement;
  root.classList.toggle('fest-xmas', h === 'xmas');
  root.classList.toggle('fest-newyear', h === 'newyear');
  document.querySelectorAll('.fest-deco').forEach((e) => e.remove());
  if (!h) return;
  document.querySelectorAll('.wm-letter:first-child').forEach((l) => {
    const wm = l.parentElement;
    if (!wm || wm.closest('.update-gate, .ux-gate, .bx-setup')) return;
    if (getComputedStyle(wm).position === 'static') wm.style.position = 'relative';
    const deco = document.createElement('span');
    deco.className = 'fest-deco';
    deco.innerHTML = h === 'xmas' ? SANTA_HAT : '<i></i><i></i><i></i><i></i><i></i>';
    wm.appendChild(deco);
  });
  const ntp = document.querySelector('#ntp');
  if (ntp && !ntp.querySelector('.fest-sky')) {
    const sky = document.createElement('div');
    sky.className = 'fest-sky fest-deco';
    sky.innerHTML = Array.from({ length: h === 'xmas' ? 36 : 18 }, (_, i) =>
      `<i style="left:${(i * 37) % 100}%;animation-delay:${-(i * 0.73) % 9}s;animation-duration:${7 + (i % 5)}s;--s:${0.5 + (i % 4) * 0.25}"></i>`).join('');
    ntp.prepend(sky);
  }
}

/* ---------------- Binkx Link radar ---------------- */
function linkRadarHtml(devices, self) {
  const n = devices.length;
  const chips = devices.slice(0, 4).map((d) => `<i><svg><use href="#i-${d.platform === 'android' ? 'phone' : 'laptop'}"/></svg></i>`).join('');
  return `<div class="link-hero"><span class="lh-me"><svg><use href="#i-${self === 'android' ? 'phone' : 'laptop'}"/></svg></span>
    <div class="lh-text"><b>Binkx Link</b><small>${n ? `${n} device${n === 1 ? '' : 's'} linked · encrypted` : 'Looking for your devices…'}</small></div>
    <span class="lh-devs">${chips}${n ? '<em></em>' : ''}</span></div>`;
}

/* ---------------- copyright & legal ---------------- */
function legalCard(body, extra = '') {
  const c = document.createElement('div');
  c.className = 'set-card legal';
  c.innerHTML = `<h3>${t('Copyright & legal')}</h3>
    <p><b>Binkx Browse · ${window.BINKX_RELEASE || 'Public Beta'}</b> © ${new Date().getFullYear()} OWKR. All rights reserved.</p>
    <p>Binkx runs on the open-source Chromium engine (BSD licence)${extra}. The Google Sans Flex font is used under the SIL Open Font License 1.1.</p>
    <p>Site icons are loaded from Google’s favicon service. ChatNeo, ChatGPT, Gemini, Claude, Grok, Perplexity, Muse and all other names and logos belong to their owners — Binkx just links to them and isn’t made or endorsed by them.</p>
    <div class="btn-row"><button class="btn tonal pp-open">${t('Read the Privacy Policy')}</button></div>`;
  c.querySelector('.pp-open').onclick = showPrivacy;
  // secret tester switch: tap the version line 7 times to get test builds before they go public
  const ver = c.querySelector('p b'); let taps = 0, tapT = 0;
  const tester = window.binkxTester;
  if (tester) tester.get().then((on) => { if (on) ver.insertAdjacentHTML('afterend', ' <span class="tester-chip">🧪 Tester</span>'); });
  ver.style.cursor = 'pointer';
  ver.onclick = async () => {
    clearTimeout(tapT); tapT = setTimeout(() => { taps = 0; }, 1500);
    if (++taps < 7 || !tester) return;
    taps = 0;
    const on = !(await tester.get()); await tester.set(on);
    const chip = c.querySelector('.tester-chip'); if (chip) chip.remove();
    if (on) ver.insertAdjacentHTML('afterend', ' <span class="tester-chip">🧪 Tester</span>');
    (window.notify || console.log)({ title: on ? 'Tester mode on 🧪' : 'Tester mode off', sub: on ? 'You’ll get new builds to test before everyone else' : 'You’ll only get public updates', icon: 'check' });
  };
  body.appendChild(c);
}

/* ---------------- privacy policy (shown in setup, and from Settings) ---------------- */
const PRIVACY_POLICY = `<h2>Binkx Browse — Privacy Policy</h2><p class="pp-date">Last updated 21 December 2026 · Made by OWKR</p>
<h3>The short version</h3><ul><li>Your history, bookmarks, tabs and settings stay on your device.</li><li>Binkx has no ads, never sells your data and never tracks what you browse.</li><li>Binkx counts how many devices use it each day, without knowing who they are. You can turn this off.</li><li>Some features talk to other services (listed below) only so they can work.</li></ul>
<h3>What stays on your device</h3><p>Browsing history, bookmarks, open tabs, shortcuts, downloads and your settings are saved only on the device you’re using. Ghost tabs save nothing and are wiped when you close them. You can delete everything any time with <b>Clear browsing data</b>, or by uninstalling Binkx.</p>
<h3>Signing in with Google</h3><p>If you choose to sign in, Google shares your name, email address and profile picture with Binkx. These stay on your device and are used to show who you are. Signing in is optional.</p>
<h3>Other services Binkx uses</h3><ul><li><b>Search suggestions</b>: what you type in the search bar is sent to your chosen search engine to get suggestions. You can turn this off in Settings.</li><li><b>Site icons</b>: small website icons are loaded from Google’s icon service, which receives the website’s address.</li><li><b>Updates</b>: Binkx checks GitHub for new versions. GitHub sees a normal web request from your device.</li><li><b>Websites and AIs</b>: sites you visit (including ChatNeo, ChatGPT, Gemini and other AIs) have their own privacy policies.</li></ul>
<h3>Counting active users</h3><p>Once a day and once a month, Binkx downloads a tiny file from its GitHub page, and GitHub adds one to a counter. That’s how we know roughly how many people use Binkx. We only see the total for Android and for Windows. No ID, name, account or browsing is sent. Like any web request, GitHub can see your IP address, but we can’t. Turn it off any time in Settings → Privacy → <b>Count me as an active user</b>.</p>
<h3>Ad blocker</h3><p>The ad and tracker blocker runs entirely on your device.</p>
<h3>Changes</h3><p>If this policy changes, the update notes will tell you. Questions? Get in touch through the Binkx page on GitHub.</p>`;
function showPrivacy() {
  const el = document.createElement('div');
  el.className = 'pp-sheet';
  el.innerHTML = `<div class="pp-card"><div class="pp-body">${PRIVACY_POLICY}</div><button class="pp-close">${t('Done')}</button></div>`;
  document.body.appendChild(el);
  el.querySelector('.pp-card').animate([{ transform: 'translateY(40px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.34,1.25,.64,1)' });
  const close = () => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = () => el.remove();
  el.querySelector('.pp-close').onclick = close;
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
}

/* ---------------- painted intro + setup ---------------- */

/* ---------------- v1.2 intro: two Google shapes bounce and morph, one flies off, gets squeezed into a red ball,
   is flicked down and lands as the "i" in Binkx. Plays on first run (Get started) and after updates (See what's new). ---------------- */
const BinkxIntro = (() => {
  const N = 40, TAU = Math.PI * 2;
  const SH = [
    (a) => 1 + 0.09 * Math.cos(8 * a), (a) => 1 + 0.14 * Math.cos(4 * a), (a) => 1 + 0.12 * Math.cos(12 * a),
    (a) => 1 + 0.1 * Math.cos(5 * a), (a) => 1 / Math.sqrt(Math.cos(a) ** 2 + (Math.sin(a) / 0.7) ** 2) * 0.9, (a) => 1 + 0.07 * Math.cos(3 * a), () => 1];
  const COL = ['#4285f4', '#ea4335', '#fbbc04', '#34a853', '#a142f4', '#24c1e0'];
  const poly = (f) => `polygon(${Array.from({ length: N }, (_, i) => { const a = i / N * TAU, r = f(a) * 46; return `${(50 + r * Math.cos(a)).toFixed(2)}% ${(50 + r * Math.sin(a)).toFixed(2)}%`; }).join(',')})`;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const FINGER = () => `<svg class="bi-finger" viewBox="0 0 60 240"><rect x="4" y="4" width="52" height="236" rx="26" fill="var(--bi-bg)" stroke="#9aa0a6" stroke-width="4"/></svg>`;
  // drawn hands: colourful wavy outlines (filled with the backdrop so overlaps hide), lines gently "boil"
  const part = (d, { extra = '' } = {}) => `<path d="${d}" fill="var(--bi-bg)" stroke="url(#bxg)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>${extra}`;
  const crease = (d) => `<path d="${d}" fill="none" stroke="url(#bxg)" stroke-width="3.5" stroke-linecap="round" opacity=".8"/>`;
  const nail = (d) => `<path d="${d}" fill="none" stroke="url(#bxg)" stroke-width="3.5" stroke-linejoin="round"/>`;
  const handDefs = (x2, y2) => `<defs><linearGradient id="bxg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${x2}" y2="${y2}">
      <stop offset="0" stop-color="#4285f4"/><stop offset=".35" stop-color="#a142f4"/><stop offset=".6" stop-color="#ea4335"/><stop offset=".8" stop-color="#fbbc04"/><stop offset="1" stop-color="#34a853"/></linearGradient>
      <filter id="bxw" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="1"><animate attributeName="seed" values="1;4;7;10" dur=".5s" calcMode="discrete" repeatCount="indefinite"/></feTurbulence>
      <feDisplacementMap in="SourceGraphic" scale="13" xChannelSelector="R" yChannelSelector="G"/></filter></defs>`;
  // pinch: simple hand from the right, just index on top + thumb underneath; drawn closed (tips ~6 apart at x≈112, y≈167)
  const PINCH_HAND = (armX = 900) => `<svg class="bi-hand-svg" viewBox="0 0 520 320" overflow="visible">${handDefs(420, 300)}<g filter="url(#bxw)">
    ${part(`M300 78 C360 62 450 58 ${armX} 66 L${armX} 290 C470 296 390 292 340 280 C300 268 284 236 288 196 C290 150 284 104 300 78 Z`)}
    <g class="bh-index">${part('M332 88 C260 94 180 106 128 118 C102 124 92 140 98 154 C104 166 116 166 130 163 C190 152 260 148 320 146 Z')}</g>
    <g class="bh-thumb">${part('M342 236 C290 214 220 186 150 172 C122 166 104 174 102 190 C100 206 114 212 134 214 C200 222 260 250 318 288 C342 300 362 280 342 236 Z')}</g>
  </g></svg>`;
  // pointing: simple fist from above, index straight down, tip at (102, 414)
  const POINT_HAND = () => `<svg class="bi-point-svg" viewBox="0 0 220 420" overflow="visible">${handDefs(220, 420)}<g filter="url(#bxw)">
    ${part('M34 -600 L186 -600 L188 130 C192 190 176 236 130 240 L84 240 C40 236 26 190 30 130 Z')}
    ${part('M66 196 C64 260 67 330 71 380 C73 404 89 415 103 415 C119 415 132 403 133 380 C135 330 133 260 129 196 Z')}
  </g></svg>`;
  async function play(host, { wordmark, button = 'Get started', dark = false, onButton, skipAll }) {
    const el = document.createElement('div');
    el.className = 'bi-stage' + (dark ? ' dark' : '');
    el.innerHTML = `<div class="bi-world"><h1 class="bi-hi">${typeof t === 'function' ? t('Hi there') : 'Hi there'}</h1><i class="bi-shape big"></i><i class="bi-shape small"></i></div>
      <div class="bi-fingers"></div><div class="bi-logo"><div class="wordmark">${wordmark}</div></div>
      <button class="bi-go">${button}</button><button class="bi-skip">${typeof t === 'function' ? t('Skip') : 'Skip'}</button>`;
    host.appendChild(el);
    const world = el.querySelector('.bi-world'), big = el.querySelector('.big'), small = el.querySelector('.small'), fingers = el.querySelector('.bi-fingers');
    const logo = el.querySelector('.bi-logo'), go = el.querySelector('.bi-go');
    [...logo.querySelector('.wordmark').children].forEach((c) => { if (!c.classList.contains('wm-letter')) c.remove(); });
    const letters = [...logo.querySelectorAll('.wm-letter')], iLetter = letters[1];
    letters.forEach((l) => { l.style.animation = 'none'; });
    let skipped = false;
    const finish = () => new Promise((res) => {
      go.classList.add('show');
      go.onclick = () => { el.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.04)' }], { duration: 380, fill: 'forwards' }).onfinish = () => { el.remove(); res(); onButton && onButton(); }; };
    });
    el.querySelector('.bi-skip').onclick = () => {
      skipped = true; el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      if (skipAll) { el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).onfinish = () => { el.remove(); skipAll(); }; return; }
      world.style.opacity = '0'; small.style.opacity = '0'; fingers.innerHTML = ''; logo.classList.add('in'); letters.forEach((l) => { l.style.opacity = 1; l.style.clipPath = 'none'; });
      el.querySelector('.bi-skip').remove();
    };
    const morph = (node, i, d = 300) => node.animate([{}, { clipPath: poly(SH[i % SH.length]), background: COL[i % COL.length] }], { duration: d, easing: 'cubic-bezier(.34,1.5,.64,1)', fill: 'forwards' });
    big.style.clipPath = poly(SH[0]); big.style.background = COL[0];
    small.style.clipPath = poly(SH[1]); small.style.background = COL[1];
    letters.forEach((l) => (l.style.opacity = 0));
    const run = async () => {
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      el.querySelector('.bi-hi').animate([{ opacity: 0, transform: 'translate(-50%, 14px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 600, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' });
      big.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 550, easing: 'cubic-bezier(.34,1.4,.64,1)' });
      await wait(300);
      // 1. three quick bounces; every hit, both change colour and shape
      for (let k = 0; k < 3 && !skipped; k++) {
        await small.animate([{ transform: 'translate(0,-120px)' }, { transform: 'translate(0,0)' }], { duration: 250, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' }).finished;
        if (skipped) return;
        morph(small, k + 2); morph(big, k + 1);
        big.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06,.92)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
        if (k < 2) await small.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(0,-120px)' }], { duration: 250, easing: 'cubic-bezier(0,.55,.45,1)', fill: 'forwards' }).finished;
      }
      if (skipped) return;
      // 2. last hit: it flies off and the camera follows
      const sr = small.getBoundingClientRect(), dx = innerWidth / 2 - (sr.left + sr.width / 2), dy = innerHeight * 0.36 - (sr.top + sr.height / 2);
      small.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${innerWidth * 0.5}px, ${-innerHeight * 0.5}px) rotate(300deg)` }], { duration: 760, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
      big.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 200, fill: 'forwards' });
      el.querySelector('.bi-hi').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
      await world.animate([{ transform: 'none' }, { transform: `translate(${dx - innerWidth * 0.5}px, ${dy + innerHeight * 0.5}px)` }], { duration: 760, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' }).finished;
      if (skipped) return;
      { const q = small.getBoundingClientRect(); small.getAnimations().forEach((x) => { try { x.commitStyles(); } catch (e) {} x.cancel(); });
        el.appendChild(small); Object.assign(small.style, { left: q.left + 'px', top: q.top + 'px', transform: 'none', margin: 0 }); }
      // 3. it spins like a loader for a beat
      small.animate([{ rotate: '0deg' }, { rotate: '540deg' }], { duration: 900, easing: 'cubic-bezier(.4,0,.2,1)' });
      morph(small, 4, 260); await wait(260); morph(small, 5, 260); await wait(260);
      if (skipped) return;
      // 4. a hand comes in from the side and pinches it down to a little red dot (the size of the i's dot)
      const c0 = small.getBoundingClientRect(), cx = c0.left + c0.width / 2, cy = c0.top + c0.height / 2, R = c0.width / 2;
      const ir0 = iLetter.getBoundingClientRect(), dot = Math.max(10, ir0.width * 0.92), target = dot / c0.width;
      fingers.innerHTML = '<div class="bi-hand"></div>';
      const S = Math.max(.5, (R * 2 + 18) / 196);
      fingers.firstChild.innerHTML = PINCH_HAND(Math.max(900, (innerWidth - cx) / S + 200));
      const hand = fingers.querySelector('.bi-hand'), idx = hand.querySelector('.bh-index'), thb = hand.querySelector('.bh-thumb');
      // gap between the tips (svg units) = 6 + 435·sin(a) when the index tilts up and the thumb down by a
      Object.assign(hand.style, { top: cy - 167 * S + 'px', width: 520 * S + 'px', height: 320 * S + 'px' });
      Object.assign(idx.style, { transformBox: 'view-box', transformOrigin: '320px 112px' });
      Object.assign(thb.style, { transformBox: 'view-box', transformOrigin: '332px 262px' });
      const angFor = (gpx) => Math.asin(Math.min(.95, Math.max(0, (gpx / S - 6) / 435))) * 180 / Math.PI;
      const pose = (a, r = R) => { hand.style.left = cx - 104 * S - r * .8 + 'px'; idx.style.transform = `rotate(${a}deg)`; thb.style.transform = `rotate(${-a}deg)`; };
      const a0 = angFor(R * 2 + 14), a1 = angFor(dot);
      pose(a0);
      await hand.animate([{ transform: `translateX(${innerWidth}px)` }, { transform: 'translateX(-6px)' }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' }).finished;
      if (skipped) return;
      small.animate([{}, { clipPath: poly(SH[6]), background: '#ea4335' }], { duration: 300, delay: 120, fill: 'forwards' });
      await new Promise((res) => { const t0 = performance.now(), D = 460;
        const step = (now) => { if (skipped) return res(); const k = Math.min(1, (now - t0) / D), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2, a = a0 + (a1 - a0) * e;
          const g = (6 + 435 * Math.sin(a * Math.PI / 180)) * S; pose(a, Math.min(R, g / 2)); small.style.scale = k < 1 ? Math.min(1, (g - 2) / (R * 2)) : target;
          k < 1 ? requestAnimationFrame(step) : res(); };
        requestAnimationFrame(step); });
      small.animate([{ scale: `${target}` }, { scale: `${target * 1.2} ${target * .82}` }, { scale: `${target}` }], { duration: 260, easing: 'cubic-bezier(.34,1.6,.64,1)' });
      await wait(160);
      await hand.animate([{ transform: 'none' }, { transform: `translateX(${innerWidth}px)` }], { duration: 420, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).finished;
      if (skipped) return;
      // 5. the logo is there waiting (i without its dot) and a finger flicks the dot from above
      logo.classList.add('in');
      iLetter.style.clipPath = 'inset(34% 0 0 0)';
      letters.forEach((l, i) => l.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: i * 40, fill: 'forwards', easing: 'cubic-bezier(.2,0,0,1)' }));
      fingers.innerHTML = `<div class="bi-point">${POINT_HAND()}</div>`;
      const pt = fingers.querySelector('.bi-point'), P = S * .82;
      Object.assign(pt.style, { width: 220 * P + 'px', height: 420 * P + 'px', left: cx - 102 * P + 'px', top: '0px' });
      const tipY = cy - dot / 2 - 415 * P;
      await pt.animate([{ transform: `translateY(${-innerHeight}px)` }, { transform: `translateY(${tipY}px)` }], { duration: 420, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' }).finished;
      if (skipped) return;
      pt.animate([{ transform: `translateY(${tipY}px)` }, { transform: `translateY(${tipY + 8}px)` }, { transform: `translateY(${-innerHeight}px)` }], { duration: 560, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
      await wait(90);
      // 6. the dot drops onto the i and becomes its dot
      const s2 = small.getBoundingClientRect(), ir = iLetter.getBoundingClientRect();
      const tx = ir.left + ir.width / 2 - (s2.left + s2.width / 2), ty = ir.top + ir.width * 0.5 - (s2.top + s2.height / 2);
      await small.animate([{ translate: '0 0' }, { translate: `${tx}px ${ty}px` }], { duration: 380, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' }).finished;
      if (skipped) return;
      logo.animate([{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(-50%,-50%) translateY(6px) scale(1.02,.97)' }, { transform: 'translate(-50%,-50%)' }], { duration: 380, easing: 'cubic-bezier(.34,1.6,.64,1)' });
      iLetter.style.clipPath = 'none';
      small.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      await wait(200);
    };
    await run().catch(() => {});
    return finish();
  }
  // full "what's new" page after an update
  function whatsNew(host, { name, notes, done }) { return BinkxUpdate.news({ name, notes, done }); }
  // after an update: play the intro, then "See what's new"
  function afterUpdate({ wordmark, onShow, onHide, onboarded, version }) {
    let seen = ''; try { seen = localStorage.getItem('bx-seen-version') || ''; } catch (e) {}
    const now = version || window.BINKX_RELEASE || ''; // every installed update counts, even with the same public name
    if (!now || seen === now) return false;
    try { localStorage.setItem('bx-seen-version', now); } catch (e) {}
    if (!seen && !onboarded) return false; // first ever launch: onboarding plays the intro instead
    onShow && onShow();
    const dark = matchMedia('(prefers-color-scheme: dark)').matches || document.documentElement.classList.contains('dark');
    play(document.body, { wordmark, dark, skipAll: () => onHide && onHide(), button: typeof t === 'function' ? t('See what’s new') : 'See what’s new' })
      .then(() => whatsNew(document.body, { name: window.BINKX_RELEASE || '', notes: window.BINKX_NOTES, done: onHide }));
    return true;
  }
  return { play, whatsNew, afterUpdate };
})();

const BinkxSetup = (() => {
  let el, step = 0, steps = [], A = {};
  const h = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function intro() {
    el.innerHTML = '';
    if (window.bloom) return next(); // Windows: straight into setup, no intro animation
    const dark = document.documentElement.classList.contains('dark') || matchMedia('(prefers-color-scheme: dark)').matches;
    BinkxIntro.play(el, { wordmark: A.wordmark(), dark, button: t('Get started') }).then(() => next());
  }
  function card(title, sub, inner, opts = {}) {
    el.innerHTML = `<div class="bx-card ${opts.cls || ''}">
      <div class="bx-dots">${steps.map((_, i) => `<i class="${i === step ? 'on' : i < step ? 'done' : ''}"></i>`).join('')}</div>
      <span class="bx-icon">${opts.icon || ['', '🌍', '🔒', '👋', '🎨', '🌗', '🤖', '🌐', '🔎', '🔗', '✨', '🎉'][step] || '✨'}</span><h1>${h(title)}</h1>${sub ? `<p class="bx-sub">${h(sub)}</p>` : ''}<div class="bx-body">${inner}</div>
      <div class="bx-nav">${step > 1 ? `<button class="bx-back">${h(t('Back'))}</button>` : '<span></span>'}
        <button class="bx-next">${h(opts.nextLabel || t('Next'))}</button></div></div>`;
    const c = el.querySelector('.bx-card');
    c.animate([{ transform: `translateX(${A.dir > 0 ? 60 : -60}px) scale(.96)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.34,1.25,.64,1)' });
    [...c.querySelectorAll('.bx-body > *, .bx-body .pick')].forEach((x, i) => x.animate([{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 80 + i * 35, easing: 'cubic-bezier(.2,0,0,1)', fill: 'backwards' }));
    const b = c.querySelector('.bx-back'); if (b) b.onclick = () => { A.dir = -1; step--; steps[step](); };
    c.querySelector('.bx-next').onclick = () => (opts.onNext ? opts.onNext() : next());
    return c;
  }
  function picks(c, sel, fn) {
    c.querySelectorAll('.pick').forEach((p) => p.onclick = () => { c.querySelectorAll('.pick').forEach((x) => x.classList.toggle('sel', x === p)); fn(p.dataset.v); });
  }
  function next() { A.dir = 1; step++; if (step < steps.length) steps[step](); else finish(); }
  function finish() {
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: 'forwards' }).onfinish = () => { el.remove(); A.onDone && A.onDone(); };
  }
  const S = () => A.settings;
  steps = [
    intro,
    () => { const c = card(t('Pick your language'), '', `<div class="pick-list">${LANGS.map(([k, n]) => `<button class="pick ${LANG === k ? 'sel' : ''}" data-v="${k}">${n}</button>`).join('')}</div>`);
      picks(c, '', (v) => { S().lang = v; A.save(); setLanguage(v); steps[step](); }); },
    () => {
      const c = card(t('Your privacy'), t('Binkx keeps your stuff on your device. Here’s the short version — read it and tap agree to carry on.'),
        `<div class="bx-policy">${PRIVACY_POLICY}</div><label class="bx-agree"><input type="checkbox" ${S().privacyAccepted ? 'checked' : ''}><span>${h(t('I agree to the Privacy Policy'))}</span></label>`,
        { icon: '🔒', cls: 'wide' });
      const box = c.querySelector('.bx-agree input'), nx = c.querySelector('.bx-next');
      const sync = () => { nx.disabled = !box.checked; nx.classList.toggle('off', !box.checked); };
      box.onchange = () => { S().privacyAccepted = box.checked ? new Date().toISOString() : ''; A.save(); sync(); };
      sync();
    },
    () => card(t('Welcome to Binkx'), t('A colourful, bouncy browser that’s all yours. Let’s make it feel like home — it takes about a minute.'), `<div class="bx-hero"><div class="bx-wm">${A.wordmark()}</div></div>`),
    () => { const c = card(t('Pick your colours'), t('Rainbow gives every tab its own colour.'), `<div class="pick-swatches">${A.themes.map((th) => `<button class="pick sw ${S().theme === th.id ? 'sel' : ''}" data-v="${th.id}" style="background:${A.swatchBg(th)}" title="${h(th.name)}"></button>`).join('')}</div>`);
      picks(c, '', (v) => { S().theme = v; A.save(); A.applyTheme(); }); },
    () => { const cur = S().mode === 'dark' && S().oled ? 'oled' : S().mode;
      const c = card(t('Light or dark?'), t('OLED is pure black — perfect for night time.'), `<div class="pick-row">${[['system', 'System'], ['light', 'Light'], ['dark', 'Dark'], ['oled', 'OLED black']].map(([v, l]) => `<button class="pick mode m-${v} ${cur === v ? 'sel' : ''}" data-v="${v}"><i></i>${h(t(l))}</button>`).join('')}</div>`);
      picks(c, '', (v) => { S().oled = v === 'oled'; S().mode = v === 'oled' ? 'dark' : v; A.save(); A.applyMode(); }); },
    () => { const c = card(t('Pick your AI'), t('One tap on the AI button opens it. You can change it any time.'), `<div class="pick-list ai">${AIS.map((ai) => `<button class="pick ai-pick ${pinnedAI(S()).id === ai.id ? 'sel' : ''}" data-v="${ai.id}">${aiBadgeHtml(ai, 40)}<span><b>${ai.name}${ai.rec ? ` <em>${h(t('Recommended'))}</em>` : ''}</b><small>${h(ai.blurb)}</small></span></button>`).join('')}</div>`, { cls: 'wide', icon: '🤖' });
      picks(c, '', (v) => { S().ai = v; A.save(); syncNoAI(S()); A.onAI && A.onAI(); }); },
    () => { const pref = S().trLang || 'en';
      const c = card(t('Need translation? We gotcha'), t('Tap the round translate key next to the AI key and any page morphs into your language.'), `<div class="pick-swatches bxt-grid">${LANGS.map(([v, l]) => `<button class="pick bxt-lang ${pref === v ? 'sel' : ''}" data-v="${v}">${h(l)}</button>`).join('')}</div>`, { icon: '🌐' });
      picks(c, '', (v) => { S().trLang = v; A.save(); });
      const kr = document.createElement('button'); kr.className = 'switch-row bxs-key';
      const paint = () => { kr.innerHTML = `<span><span class="sr-label">${h(t('Show the translate key'))}</span></span><span class="switch ${S().trKey ? 'on' : ''}"></span>`; };
      paint(); kr.onclick = () => { S().trKey = !S().trKey; A.save(); window.bxTrToggle && bxTrToggle.set(S().trKey); paint(); };
      const pk = c.querySelector('.pick-swatches'); (pk ? pk.parentNode : c).insertBefore(kr, pk ? pk.nextSibling : null); },
    () => { const c = card(t('How do you search?'), '', `<div class="pick-list">${Object.entries(A.engines).map(([k, e]) => `<button class="pick ${S().engine === k ? 'sel' : ''}" data-v="${k}">${h(e.name)}</button>`).join('')}</div>`);
      picks(c, '', (v) => { S().engine = v; A.save(); }); },
    () => { const signed = A.account && A.account();
      const c = card(t('Make it yours'), t('Sign in with Google to see your name and picture in Binkx.'),
        signed ? `<div class="bx-signed">✓ ${h(signed.name || '')}</div>` : `<button class="bx-google"><b>G</b>${h(t('Sign in with Google'))}</button>`,
        { nextLabel: signed ? t('Next') : t('Maybe later') });
      const g = c.querySelector('.bx-google'); if (g) g.onclick = async () => { const ok = await A.signIn(); if (ok) steps[step](); }; },
    () => card(t('Little things you’ll love'), '', `<div class="bx-feats">${(A.features || []).map(([ic, ti, su], i) => `<div class="bx-feat" style="--i:${i}"><span><svg><use href="#i-${ic}"/></svg></span><div><b>${h(t(ti))}</b><small>${h(t(su))}</small></div></div>`).join('')}</div>`),
    () => card(t('You’re all set!'), t('Enjoy Binkx. Everything you picked can be changed in Settings.'), `<div class="bx-hero done"><div class="bx-wm">${A.wordmark()}</div></div>`, { nextLabel: t('Start browsing'), icon: '🎉' })
  ];
  return {
    start(adapter) {
      A = adapter; A.dir = 1; step = 0;
      el = document.createElement('section');
      el.className = 'bx-setup';
      document.body.appendChild(el);
      steps[0]();
    }
  };
})();

/* advanced blocking: hides leftover ad boxes on the page (Windows; Android has the same list natively) */
const ADS_CSS = `.adsbygoogle,ins.adsbygoogle,[id^='google_ads'],[id*='div-gpt-ad'],[id*='taboola'],[id*='outbrain'],[class*='taboola'],[class*='OUTBRAIN'],
.ad-slot,.ad-banner,.ad-container,.ad-wrapper,.advert,.advertisement,[aria-label='Advertisement'],[data-ad-slot],[data-google-query-id],
iframe[src*='doubleclick'],iframe[id^='google_ads_iframe']{display:none!important}`;

/* ---------------- Binkx Link transfers (big files, live progress) ---------------- */
const linkTransfers = new Map();
const fmtSize = (b) => b >= 1024 ** 3 ? (b / 1024 ** 3).toFixed(1) + ' GB' : b >= 1024 ** 2 ? (b / 1024 ** 2).toFixed(b >= 100 * 1024 ** 2 ? 0 : 1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
function u8b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
// every kind of file works — music, video, photos, 3D models, apps, zips, documents… each gets its own badge
const FILE_KINDS = [
  [/\.(mp3|m4a|aac|wav|flac|ogg|opus|wma|aiff?)$/i, '🎵', 'Audio', 'audio/'],
  [/\.(mp4|m4v|mov|mkv|webm|avi|wmv|3gp|flv)$/i, '🎬', 'Video', 'video/'],
  [/\.(jpe?g|png|gif|webp|heic|heif|avif|bmp|svg|tiff?|raw|dng)$/i, '🖼️', 'Photo', 'image/'],
  [/\.(glb|gltf|obj|fbx|stl|3mf|blend|usdz?|dae|ply|mcaddon|mcpack|mcworld)$/i, '🧊', '3D model', ''],
  [/\.(zip|rar|7z|tar|gz|bz2|xz)$/i, '📦', 'Archive', ''],
  [/\.(pdf)$/i, '📕', 'PDF', 'application/pdf'],
  [/\.(docx?|odt|rtf|txt|md|pages)$/i, '📄', 'Document', ''],
  [/\.(xlsx?|ods|csv|numbers)$/i, '📊', 'Spreadsheet', ''],
  [/\.(pptx?|odp|key)$/i, '📽️', 'Slides', ''],
  [/\.(apk|exe|msi|dmg|appx)$/i, '📲', 'App', ''],
  [/\.(html?|css|js|ts|json|py|java|c|cpp|cs|kt|swift)$/i, '🧑‍💻', 'Code', '']
];
const MIME_BY_EXT = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', flac: 'audio/flac', ogg: 'audio/ogg', mp4: 'video/mp4', mov: 'video/quicktime', mkv: 'video/x-matroska', webm: 'video/webm',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', pdf: 'application/pdf', zip: 'application/zip', apk: 'application/vnd.android.package-archive',
  glb: 'model/gltf-binary', gltf: 'model/gltf+json', obj: 'model/obj', stl: 'model/stl', txt: 'text/plain', csv: 'text/csv', json: 'application/json', html: 'text/html' };
function fileKind(name) { const k = FILE_KINDS.find(([re]) => re.test(name || '')); return k ? { emoji: k[1], label: k[2] } : { emoji: '💾', label: 'File' }; }
function mimeFor(name, given) { if (given && given !== 'application/octet-stream') return given; const ext = String(name || '').split('.').pop().toLowerCase(); return MIME_BY_EXT[ext] || 'application/octet-stream'; }

// finished sends move into a "Sent" folder so the main Link page only shows what's happening right now
let linkSent = []; try { linkSent = JSON.parse(localStorage.getItem('binkx:link-sent') || '[]'); } catch (e) {}
const ltRow = (t) => {
  const p = t.size ? Math.round(t.done / t.size * 100) : 0;
  const label = t.state === 'done' ? (t.dir === 'in' ? 'Saved to Downloads' : `Sent to ${t.peer || 'your device'}`) : t.state === 'failed' ? (t.error || 'Didn’t go through — try again') :
    t.state === 'waiting' ? `Waiting for ${t.peer}…` : `${fmtSize(t.done)} of ${fmtSize(t.size)} · ${p}%`;
  const k = fileKind(t.name);
  return `<div class="lt ${t.state}"><span class="lt-ico lt-kind" title="${k.label}">${k.emoji}<i class="lt-dir"><svg><use href="#i-${t.dir === 'in' ? 'download' : t.state === 'done' ? 'check' : 'send'}"/></svg></i></span>
    <div class="lt-text"><b>${String(t.name).replace(/</g, '&lt;')}</b><small>${k.label} · ${fmtSize(t.size || 0)} · ${label}${t.at ? ` · ${new Date(t.at).toLocaleDateString()}` : ''}</small><i class="lt-bar"><i style="width:${t.state === 'done' ? 100 : p}%"></i></i></div></div>`;
};
// files stay on the main Link page for 5 minutes, then slide into the File archive
const LINK_FRESH = 5 * 60 * 1000;
const linkFresh = (at) => Date.now() - (at || 0) < LINK_FRESH;
function linkNextExpiry(ats) { const n = ats.filter(linkFresh).map((a) => a + LINK_FRESH - Date.now()); return n.length ? Math.max(1000, Math.min(...n) + 500) : 0; }
function transfersHtml(arc = { html: '', count: 0 }) {
  const live = [...linkTransfers.values()].filter((t) => t.state !== 'done').slice(-5).reverse();
  const recent = linkSent.filter((t) => linkFresh(t.at));
  const old = linkSent.filter((t) => !linkFresh(t.at));
  const count = old.length + (arc.count || 0);
  return `<div class="link-transfers">${live.map(ltRow).join('')}${recent.map(ltRow).join('')}
    ${count ? `<details class="link-sent"><summary><span class="ls-ico"><svg><use href="#i-folder"/></svg></span><span class="ls-t"><b>File archive</b><small>${count} item${count === 1 ? '' : 's'}</small></span><svg class="ls-chev"><use href="#i-down"/></svg></summary>
      <div class="ls-list">${arc.html || ''}${old.slice(0, 30).map(ltRow).join('')}</div></details>` : ''}</div>`;
}
setInterval(() => { if (linkSent.some((t) => linkFresh(t.at) && Date.now() - t.at > LINK_FRESH - 31000)) document.querySelectorAll('.link-transfers').forEach((el) => { el.outerHTML = transfersHtml(window.linkArchiveExtra ? window.linkArchiveExtra() : undefined); }); }, 30000);
// small files sent through the relay also land in the Sent folder
function linkNoteSent(name, size, peer) { linkTransfer({ tid: 'r' + Date.now(), dir: 'out', name, size, done: size, state: 'done', peer }, () => {}); }
function linkTransfer(t, notifyFn) {
  const prev = linkTransfers.get(t.tid);
  linkTransfers.set(t.tid, { ...t });
  if (t.state === 'done' && !(prev && prev.state === 'done')) {
    linkSent.unshift({ ...t, at: Date.now() }); linkSent = linkSent.slice(0, 30);
    try { localStorage.setItem('binkx:link-sent', JSON.stringify(linkSent)); } catch (e) {}
  }
  document.querySelectorAll('.link-transfers').forEach((el) => { el.outerHTML = transfersHtml(window.linkArchiveExtra ? window.linkArchiveExtra() : undefined); });
  if (prev && prev.state === t.state) return;
  if (t.state === 'done') notifyFn({ title: t.dir === 'in' ? `${t.name} arrived` : `${t.name} sent`, sub: t.dir === 'in' ? 'Saved to your Downloads' : `Delivered to ${t.peer}`, icon: 'check' });
  else if (t.state === 'failed') notifyFn({ title: `${t.name} didn’t send`, sub: t.error || 'Check both devices are online and try again', icon: 'warn' });
  else if (t.dir === 'in' && !prev) notifyFn({ title: `Receiving ${t.name}`, sub: `${fmtSize(t.size)} from ${t.peer}`, icon: 'download' });
}

/* ---------------- notifications (M3 Expressive, Pixel-style) ----------------
   Windows: bottom-left with a close button. Android: top of the screen, swipe them away (they fade with your thumb).
   No timer bar — they quietly leave after 5 seconds (paused while you're touching/hovering them). */
const BinkxToast = (() => {
  let box = null, cfg = {};
  const live = [];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mobile = () => cfg.platform === 'android';
  function ensure() {
    if (box) return;
    box = document.createElement('div');
    box.id = 'toasts';
    box.className = mobile() ? 'top' : 'bottom-left';
    document.body.appendChild(box);
  }
  const layout = () => cfg.onLayout && cfg.onLayout(box.childElementCount ? box.getBoundingClientRect().bottom + 8 : 0);
  function show({ title, sub = '', icon = 'info', action = '', onAction = null, timeout } = {}) {
    ensure();
    const dupe = live.find((n) => n.title === title && !n.closing);
    if (dupe) { dupe.restart(); return dupe; }
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = `<span class="t-ico"><svg><use href="#i-${esc(icon)}"/></svg></span>
      <div class="t-text"><b>${esc(t(title))}</b>${sub ? `<small>${esc(t(sub))}</small>` : ''}</div>
      ${action ? `<button class="t-act">${esc(t(action))}</button>` : ''}${mobile() ? '' : '<button class="t-x" aria-label="Close"><svg><use href="#i-close"/></svg></button>'}`;
    mobile() ? box.prepend(el) : box.appendChild(el);
    const n = { el, title, closing: false };
    live.push(n);
    while (live.filter((x) => !x.closing).length > 3) live.find((x) => !x.closing).dismiss();
    let timer = 0, paused = false;
    n.restart = () => { clearTimeout(timer); if (!paused) timer = setTimeout(() => n.dismiss(), 5000); };
    n.dismiss = (fromDrag) => {
      if (n.closing) return;
      n.closing = true; clearTimeout(timer);
      const h = el.offsetHeight;
      const a = fromDrag
        ? el.animate([{ opacity: el.style.opacity || 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' })
        : el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: mobile() ? 'translateY(-10px) scale(.96)' : 'translateY(10px) scale(.96)' }], { duration: 220, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
      a.onfinish = () => {
        el.animate([{ height: h + 'px' }, { height: '0px', marginTop: '0px', marginBottom: '0px', paddingTop: '0px', paddingBottom: '0px' }], { duration: 220, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' })
          .onfinish = () => { el.remove(); live.splice(live.indexOf(n), 1); layout(); };
      };
    };
    el.animate([{ opacity: 0, transform: mobile() ? 'translateY(-26px) scale(.9)' : 'translateY(26px) scale(.9)' }, { opacity: 1, transform: 'none' }],
      { duration: 520, easing: 'cubic-bezier(.34,1.28,.64,1)' });
    if (action) el.querySelector('.t-act').onclick = (e) => { e.stopPropagation(); n.dismiss(); onAction && onAction(); };
    const x = el.querySelector('.t-x'); if (x) x.onclick = () => n.dismiss();
    el.addEventListener('mouseenter', () => { paused = true; clearTimeout(timer); });
    el.addEventListener('mouseleave', () => { paused = false; n.restart(); });
    // swipe away: follows your thumb and fades the further you drag
    let sx = null, sy = 0;
    el.addEventListener('pointerdown', (e) => {
      if (!mobile() || e.target.closest('button')) return;
      sx = e.clientX; sy = e.clientY; paused = true; clearTimeout(timer); el.setPointerCapture(e.pointerId);
      cfg.haptic && cfg.haptic('tick');
    });
    el.addEventListener('pointermove', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = Math.min(0, e.clientY - sy) + Math.max(0, e.clientY - sy) * 0.25;
      const d = Math.hypot(dx, dy);
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      el.style.opacity = String(Math.max(0, 1 - d / 170));
    });
    const end = (e) => {
      if (sx === null) return;
      const d = Math.hypot(e.clientX - sx, Math.min(0, e.clientY - sy));
      sx = null; paused = false;
      if (d > 70) return n.dismiss(true);
      el.animate([{ transform: el.style.transform, opacity: el.style.opacity }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.34,1.28,.64,1)' });
      el.style.transform = ''; el.style.opacity = '';
      n.restart();
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    n.restart();
    requestAnimationFrame(layout);
    return n;
  }
  return { init(c) { cfg = c || {}; }, show };
})();
// small files sent via the relay also get filed under "Sent"
if (window.BinkxShare) {
  const _sendFile = BinkxShare.sendFile;
  BinkxShare.sendFile = async function (file, to = 'all') {
    const r = await _sendFile.call(this, file, to);
    if (file.size <= 12 * 1024 * 1024) { const d = BinkxShare.devices().find((x) => x.id === to); linkNoteSent(file.name || 'file', file.size, d ? d.name : 'your devices'); }
    return r;
  };
}

/* ---------------- factory reset (confirmed by signing in with Google) ---------------- */
function resetCard(body, run) {
  const c = document.createElement('div');
  c.className = 'set-card reset-card';
  c.innerHTML = `<h3>Factory reset</h3><p>Puts Binkx back to how it was the day you installed it.</p>
    <div class="btn-row"><button class="btn danger">Reset Binkx</button></div>`;
  c.querySelector('button').onclick = () => {
    const lost = [['🗂️', 'All your open tabs'], ['⭐', 'Bookmarks and history'], ['👨‍👩‍👧', 'Every profile and its password'], ['🍪', 'Cookies, so you’re signed out of websites'], ['🎨', 'Your settings and theme'], ['👤', 'Your Google sign-in']];
    const el = document.createElement('div');
    el.className = 'pp-sheet';
    el.innerHTML = `<div class="pp-card reset"><div class="pp-body"><div class="rs-ico">⚠️</div><h2>Are you sure?</h2>
      <p>Resetting wipes all of this from <b>this device</b>. It can’t be undone.</p>
      <ul class="rs-list">${lost.map(([i, l]) => `<li><span>${i}</span>${l}</li>`).join('')}</ul></div>
      <div class="rs-btns"><button class="pp-close rs-cancel">Cancel</button><button class="pp-close rs-go">Reset everything</button></div></div>`;
    document.body.appendChild(el);
    const card = el.querySelector('.pp-card');
    card.animate([{ transform: 'translateY(30px) scale(.95)', opacity: 0 }, { transform: 'translateY(-4px)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: 'cubic-bezier(.2,0,0,1)' });
    const close = () => { card.animate([{ transform: 'none' }, { transform: 'translateY(-4px)', offset: .25 }, { transform: 'translateY(30px) scale(.95)', opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = () => el.remove(); };
    el.querySelector('.rs-cancel').onclick = close;
    el.querySelector('.rs-go').onclick = async () => {
      const go = el.querySelector('.rs-go'); go.disabled = true; go.textContent = 'Resetting…';
      try { localStorage.clear(); Storage.prototype.setItem = function () {}; } catch (e) {} // nothing can save the old data back
      await Promise.resolve(run()).catch(() => {});
    };
  };
  body.appendChild(c);
}

/* ---------------- test builds are locked: they need the tester access code ---------------- */
const BinkxPre = (() => {
  const SALT = 'binkx-pre-v1', HASH = '0bf1fa6f0dd6e4fbba601c9cdc085aad51eb0144d6874d91c0e1156361300a65', ITER = 300000;
  async function derive(code) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(SALT), iterations: ITER, hash: 'SHA-256' }, k, 256);
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  async function check(version) {
    try {
      if (!version || localStorage.getItem('binkx:pre-ok') === '1') return;
      const r = await fetch('https://api.github.com/repos/oscarowkr/Binkx-Browser/releases/tags/v' + version, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) return;
      const j = await r.json();
      if (j.prerelease) lock(version);
    } catch (e) {}
  }
  function lock(version) {
    const el = document.createElement('div');
    el.className = 'pre-lock';
    el.innerHTML = `<div class="pl-card"><div class="pl-blob">🧪</div><h2>Test build</h2><p>Binkx ${version} is still being tested. Enter the tester access code to use it.</p>
      <div class="pl-dots"><i></i><i></i><i></i><i></i></div><div class="pl-err"></div>
      <div class="pl-pad">${[1,2,3,4,5,6,7,8,9,'',0,'⌫'].map((k) => `<button ${k === '' ? 'disabled class="pl-blank"' : ''} data-k="${k}">${k}</button>`).join('')}</div>
      <small class="pl-out">Not a tester? Download the public version from the Binkx website.</small></div>`;
    document.body.appendChild(el);
    if (window.showOverlay) try { window.showOverlay('prelock'); } catch (e) {}
    el.querySelector('.pl-card').animate([{ transform: 'translateY(40px) scale(.94)', opacity: 0 }, { transform: 'translateY(-4px) scale(1.01)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.2,0,0,1)' });
    let code = '', busy = false;
    const dots = el.querySelectorAll('.pl-dots i'), err = el.querySelector('.pl-err');
    const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < code.length));
    el.querySelector('.pl-pad').onclick = async (e) => {
      const b = e.target.closest('button[data-k]'); if (!b || busy || b.disabled) return;
      const k = b.dataset.k; err.textContent = '';
      if (k === '⌫') code = code.slice(0, -1); else if (code.length < 4) code += k;
      paint();
      if (code.length < 4) return;
      busy = true;
      const ok = (await derive(code)) === HASH;
      if (ok) {
        try { localStorage.setItem('binkx:pre-ok', '1'); } catch (e2) {}
        el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.04)' }], { duration: 320, fill: 'forwards' }).onfinish = () => { el.remove(); if (window.hideOverlay) try { window.hideOverlay('prelock'); } catch (e3) {} };
      } else {
        el.querySelector('.pl-dots').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-12px)' }, { transform: 'translateX(10px)' }, { transform: 'translateX(-6px)' }, { transform: 'none' }], { duration: 380 });
        err.textContent = 'That code isn’t right';
        code = ''; paint(); busy = false;
      }
    };
  }
  return { check };
})();

/* ---------------- M3 Expressive wavy loading bar (from Shopanana): wavy filled part, flat track, end dot ---------------- */
const BXW_PATH = (() => { let d = 'M0 6'; const L = 22, A = 2.6; for (let x = 0; x <= 2400; x += L / 2) d += ` Q${x + L / 4} ${((x / (L / 2)) % 2 ? 6 + A * 2 : 6 - A * 2)} ${x + L / 2} 6`; return d; })();
function bxWaveInit(el) {
  if (!el || el._bxw) return;
  el._bxw = 1; el.classList.add('bxw');
  el.innerHTML = `<div class="bxw-on"><svg viewBox="0 0 2400 12" preserveAspectRatio="none"><path d="${BXW_PATH}"/></svg></div><div class="bxw-off"></div>`;
}
// p: 0..1 when the real progress is known; leave it out and the bar eases forward on its own
function bxWave(el, loading, p) {
  if (!el) return;
  bxWaveInit(el);
  const set = (v) => el.style.setProperty('--p', v);
  if (loading) {
    clearTimeout(el._t);
    if (!el._was) { el._v = 0.06; set(0.06); el.classList.remove('done'); el.classList.add('on'); }
    el._was = 1;
    if (p != null) { el._v = Math.max(el._v || 0.06, p); set(el._v); clearInterval(el._sim); el._sim = 0; }
    else if (!el._sim) el._sim = setInterval(() => { el._v += (0.9 - el._v) * 0.07; set(el._v); }, 250);
  } else if (el._was) {
    el._was = 0; clearInterval(el._sim); el._sim = 0; set(1); el.classList.add('done');
    el._t = setTimeout(() => { el.classList.remove('on', 'done'); set(0); el._v = 0; }, 650);
  }
}

/* ---------------- Profiles: up to 3 people on one device, each with their own tabs, settings, sign-in (and password if they like) ---------------- */
const BX_PROFILE = (() => { try { return Math.min(3, Math.max(1, +localStorage.getItem('bx-profile') || 1)); } catch (e) { return 1; } })();
const BinkxProfiles = (() => {
  const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COLORS = ['#4285f4', '#ea4335', '#34a853', '#fbbc04', '#a142f4', '#24c1e0'];
  const list = () => { try { const l = JSON.parse(localStorage.getItem('bx-profiles') || 'null'); if (Array.isArray(l) && l.length) return l; } catch (e) {} return [{ id: 1, name: t('You'), color: 0, pw: null }]; };
  const save = (l) => { try { localStorage.setItem('bx-profiles', JSON.stringify(l)); } catch (e) {} };
  const cur = () => list().find((p) => p.id === BX_PROFILE) || list()[0];
  async function hash(pw, id) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode('binkx-profile-' + id), iterations: 120000, hash: 'SHA-256' }, k, 256);
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  const avatar = (p, size = 64) => `<span class="pf-av" style="--pf:${COLORS[p.color % COLORS.length]};width:${size}px;height:${size}px;font-size:${size * .42}px">${h(p.name[0] || '?')}</span>`;
  function switchTo(id) {
    if (id === BX_PROFILE) return;
    try { sessionStorage.setItem('bx-unlocked', String(id)); localStorage.setItem('bx-profile', String(id)); } catch (e) {}
    try { window.binkxBeforeSwitch && window.binkxBeforeSwitch(); } catch (e) {}
    location.reload();
  }
  // full-screen "Who's browsing?" picker
  function picker({ gate = false } = {}) {
    return new Promise((done) => {
      const el = document.createElement('div');
      el.className = 'pf-pick';
      const draw = () => {
        const l = list();
        el.innerHTML = `<div class="pf-card"><h2>${t('Who’s browsing?')}</h2><div class="pf-row">${l.map((p) => `<button class="pf-btn" data-id="${p.id}">${avatar(p, 76)}<b>${h(p.name)}</b>${p.pw ? '<small>🔒</small>' : '<small>&nbsp;</small>'}</button>`).join('')}</div>
          <div class="pf-pw" hidden><input type="password" autocomplete="current-password" placeholder="${t('Password')}"><button class="btn filled pf-go">${t('Open')}</button><div class="pf-err"></div></div>
          ${gate ? '' : `<button class="btn text pf-close">${t('Cancel')}</button>`}</div>`;
        el.querySelectorAll('.pf-btn').forEach((b) => b.onclick = () => choose(l.find((p) => p.id === +b.dataset.id), b));
        const c = el.querySelector('.pf-close'); if (c) c.onclick = () => { el.remove(); try { window.hideOverlay && window.hideOverlay('profiles'); } catch (e) {} done(null); };
      };
      const finish = (p) => { el.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.03)' }], { duration: 260, fill: 'forwards' }).onfinish = () => { el.remove(); try { window.hideOverlay && window.hideOverlay('profiles'); } catch (e) {} if (p.id !== BX_PROFILE) switchTo(p.id); else { try { sessionStorage.setItem('bx-unlocked', String(p.id)); } catch (e) {} done(p); } }; };
      const choose = (p, btn) => {
        el.querySelectorAll('.pf-btn').forEach((x) => x.classList.toggle('sel', x === btn));
        if (!p.pw) return finish(p);
        const box = el.querySelector('.pf-pw'); box.hidden = false;
        const inp = box.querySelector('input'); inp.value = ''; inp.focus();
        const go = async () => {
          if ((await hash(inp.value, p.id)) === p.pw) return finish(p);
          box.querySelector('.pf-err').textContent = t('That password isn’t right');
          box.animate([{ transform: 'translateX(-10px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 300 });
        };
        box.querySelector('.pf-go').onclick = go; inp.onkeydown = (e) => { if (e.key === 'Enter') go(); };
      };
      draw();
      document.body.appendChild(el);
      try { window.showOverlay && window.showOverlay('profiles'); } catch (e) {}
      el.querySelector('.pf-card').animate([{ opacity: 0, transform: 'translateY(30px) scale(.95)' }, { opacity: 1, transform: 'translateY(-3px) scale(1.01)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,0,0,1)' });
    });
  }
  // on launch: ask who's browsing when there's more than one profile, or the profile has a password
  function gate() {
    let unlocked = 0; try { unlocked = +sessionStorage.getItem('bx-unlocked'); } catch (e) {}
    const l = list(); if (unlocked === BX_PROFILE) return Promise.resolve(cur());
    if (l.length < 2 && !cur().pw) return Promise.resolve(cur());
    return picker({ gate: true });
  }
  // lives inside Settings → Account & Binkx Link
  function card(host) {
    const c = document.createElement('div');
    c.className = 'pf-set';
    let editing = null;
    const draw = () => {
      const l = list();
      c.innerHTML = `<div class="pf-head"><b>${t('Profiles')}</b><small>${t('Up to 3 people, each with their own Binkx. A password is optional.')}</small></div>
        <div class="pf-list">${l.map((p) => editing === p.id ? `<div class="pf-item edit" data-id="${p.id}">${avatar(p, 40)}<div class="pf-form">
            <input class="set-input pf-name" maxlength="20" value="${h(p.name)}" placeholder="${t('Name')}">
            <input class="set-input pf-pass" type="password" autocomplete="new-password" placeholder="${p.pw ? t('New password (leave blank to keep)') : t('Password (optional)')}">
            ${p.pw ? `<label class="pf-chk"><input type="checkbox" class="pf-nopw"> ${t('Remove password')}</label>` : ''}
            <div class="btn-row"><button class="btn filled sm" data-a="save">${t('Save')}</button><button class="btn text sm" data-a="cancel">${t('Cancel')}</button>${p.id !== BX_PROFILE && l.length > 1 ? `<button class="btn text sm pf-del" data-a="del">${t('Delete')}</button>` : ''}</div></div></div>`
          : `<div class="pf-item ${p.id === BX_PROFILE ? 'on' : ''}" data-id="${p.id}">${avatar(p, 40)}<div class="pf-meta"><b>${h(p.name)}</b><small>${p.id === BX_PROFILE ? t('Using now') : p.pw ? t('Password on') : t('No password')}</small></div>
            <div class="pf-acts">${p.id !== BX_PROFILE ? `<button class="btn tonal sm" data-a="use">${t('Switch')}</button>` : ''}<button class="btn text sm" data-a="edit">${t('Edit')}</button></div></div>`).join('')}</div>
        ${l.length < 3 && editing === null ? `<button class="btn tonal pf-add">+ ${t('Add a profile')}</button>` : ''}`;
      c.querySelectorAll('.pf-item').forEach((row) => {
        const id = +row.dataset.id;
        row.querySelectorAll('[data-a]').forEach((btn) => btn.onclick = async () => {
          const a = btn.dataset.a, l2 = list(), q = l2.find((x) => x.id === id);
          if (a === 'use') { const p = l2.find((x) => x.id === id); if (p.pw) picker(); else switchTo(id); return; }
          if (a === 'edit') { editing = id; draw(); const n = c.querySelector('.pf-name'); n && n.focus(); return; }
          if (a === 'cancel') { editing = null; draw(); return; }
          if (a === 'del') { save(l2.filter((x) => x.id !== id)); Object.keys(localStorage).filter((k) => k.includes(':p' + id + ':')).forEach((k) => localStorage.removeItem(k)); editing = null; draw(); return; }
          if (a === 'save') {
            const nm = row.querySelector('.pf-name').value.trim(), pw = row.querySelector('.pf-pass').value, rm = row.querySelector('.pf-nopw');
            if (nm) q.name = nm;
            if (rm && rm.checked) q.pw = null; else if (pw) q.pw = await hash(pw, id);
            save(l2); editing = null; draw();
          }
        });
      });
      const add = c.querySelector('.pf-add');
      if (add) add.onclick = () => { const l2 = list(); const ids = l2.map((p) => p.id); const id = [1, 2, 3].find((n) => !ids.includes(n)); save([...l2, { id, name: t('Profile') + ' ' + id, color: id, pw: null }]); editing = id; draw(); };
    };
    draw(); host.appendChild(c);
  }
  return { list, cur, picker, gate, card, avatar, switchTo };
})();
// "No AI": hides every AI button
function syncNoAI(s) { document.documentElement.classList.toggle('no-ai', !!s && s.ai === 'none'); }

/* ---------------- Translate: round key next to the AI key, Gemini-style wash while the page morphs ---------------- */
const BinkxTranslate = (() => {
  const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const tt = (s) => (typeof t === 'function' ? t(s) : s);
  const API = 'https://translate.googleapis.com/translate_a/';
  const calls = {}; let seq = 0, lastErr = '';
  // native round trips (Android); Windows uses the webview + main process directly
  window.bxNativeDone = (d) => { const f = calls[d.cb]; if (f) { delete calls[d.cb]; f(d); } };
  const nat = () => window.BinkxNative;
  function evalPage(js, on) {
    if (window.bloom) { const tab = on || (typeof activeTab === 'function' && activeTab()); if (!tab || !tab.wv) return Promise.resolve(null); try { return tab.wv.executeJavaScript(js, false).catch(() => null); } catch (e) { return Promise.resolve(null); } }
    return new Promise((res) => { const cb = 'e' + (++seq); calls[cb] = (d) => { try { res(JSON.parse(d.result)); } catch (e) { res(null); } };
      nat().evalTab(on ? on.id : activeId, js, cb); setTimeout(() => calls[cb] && (delete calls[cb], res(null)), 15000); });
  }
  function post(url, body) {
    if (window.bloom) return window.bloom.httpPost(url, body).then((r) => r || '');
    return new Promise((res) => { const cb = 'h' + (++seq); calls[cb] = (d) => { if (!d.ok) lastErr = 'net ' + (d.code || d.body || '?'); res(d.ok ? d.body : ''); }; nat().httpPost(url, body, cb); setTimeout(() => calls[cb] && (delete calls[cb], res('')), 20000); });
  }
  const TL = (l) => (l === 'zh' ? 'zh-CN' : l);
  const form = (arr) => arr.map((s) => 'q=' + encodeURIComponent(s)).join('&');
  async function single(text, tl) {
    try { const j = JSON.parse(await post(`${API}single?client=gtx&sl=auto&tl=${TL(tl)}&dt=t`, form([text]))); return j[0].map((x) => x[0]).join(''); } catch (e) { return null; }
  }
  async function batch(texts, tl) {
    try {
      let j = JSON.parse(await post(`${API}t?client=gtx&sl=auto&tl=${TL(tl)}`, form(texts)));
      if (texts.length === 1) { let x = Array.isArray(j) ? j[0] : j; if (Array.isArray(x)) x = x[0]; return [x]; }
      const out = j.map((x) => (Array.isArray(x) ? x[0] : x));
      if (out.length === texts.length && out.every((x) => typeof x === 'string')) return out;
    } catch (e) {}
    const out = []; // fallback: one by one, a few at a time
    for (let i = 0; i < texts.length; i += 6) out.push(...(await Promise.all(texts.slice(i, i + 6).map((s) => single(s, tl)))));
    return out;
  }
  // ---- page side ----
  // painted once, then only slid and faded by the GPU: three soft wave sheets plus one tiny layer per pulsing icon.
  // The page's text is swapped while fully covered, so nothing reflows during the sweep.
  const PAGE_FX = `(()=>{if(document.getElementById('bx-tr-fx'))return;const L=!!window.__bxLight,W=innerWidth,H=innerHeight,mob=W<700,UM=(W+H)/Math.SQRT2,T1=1500,T2=2100,EZ='cubic-bezier(.46,.04,.5,.97)';
const mk=(p,css,t)=>{const e=document.createElement(t||'div');e.style.cssText='position:absolute;margin:0;padding:0;border:0;max-width:none;max-height:none;'+css;p.appendChild(e);return e;};
const fx=mk(document.documentElement,'');fx.id='bx-tr-fx';fx.style.cssText='position:fixed;left:0;top:0;width:'+W+'px;height:'+H+'px;overflow:hidden;pointer-events:none;z-index:2147483647;contain:strict';
const R=mk(fx,'left:'+W/2+'px;top:'+(-W/2)+'px;width:0;height:0;transform-origin:0 0;transform:rotate(45deg)');
const A=mob?26:36,F=mob?26:36,M=A*1.6+F*2.4,D=UM+2*M,q=mob?.34:.25;
const C=L?[['rgba(210,227,252,.62)','rgba(225,232,255,.62)'],['rgba(174,203,250,.8)','rgba(190,205,255,.8)'],['rgba(150,188,250,.95)','rgba(196,188,255,.95)']]
:[['rgba(138,180,248,.42)','rgba(160,170,255,.42)'],['rgba(66,133,244,.72)','rgba(100,120,245,.72)'],['rgba(26,110,228,.96)','rgba(112,98,238,.96)']];
const lam=mob?[430,350,520]:[640,520,760],sec=[7,5.5,9],lag=[0,90,190];
const sheets=C.map((c,i)=>{const l=lam[i],w=UM+l+80,h=D,cv=document.createElement('canvas');cv.width=Math.ceil(w*q);cv.height=Math.ceil(h*q);
const x=cv.getContext('2d');x.scale(q,q);const y=(X,o)=>A*Math.sin(X/l*6.2832+i*2.1+o)+A*.45*Math.sin(X/l*12.5664-i*1.3+o);
const g=x.createLinearGradient(0,0,w,h*.35);g.addColorStop(0,c[0]);g.addColorStop(.5,c[1]);g.addColorStop(1,c[0]);x.fillStyle=g;try{x.filter='blur('+(F*q).toFixed(1)+'px)';}catch(e){}
x.beginPath();x.moveTo(-90,M*.62+y(-90,0));for(let X=-90;X<=w+90;X+=10)x.lineTo(X,M*.62+y(X,0));for(let X=w+90;X>=-90;X-=10)x.lineTo(X,h-M*.62+y(X,1.6));x.closePath();x.fill();
const roll=mk(R,'left:'+(-40-l)+'px;top:'+(-M)+'px;width:'+w+'px;height:'+h+'px;will-change:transform');
roll.animate([{transform:'translateX(0)'},{transform:'translateX('+l+'px)'}],{duration:sec[i]*1000,iterations:Infinity,direction:i===1?'reverse':'normal'});
cv.style.cssText='position:absolute;left:0;top:0;margin:0;max-width:none;max-height:none;width:'+w+'px;height:'+h+'px;will-change:transform;transform:translateY('+(-D)+'px)';roll.appendChild(cv);
return cv;});
const g=mob?40:Math.max(56,Math.sqrt(W*H/340)),k=Math.min(2,(devicePixelRatio||1)*1.25),base=mob?17:20*g/56,IP=new Path2D('M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z');
const rows=[],lo=.14,hi=L?.74:.82,PD=900,SN='cubic-bezier(.37,0,.63,1)';
const st=(n)=>{const m=((n%2)+2)%2,e=.5-.5*Math.cos(m*Math.PI);return {opacity:lo+(hi-lo)*e,transform:'scale('+(.38+.62*e).toFixed(3)+')'};};
for(let r=0,y=g/2;y<H+g*.5;r++,y+=g)for(let X=(r%2?g:g/2);X<W+g*.5;X+=g){const z=base*(1.05+Math.random()*.6),b=Math.ceil(z*1.2),c=document.createElement('canvas');c.width=c.height=Math.ceil(b*k);
const x=c.getContext('2d');x.scale(k,k);x.fillStyle=x.strokeStyle=L?'#1a5fd0':'#fff';x.lineJoin='round';x.lineWidth=1.2;x.translate(b/2,b/2);x.scale(z/24,z/24);x.translate(-12,-12);x.fill(IP);x.stroke(IP);
c.style.cssText='position:absolute;margin:0;max-width:none;max-height:none;left:'+(X-b/2)+'px;top:'+(y-b/2)+'px;width:'+b+'px;height:'+b+'px;opacity:0;will-change:transform,opacity';fx.appendChild(c);
const u=((W-X)+y)/Math.SQRT2;rows.push([c,u,((20-u/g*.17+Math.random()*.35)%2+2)%2]);}
const bz=(t,a,b)=>3*(1-t)*(1-t)*t*a+3*(1-t)*t*t*b+t*t*t,when=(p)=>{let a=0,b=1;for(let i=0;i<18;i++){const m=(a+b)/2;bz(m,.04,.97)<p?a=m:b=m;}return bz((a+b)/2,.46,.5);};
const at=(u)=>when(Math.max(0,Math.min(1,(u+M)/D)));
let pulses=[],covered=false,want=null,left=false,gone=false;
const end=()=>{if(gone)return;gone=true;fx.remove();window.__bxFx=null;};
const leave=()=>{if(left||!covered||!want)return;left=true;const list=want;list.forEach((e)=>{e[0].nodeValue=e[1];});if(list.length)void document.documentElement.offsetHeight;
let ran=false;const roll=()=>{if(ran)return;ran=true;const last=sheets.length-1;
sheets.forEach((s,i)=>{const an=s.animate([{transform:'translateY(0)'},{transform:'translateY('+D+'px)'}],{duration:T2,delay:lag[last-i],easing:EZ,fill:'both'});if(!i)an.onfinish=end;});
rows.forEach(([c,u,f],i)=>{const d=Math.max(0,at(u)*T2-150),q=pulses[i],n=f+Math.max(0,(q.currentTime||0)+d-q.effect.getTiming().delay)/PD,o=st(n);
c.animate([o,{opacity:0,transform:'scale(.2)'}],{duration:320,delay:d,easing:'cubic-bezier(.4,0,.8,.6)',fill:'forwards'});});
setTimeout(end,T2+900);};requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(roll,40)));setTimeout(roll,400);};
let begun=false;const begin=()=>{if(begun)return;begun=true;
sheets.forEach((s,i)=>s.animate([{transform:'translateY('+(-D)+'px)'},{transform:'translateY(0)'}],{duration:T1,delay:lag[i],easing:EZ,fill:'both'}));
rows.forEach(([c,u,f],i)=>{const d=at(u)*T1+lag[2]+20;
c.animate([{opacity:0,transform:'scale(.1)'},st(f)],{duration:300,delay:d,easing:'cubic-bezier(.2,.7,.3,1)',fill:'both'});
pulses[i]=c.animate([st(0),st(1)],{duration:PD,delay:d+300,iterationStart:f,iterations:Infinity,direction:'alternate',easing:SN});});
setTimeout(()=>{covered=true;leave();},T1+lag[2]+60);};
requestAnimationFrame(()=>requestAnimationFrame(begin));setTimeout(begin,250);
window.__bxFx={in(){},out(list){want=list||[];leave();}};})()`;
  const COLLECT = `try{` + PAGE_FX + `}catch(e){};(()=>{try{const S=/^(SCRIPT|STYLE|NOSCRIPT|CODE|PRE|TEXTAREA|SVG|KBD|SAMP|SELECT|OPTION|IFRAME|CANVAS|MATH)$/;
const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode(n){const v=n.nodeValue;if(!v||v.trim().length<2||!/\\p{L}/u.test(v))return 2;
for(let p=n.parentElement;p&&p!==document.body;p=p.parentElement){if(S.test(p.tagName)||p.isContentEditable||p.id==='bx-tr-fx')return 2;}return 1;}});
const old=window.__bxT;if(old)old.nodes.forEach((n,i)=>{n.nodeValue=old.orig[i]});
const nodes=[];let n;while((n=w.nextNode())&&nodes.length<1500)nodes.push(n);
const vh=innerHeight,vis=(n)=>{const r=n.parentElement.getBoundingClientRect();return r.bottom>0&&r.top<vh&&r.width>0?1:0};
const k=nodes.map((n,i)=>[vis(n),i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).map(x=>nodes[x[1]]);
window.__bxT={nodes:k,orig:k.map(n=>n.nodeValue)};window.__bxFx&&__bxFx.in();
return JSON.stringify(k.map(n=>n.nodeValue.trim()));}catch(e){return '[]'}})()`;
  const APPLY = (tr, done) => `(()=>{try{const T=window.__bxT,F=window.__bxFx;if(!T)return 0;const tr=${JSON.stringify(tr)};
const W=innerWidth,H=innerHeight,go=${done ? 1 : 0},L=[];
tr.forEach((s,i)=>{const n=T.nodes[i];if(!n||typeof s!=='string')return;const o=T.orig[i],fin=o.match(/^\\s*/)[0]+s+o.match(/\\s*$/)[0];
if(n.nodeValue===fin)return;const el=n.parentElement,r=el&&el.getBoundingClientRect();
if(go&&F&&r&&r.bottom>0&&r.top<H){const x=r.left+r.width/2,y=r.top+r.height/2;L.push([n,fin,((W-x)+y)/Math.SQRT2,(x+y)/Math.SQRT2]);}else n.nodeValue=fin;});
if(go&&F)F.out(L);return 1;}catch(e){return 0}})()`;
  const RESTORE = `(()=>{try{const T=window.__bxT;if(!T)return 0;T.nodes.forEach((n,i)=>{n.nodeValue=T.orig[i]});window.__bxT=null;const fx=document.getElementById('bx-tr-fx');if(fx)fx.remove();window.__bxFx=null;return 1;}catch(e){return 0}})()`;
  const STOP_FX = `(()=>{try{if(window.__bxFx)__bxFx.out([]);}catch(e){}})()`;
  // ---- state per tab ----
  const state = {}; // tabId -> lang
  async function translate(lang) {
    const id = activeId; if (id == null) return;
    state[id] = lang; refreshKey();
    const light = !document.documentElement.classList.contains('dark');
    const hw = (ms) => { try { if (!window.bloom && nat() && nat().hapticWave && ST().haptics !== false) nat().hapticWave(ms); } catch (e) {} };
    const t0 = Date.now(); hw(1500); // wave washing in
    let raw = await evalPage('window.__bxLight=' + light + ';' + COLLECT); let texts = [];
    try { texts = typeof raw === 'string' ? JSON.parse(raw) : raw || []; } catch (e) {}
    if (raw == null) { toast(tt('Couldn’t reach this page') + ' (eval)'); delete state[id]; refreshKey(); return; }
    if (!texts.length) { evalPage(STOP_FX); toast(tt('Nothing to translate here')); delete state[id]; refreshKey(); return; }
    // first screenful lands in one go with the sweep; the rest follows quietly
    const chunks = []; let cur = [], len = 0;
    texts.forEach((s) => { if (cur.length >= 90 || len + s.length > 3500) { chunks.push(cur); cur = []; len = 0; } cur.push(s); len += s.length + 3; });
    if (cur.length) chunks.push(cur);
    let at = 0, first = true;
    for (const c of chunks) {
      if (state[id] !== lang || activeId !== id) return;
      lastErr = ''; const out = await batch(c, lang);
      if (first && !out.some((x) => typeof x === 'string')) { evalPage(STOP_FX); toast(tt('Translation failed') + (lastErr ? ' (' + lastErr + ')' : '')); delete state[id]; refreshKey(); return; }
      const full = Array(at).fill(null).concat(out);
      if (first) setTimeout(() => hw(2100), Math.max(0, 1500 - (Date.now() - t0))); // wave sweeping away
      await evalPage(APPLY(full, first)); first = false; at += c.length;
    }
  }
  async function original() { const id = activeId; delete state[id]; refreshKey(); await evalPage(RESTORE); }
  function toast(msg) {
    const d = document.createElement('div'); d.className = 'bxt-toast'; d.textContent = msg; document.body.appendChild(d);
    d.animate([{ opacity: 0, transform: 'translate(-50%,10px)' }, { opacity: 1, transform: 'translate(-50%,0)' }], { duration: 260, easing: 'cubic-bezier(.34,1.5,.64,1)' });
    setTimeout(() => d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).onfinish = () => d.remove(), 2200);
  }
  function refreshKey() { const on = activeId != null && !!state[activeId]; document.querySelectorAll('[data-act="translate"], #trBtn').forEach((b) => b.classList.toggle('on', on)); }
  // ---- picker ----
  function open() {
    if (document.querySelector('.bxt-sheet')) return;
    const st = typeof settings !== 'undefined' ? settings : {}, cur = state[activeId], pref = st.trLang || (navigator.language || 'en').slice(0, 2);
    const el = document.createElement('div'); el.className = 'bxt-sheet';
    el.innerHTML = `<div class="bxt-scrim"></div><div class="bxt-card"><div class="bxt-head"><span class="bxt-ic"><svg><use href="#i-translate"/></svg></span><b>${esc(tt('Translate this page'))}</b></div>
      <div class="bxt-grid">${LANGS.map(([c, n]) => `<button class="bxt-lang ${c === (cur || pref) ? 'sel' : ''}" data-l="${c}">${esc(n)}</button>`).join('')}</div>
      ${cur ? `<button class="bxt-orig">${esc(tt('Show original'))}</button>` : ''}${hostOf() ? `<button class="bxt-orig bxt-never">${esc(tt('Never translate'))} ${esc(hostOf())}</button>` : ''}</div>`;
    document.body.appendChild(el);
    if (!window.bloom && typeof showOverlay === 'function') showOverlay('translate');
    const card = el.querySelector('.bxt-card');
    card.animate([{ transform: 'translateY(40px) scale(.96)', opacity: 0 }, { transform: 'translateY(-4px)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 440, easing: 'cubic-bezier(.2,0,0,1)' });
    el.querySelector('.bxt-scrim').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    const close = () => { card.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-4px)', opacity: 1, offset: .25 }, { transform: 'translateY(40px) scale(.96)', opacity: 0 }], { duration: 320, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
      el.querySelector('.bxt-scrim').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = () => { el.remove(); if (!window.bloom && typeof hideOverlay === 'function') hideOverlay('translate'); }; };
    el.querySelector('.bxt-scrim').onclick = close;
    el.querySelectorAll('.bxt-lang').forEach((b) => b.onclick = () => { const l = b.dataset.l; if (typeof settings !== 'undefined') { settings.trLang = l; try { saveSettings(); } catch (e) {} } close(); translate(l); });
    const o = el.querySelector('.bxt-orig:not(.bxt-never)'); if (o) o.onclick = () => { close(); original(); };
    const nv = el.querySelector('.bxt-never'); if (nv) nv.onclick = () => { const st = ST(), h = hostOf(); st.trSites = (st.trSites || []).filter((x) => x !== h).concat(h); SAVE(); close(); if (state[activeId]) original(); toast(tt('Won’t translate') + ' ' + h); };
    return close;
  }
  const ST = () => (typeof settings !== 'undefined' ? settings : {});
  const SAVE = () => { try { saveSettings(); } catch (e) {} };
  const hostOf = () => { try { const t = activeTab(); return new URL(t.url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  function sync() { document.documentElement.classList.toggle('tr-off', !ST().trKey || !!ST().trAuto); }
  window.bxTrToggle = { get: () => !!ST().trKey && !ST().trAuto, set: (v) => { ST().trKey = !!v; if (v) ST().trAuto = false; SAVE(); sync(); } };
  setTimeout(sync, 0); document.addEventListener('DOMContentLoaded', sync);
  // auto-translate pages written in another language (Settings → Translation)
  async function auto(id) {
    const st = ST(); if (!st.trAuto || id !== activeId || state[id]) return;
    const host = hostOf(); if (!host || (st.trSites || []).includes(host)) return;
    let lang = await evalPage(`(()=>{try{return (document.documentElement.lang||'').slice(0,2).toLowerCase()}catch(e){return ''}})()`);
    lang = String(lang || ''); const target = st.trLang || 'en';
    if (!lang || lang === target || (st.trNever || []).includes(lang) || id !== activeId) return;
    translate(target);
  }
  function settingsCard(card) {
    const st = ST(); st.trNever = st.trNever || []; st.trSites = st.trSites || [];
    const c = document.createElement('div'); c.className = 'bxt-set';
    const sw = (key, label, sub) => `<button class="switch-row" data-k="${key}"><span><span class="sr-label">${esc(tt(label))}</span><span class="sr-sub">${esc(tt(sub))}</span></span><span class="switch ${st[key] ? 'on' : ''}"></span></button>`;
    const grid = (cls, sel) => LANGS.map(([cd, n]) => `<button class="lang-opt ${cls} ${sel(cd) ? 'sel' : ''}" data-l="${cd}">${esc(n)}</button>`).join('');
    const draw = () => {
      c.innerHTML = `${sw('trAuto', 'Translate automatically', 'Pages in other languages translate as they load, so the translate key isn’t needed')}
        ${st.trAuto ? '' : sw('trKey', 'Translate key', 'Show the round translate key next to the AI button')}
        <div class="sr-label bxs-h">${esc(tt('Translate pages into'))}</div><div class="lang-grid">${grid('bxs-to', (cd) => cd === (st.trLang || 'en'))}</div>
        <div class="sr-label bxs-h">${esc(tt('Languages you read'))}</div><div class="sr-sub bxs-s">${esc(tt('Never translate pages written in these'))}</div>
        <div class="lang-grid">${grid('bxs-nv', (cd) => st.trNever.includes(cd))}</div>
        <div class="sr-label bxs-h">${esc(tt('Never translate these sites'))}</div>
        <div class="bxs-sites">${st.trSites.length ? st.trSites.map((h) => `<span class="bxs-site">${esc(h)}<button data-rm="${esc(h)}" aria-label="Remove">✕</button></span>`).join('') : `<span class="sr-sub">${esc(tt('None yet. Add one from the translate menu.'))}</span>`}</div>`;
      c.querySelectorAll('[data-k]').forEach((r) => r.onclick = () => { const k = r.dataset.k; st[k] = !st[k]; if (k === 'trAuto' && st.trAuto) st.trKey = false; SAVE(); sync(); draw(); });
      c.querySelectorAll('.bxs-to').forEach((b) => b.onclick = () => { st.trLang = b.dataset.l; SAVE(); draw(); });
      c.querySelectorAll('.bxs-nv').forEach((b) => b.onclick = () => { const l = b.dataset.l, i = st.trNever.indexOf(l); i < 0 ? st.trNever.push(l) : st.trNever.splice(i, 1); SAVE(); draw(); });
      c.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { st.trSites = st.trSites.filter((h) => h !== b.dataset.rm); SAVE(); draw(); });
    };
    draw(); card.appendChild(c); return c;
  }
  // tap: translate straight into your language (English unless you picked another); tap again or hold for languages + original
  let held = false;
  function key() {
    if (held) { held = false; return; }
    if (activeId != null && state[activeId]) return open();
    const st = typeof settings !== 'undefined' ? settings : {};
    translate(st.trLang || 'en');
  }
  let holdT = 0;
  document.addEventListener('pointerdown', (e) => { const b = e.target.closest && e.target.closest('[data-act="translate"], #trBtn'); if (!b) return;
    clearTimeout(holdT); holdT = setTimeout(() => { held = true; open(); }, 450); }, true);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => document.addEventListener(ev, () => clearTimeout(holdT), true));
  setTimeout(() => { held = false; }, 0);
  function closeSheet() { const s = document.querySelector('.bxt-sheet .bxt-scrim'); if (s) { s.click(); return true; } return false; }
  return { evalPage, COLLECT, APPLY, key, auto, sync, settingsCard, open, closeSheet, translate, original, refreshKey, onNavigate: (id) => { delete state[id]; refreshKey(); } };
})();

/* Google sign-in: read the name / email / picture out of the ID token (lived in the old Binkx Link file) */
window.parseIdToken = (jwt) => {
  try {
    const s = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const p = JSON.parse(decodeURIComponent(escape(atob(s + '==='.slice((s.length + 3) % 4)))));
    return { sub: p.sub, email: p.email, name: p.name || p.email, picture: p.picture || '' };
  } catch (e) { return null; }
};

/* new settings labels in every language */
(() => {
  const L = ['es', 'fr', 'de', 'it', 'pt', 'zh', 'ar'];
  [['Account & profiles', 'Cuenta y perfiles', 'Compte et profils', 'Konto und Profile', 'Account e profili', 'Conta e perfis', '账号和个人资料', 'الحساب والملفات الشخصية'],
   ['Sign-in, name, who’s browsing', 'Inicio de sesión, nombre, quién navega', 'Connexion, nom, qui navigue', 'Anmeldung, Name, wer surft', 'Accesso, nome, chi naviga', 'Início de sessão, nome, quem navega', '登录、名称、使用者', 'تسجيل الدخول والاسم ومن يتصفح'],
   ['Look & feel', 'Apariencia', 'Apparence', 'Aussehen', 'Aspetto', 'Aparência', '外观', 'المظهر'],
   ['Colours, dark mode, animations', 'Colores, modo oscuro, animaciones', 'Couleurs, mode sombre, animations', 'Farben, Dunkelmodus, Animationen', 'Colori, modalità scura, animazioni', 'Cores, modo escuro, animações', '颜色、深色模式、动画', 'الألوان والوضع الداكن والحركات'],
   ['New tab & start-up', 'Nueva pestaña e inicio', 'Nouvel onglet et démarrage', 'Neuer Tab und Start', 'Nuova scheda e avvio', 'Nova aba e arranque', '新标签页和启动', 'علامة تبويب جديدة وبدء التشغيل'],
   ['Greeting, shortcuts, what opens first', 'Saludo, accesos directos, qué se abre primero', 'Accueil, raccourcis, premier écran', 'Begrüßung, Verknüpfungen, Startseite', 'Saluto, scorciatoie, cosa si apre prima', 'Saudação, atalhos, o que abre primeiro', '问候语、快捷方式、启动内容', 'الترحيب والاختصارات وما يفتح أولاً'],
   ['Search & AI', 'Búsqueda e IA', 'Recherche et IA', 'Suche und KI', 'Ricerca e IA', 'Pesquisa e IA', '搜索和 AI', 'البحث والذكاء الاصطناعي'],
   ['Search engine, suggestions, your AI', 'Buscador, sugerencias, tu IA', 'Moteur, suggestions, votre IA', 'Suchmaschine, Vorschläge, deine KI', 'Motore di ricerca, suggerimenti, la tua IA', 'Motor de busca, sugestões, a tua IA', '搜索引擎、建议、你的 AI', 'محرك البحث والاقتراحات والذكاء الاصطناعي'],
   ['Browsing', 'Navegación', 'Navigation', 'Surfen', 'Navigazione', 'Navegação', '浏览', 'التصفح'],
   ['Text size, ad blocking, downloads', 'Tamaño del texto, bloqueo de anuncios, descargas', 'Taille du texte, blocage des pubs, téléchargements', 'Textgröße, Werbeblocker, Downloads', 'Dimensione testo, blocco annunci, download', 'Tamanho do texto, bloqueio de anúncios, downloads', '文字大小、广告拦截、下载', 'حجم النص وحظر الإعلانات والتنزيلات'],
   ['Language & translation', 'Idioma y traducción', 'Langue et traduction', 'Sprache und Übersetzung', 'Lingua e traduzione', 'Idioma e tradução', '语言和翻译', 'اللغة والترجمة'],
   ['App language, translate pages', 'Idioma de la app, traducir páginas', 'Langue de l’appli, traduire les pages', 'App-Sprache, Seiten übersetzen', 'Lingua dell’app, traduci pagine', 'Idioma da app, traduzir páginas', '应用语言、翻译网页', 'لغة التطبيق وترجمة الصفحات'],
   ['Privacy & reset', 'Privacidad y restablecer', 'Confidentialité et réinitialisation', 'Datenschutz und Zurücksetzen', 'Privacy e ripristino', 'Privacidade e reposição', '隐私和重置', 'الخصوصية وإعادة الضبط'],
   ['Clear your data or start fresh', 'Borra tus datos o empieza de cero', 'Effacer vos données ou repartir à zéro', 'Daten löschen oder neu starten', 'Cancella i dati o ricomincia', 'Limpa os dados ou recomeça', '清除数据或重新开始', 'امسح بياناتك أو ابدأ من جديد'],
   ['About Binkx', 'Acerca de Binkx', 'À propos de Binkx', 'Über Binkx', 'Informazioni su Binkx', 'Sobre o Binkx', '关于 Binkx', 'حول Binkx'],
   ['Version, updates, legal', 'Versión, actualizaciones, legal', 'Version, mises à jour, mentions légales', 'Version, Updates, Rechtliches', 'Versione, aggiornamenti, note legali', 'Versão, atualizações, legal', '版本、更新、法律信息', 'الإصدار والتحديثات والقانونية'],
   ['Search settings', 'Buscar en ajustes', 'Rechercher dans les paramètres', 'Einstellungen durchsuchen', 'Cerca nelle impostazioni', 'Pesquisar definições', '搜索设置', 'البحث في الإعدادات'],
   ['Remix this site', 'Rediseñar este sitio', 'Remixer ce site', 'Diese Seite umgestalten', 'Remixa questo sito', 'Remisturar este site', '改造此网站', 'أعد تصميم هذا الموقع'],
   ['Tap anything on the page', 'Toca cualquier cosa de la página', 'Touchez un élément de la page', 'Tippe auf etwas auf der Seite', 'Tocca qualcosa nella pagina', 'Toca em algo na página', '点按页面上的任意内容', 'اضغط على أي شيء في الصفحة'],
   ['Make it yours', 'Hazlo tuyo', 'À votre goût', 'Mach es zu deinem', 'Rendilo tuo', 'Põe ao teu gosto', '随心打造', 'اجعله على ذوقك'],
   ['Whole page', 'Toda la página', 'Page entière', 'Ganze Seite', 'Tutta la pagina', 'Página toda', '整个页面', 'الصفحة كاملة'],
   ['Remove', 'Quitar', 'Retirer', 'Entfernen', 'Rimuovi', 'Remover', '移除', 'إزالة'],
   ['Colour', 'Color', 'Couleur', 'Farbe', 'Colore', 'Cor', '颜色', 'اللون'],
   ['Text', 'Texto', 'Texte', 'Text', 'Testo', 'Texto', '文字', 'النص'],
   ['Font', 'Fuente', 'Police', 'Schrift', 'Carattere', 'Letra', '字体', 'الخط'],
   ['Size', 'Tamaño', 'Taille', 'Größe', 'Misura', 'Tamanho', '大小', 'الحجم'],
   ['Rounder', 'Redondear', 'Arrondir', 'Runder', 'Arrotonda', 'Arredondar', '圆角', 'تدوير'],
   ['Bigger area', 'Zona mayor', 'Plus large', 'Größerer Bereich', 'Area più ampia', 'Área maior', '扩大范围', 'منطقة أكبر'],
   ['All like this', 'Todos iguales', 'Tous pareils', 'Alle davon', 'Tutti simili', 'Todos iguais', '所有同类', 'كل المشابه'],
   ['Undo', 'Deshacer', 'Annuler', 'Rückgängig', 'Annulla', 'Anular', '撤销', 'تراجع'],
   ['Start over', 'Empezar de nuevo', 'Recommencer', 'Neu anfangen', 'Ricomincia', 'Recomeçar', '重新开始', 'ابدأ من جديد'],
   ['Done', 'Listo', 'Terminé', 'Fertig', 'Fine', 'Concluído', '完成', 'تم'],
   ['Remix saved', 'Cambios guardados', 'Remix enregistré', 'Remix gespeichert', 'Remix salvato', 'Remix guardado', '改造已保存', 'تم حفظ التصميم'],
   ['Open a website first, then remix it', 'Abre primero un sitio web', 'Ouvrez d’abord un site', 'Öffne zuerst eine Website', 'Apri prima un sito', 'Abre primeiro um site', '请先打开一个网站', 'افتح موقعًا أولاً'],
   ['Remixes', 'Rediseños', 'Remix', 'Remixes', 'Remix', 'Remixes', '改造', 'التصاميم'],
   ['Sites you’ve changed. Switch one off to see the original.', 'Sitios que has cambiado. Desactiva uno para ver el original.', 'Sites modifiés. Désactivez-en un pour voir l’original.', 'Geänderte Seiten. Schalte eine aus, um das Original zu sehen.', 'Siti che hai modificato. Disattivane uno per vedere l’originale.', 'Sites que alteraste. Desliga um para ver o original.', '你改造过的网站。关闭即可查看原版。', 'المواقع التي غيّرتها. أوقف أحدها لرؤية الأصل.'],
   ['Living', 'Vivo', 'Vivant', 'Lebendig', 'Vivo', 'Vivo', '随站变色', 'حيّ'],
   ['Vibration', 'Vibración', 'Vibration', 'Vibration', 'Vibrazione', 'Vibração', '振动', 'الاهتزاز'],
   ['Little taps you can feel as you use Binkx', 'Pequeños toques al usar Binkx', 'De petites vibrations quand vous utilisez Binkx', 'Kleine spürbare Impulse beim Benutzen', 'Piccole vibrazioni mentre usi Binkx', 'Pequenos toques ao usar o Binkx', '使用 Binkx 时的轻微触感', 'نبضات خفيفة أثناء استخدام Binkx']
  ].forEach(([en, ...v]) => v.forEach((x, i) => { (DICT[L[i]] = DICT[L[i]] || {})[en] = x; }));
})();
