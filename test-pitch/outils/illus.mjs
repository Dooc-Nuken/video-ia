// Éléments d'illustration (charte neutre : fond #0d0d0f, blanc, accent #ffd43b, Montserrat / Inter).
// Chaque gabarit rend le HTML d'un plan plein écran et le GSAP qui l'anime, en temps absolus.
// Zone utile : y 260 → 1300 (au-dessus des sous-titres, sous le haut masqué par l'interface).
export const CSS = `
      #illus { position: absolute; inset: 0; pointer-events: none; }
      .ill { position: absolute; inset: 0; overflow: hidden; background: #0d0d0f; opacity: 0; }
      .ill video.ph, .ill img.ph { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .ill .shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.55) 70%, rgba(0,0,0,0.8) 100%); }
      .ill .card { position: absolute; left: 90px; right: 150px; top: 330px; height: 880px; border-radius: 48px; background: #17171b;
                   border: 3px solid #2a2a30; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 44px;
                   font-family: "Inter", sans-serif; color: #fff; }
      .ill .kicker { font-family: "Montserrat", sans-serif; font-weight: 900; font-size: 44px; letter-spacing: 6px; color: #ffd43b; text-transform: uppercase; }
      .ill .big { font-family: "Montserrat", sans-serif; font-weight: 900; font-size: 96px; line-height: 1.02; text-transform: uppercase; text-align: center; }
      .ill .mid { font-family: "Inter", sans-serif; font-weight: 700; font-size: 52px; text-align: center; color: #e8e8ea; }
      .ill .wave { display: flex; align-items: center; gap: 12px; height: 220px; }
      .ill .wave i { display: block; width: 16px; border-radius: 8px; background: #ffd43b; }
      .ill .row { display: flex; align-items: center; gap: 30px; width: 640px; font-weight: 700; font-size: 54px; opacity: 0; }
      .ill .chk { width: 72px; height: 72px; border-radius: 50%; background: #2fbf71; position: relative; flex: none; }
      .ill .chk::after { content: ""; position: absolute; left: 24px; top: 12px; width: 18px; height: 36px; border: solid #fff; border-width: 0 9px 9px 0; transform: rotate(45deg); }
      .ill .box { padding: 34px 50px; border-radius: 28px; border: 4px solid #fff; font-family: "Montserrat", sans-serif; font-weight: 900; font-size: 64px; text-transform: uppercase; text-align: center; }
      .ill .box.acc { border-color: #ffd43b; color: #ffd43b; }
      .ill .arrow { width: 0; height: 0; border-left: 40px solid transparent; border-right: 40px solid transparent; border-top: 56px solid #fff; }
      .ill .bubble { position: absolute; left: 110px; right: 170px; top: 300px; height: 190px; border-radius: 40px; background: #1f2c33; display: flex; align-items: center; gap: 28px; padding: 0 40px;
                     box-shadow: 0 20px 60px rgba(0,0,0,0.5); font-family: "Inter", sans-serif; color: #fff; opacity: 0; }
      .ill .play { width: 0; height: 0; border-top: 32px solid transparent; border-bottom: 32px solid transparent; border-left: 50px solid #fff; flex: none; }
      .ill .bubble .wave { height: 90px; gap: 7px; flex: 1; }
      .ill .bubble .wave i { width: 9px; background: #8fd3ff; }
      .ill .bubble .meta { display: flex; flex-direction: column; align-items: flex-end; font-size: 34px; font-weight: 700; color: #b9c3c8; }
      .ill .call { position: absolute; left: 150px; right: 210px; top: 300px; height: 960px; border-radius: 70px; background: linear-gradient(180deg, #1b2a3a, #0d0d0f);
                   border: 4px solid #33333a; display: flex; flex-direction: column; align-items: center; padding-top: 120px; gap: 40px; font-family: "Inter", sans-serif; color: #fff; }
      .ill .avatar { width: 220px; height: 220px; border-radius: 50%; background: #3a4a5a; position: relative; }
      .ill .avatar::before { content: ""; position: absolute; left: 70px; top: 40px; width: 80px; height: 80px; border-radius: 50%; background: #8a9aaa; }
      .ill .avatar::after { content: ""; position: absolute; left: 40px; top: 135px; width: 140px; height: 70px; border-radius: 70px 70px 0 0; background: #8a9aaa; }
      .ill .state { position: absolute; top: 470px; left: 0; right: 0; text-align: center; font-family: "Montserrat", sans-serif; font-weight: 900; font-size: 60px; text-transform: uppercase; opacity: 0; }
      .ill .btns { position: absolute; bottom: 110px; left: 0; right: 0; display: flex; justify-content: space-around; }
      .ill .btn { width: 170px; height: 170px; border-radius: 50%; }
      .ill .btn.red { background: #e5484d; } .ill .btn.green { background: #2fbf71; }
`;

const WAVE = [0.3, 0.55, 0.8, 0.45, 0.95, 0.6, 0.35, 0.7, 1, 0.5, 0.75, 0.4, 0.9, 0.65, 0.3, 0.85, 0.55, 0.7, 0.4, 0.95, 0.6, 0.35, 0.8, 0.5];
const wave = (id, n, h) => `<div class="wave" id="${id}">${WAVE.slice(0, n).map((v) => `<i style="height:${Math.round(v * h)}px"></i>`).join('')}</div>`;
const waveAnim = (id, t0, dur) => `      tl.fromTo("#${id} i", { scaleY: 0.25 }, { scaleY: 1, duration: 0.22, ease: "sine.inOut", stagger: { each: 0.03, repeat: ${Math.max(1, Math.floor(dur / 0.25))}, yoyo: true }, immediateRender: false }, ${t0.toFixed(3)});\n`;

// Texte d'une carte : échappé (pas de balisage venu de config.json). Seul le saut de ligne passe : `<br>` ou un retour à la ligne.
const texte = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  .replace(/&lt;br\s*\/?&gt;|\r?\n/gi, '<br>');

const s3 = (t) => t.toFixed(3);
// Arrivée d'un élément : de `de` à `vers` au temps t, sans toucher à l'image avant t
const arrive = (cible, de, vers, t) => `      tl.fromTo(${cible}, ${de}, { ${vers}, immediateRender: false }, ${s3(t)});\n`;
const zoomLent = (cible, echelle, t0, d) => arrive(cible, '{ scale: 1.0 }', `scale: ${echelle}, duration: ${s3(d)}, ease: "none"`, t0);

// Un gabarit par type : nouveau type = nouvelle entrée ici.
const GABARITS = {
  photo: ({ id, src, t0, d }) => ({ html: `<img class="ph" id="${id}-img" src="${src}" alt="" /><div class="shade"></div>`, js: zoomLent(`"#${id}-img"`, 1.08, t0, d) }),
  vocal: (it) => {
    const { id, t0, d } = it, fond = GABARITS.photo(it);
    return { html: `${fond.html}<div class="bubble" id="${id}-b"><div class="play"></div>${wave(`${id}-w`, 22, 90)}<div class="meta"><span>0:30</span><span>17:00</span></div></div>`, js: fond.js + arrive(`"#${id}-b"`, '{ opacity: 0, y: -30 }', 'opacity: 1, y: 0, duration: 0.3, ease: "back.out(1.6)"', t0 + 0.3) + waveAnim(`${id}-w`, t0 + 0.5, d - 0.6) };
  },
  // Clip de la banque de dooc, muet, plein écran (proxy 1080x1920 fait par build.mjs depuis `clip`).
  // Options : start (s dans le clip), pos (object-position). Clip trop court pour le plan : ralenti (≥ 0,5).
  clip: ({ id, src, pos, clipDur, start, t0, d }) => {
    const ms = start ?? 0, rate = Math.max(0.5, Math.min(1, (clipDur - ms) / d));
    return { html: `<video class="clip ph" id="${id}-v" src="${src}" muted playsinline data-start="${s3(t0)}" data-duration="${s3(d)}" data-media-start="${ms}" data-playback-rate="${+s3(rate)}" data-track-index="3"${pos ? ` style="object-position:${pos}"` : ''}></video>`, js: zoomLent(`"#${id}-v"`, 1.06, t0, d) };
  },
  // Carte générique : kicker (petit, accent), big, mid (apparaît au mot steps[0] si donné). Reprendre les mots dits.
  texte: ({ id, kicker, big, mid, steps, at, t0 }) => {
    let js = arrive(`"#${id}-c"`, '{ scale: 0.92 }', 'scale: 1, duration: 0.3, ease: "back.out(1.6)"', t0);
    if (mid && steps) js += arrive(`"#${id}-m"`, '{ opacity: 0, y: 20 }', 'opacity: 1, y: 0, duration: 0.25, ease: "power2.out"', Math.max(t0 + 0.2, at(steps[0]) - 0.05));
    return { html: `<div class="card" id="${id}-c">${kicker ? `<div class="kicker">${texte(kicker)}</div>` : ''}<div class="big">${texte(big)}</div>${mid ? `<div class="mid" id="${id}-m">${texte(mid)}</div>` : ''}</div>`, js };
  },
  voix: ({ id, t0, d }) => ({ html: `<div class="card"><div class="kicker">Voix clonée par IA</div>${wave(`${id}-w`, 24, 220)}<div class="big">30 s de voix</div><div class="mid">5 minutes de travail</div></div>`, js: waveAnim(`${id}-w`, t0 + 0.1, d - 0.2) }),
  noms: ({ id, steps, at, t0 }) => {
    const rows = ['Nom du client', 'Ton nom', 'Nom de la comptable'];
    return { html: `<div class="card"><div class="kicker">Dans le vocal</div>${rows.map((r, k) => `<div class="row" id="${id}-r${k}"><div class="chk"></div>${r}</div>`).join('')}</div>`, js: steps.map((w, k) => arrive(`"#${id}-r${k}"`, '{ opacity: 0, x: -30 }', 'opacity: 1, x: 0, duration: 0.25, ease: "power2.out"', Math.max(t0 + 0.1, at(w) - 0.05))).join('') };
  },
  virement: () => ({ html: `<div class="card"><div class="chk" style="transform:scale(2);margin:30px 0"></div><div class="big" style="font-size:66px">Virement envoyé</div><div class="mid">Montant&nbsp;: ••••• €</div><div class="mid" style="color:#e5484d">Compte externe</div></div>`, js: '' }),
  regle: ({ id, steps, at, t0 }) => ({ html: `<div class="card"><div class="kicker">Une seule règle</div><div class="box" id="${id}-a">Demandé à l'oral</div><div class="arrow" id="${id}-ar"></div><div class="box acc" id="${id}-c">Validé à l'écrit</div></div>`, js: arrive(`["#${id}-ar", "#${id}-c"]`, '{ opacity: 0, y: -20 }', 'opacity: 1, y: 0, duration: 0.3, stagger: 0.1, ease: "power2.out"', Math.max(t0 + 0.2, at(steps[0]) - 0.1)) }),
  appel: ({ id, steps, at, t0 }) => {
    const labels = ['Appel entrant', 'Tu raccroches', 'Tu rappelles'], ts = steps.map((w) => at(w) - 0.05);
    let js = '';
    ts.forEach((t, k) => { js += `      tl.set("#${id}-s${k}", { opacity: 1 }, ${s3(Math.max(t0, t))});\n`; if (ts[k + 1]) js += `      tl.set("#${id}-s${k}", { opacity: 0 }, ${s3(ts[k + 1])});\n`; });
    js += `      tl.fromTo("#${id}-red", { scale: 1 }, { scale: 1.25, duration: 0.15, yoyo: true, repeat: 1, immediateRender: false }, ${s3(ts[1])});\n`;
    js += `      tl.fromTo("#${id}-green", { scale: 1 }, { scale: 1.25, duration: 0.15, yoyo: true, repeat: 1, immediateRender: false }, ${s3(ts[2])});\n`;
    return { html: `<div class="call"><div class="avatar"></div>${labels.map((l, k) => `<div class="state" id="${id}-s${k}">${l}</div>`).join('')}<div class="btns"><div class="btn red" id="${id}-red"></div><div class="btn green" id="${id}-green"></div></div></div>`, js };
  },
};

// Types acceptés dans config.illus (build.mjs refuse les autres avant de commencer)
export const TYPES = Object.keys(GABARITS);

// it = { id, kind, t0, t1, at: (wordIndex) => temps de sortie, ...options de config }
export function render(it) {
  const { id, kind, t0, t1 } = it;
  const gabarit = Object.hasOwn(GABARITS, kind) ? GABARITS[kind] : null;
  if (!gabarit) throw new Error(`Type d'illustration inconnu « ${kind} ». Types possibles : ${TYPES.join(', ')}`);
  const d = t1 - t0;
  const { html, js } = gabarit({ ...it, d });
  const fade = `      tl.to("#${id}", { opacity: 1, duration: 0.15, ease: "power1.out" }, ${s3(t0)});\n      tl.to("#${id}", { opacity: 0, duration: 0.15, ease: "power1.in" }, ${s3(t1 - 0.15)});\n`;
  return {
    // un <video> timé ne doit pas être dans un élément timé (lint video_nested_in_timed_element) : enveloppe d'un clip non timée
    html: kind === 'clip'
      ? `        <div class="ill" id="${id}">${html}</div>`
      : `        <div class="clip ill" id="${id}" data-start="${t0.toFixed(3)}" data-duration="${d.toFixed(3)}" data-track-index="2">${html}</div>`,
    js: fade + js,
  };
}
