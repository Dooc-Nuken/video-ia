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

// it = { id, kind, t0, t1, at: (wordIndex) => temps de sortie, ...options de config }
export function render(it) {
  const { id, kind, t0, t1 } = it;
  const d = t1 - t0;
  let html = '', js = '';
  const fade = `      tl.to("#${id}", { opacity: 1, duration: 0.15, ease: "power1.out" }, ${t0.toFixed(3)});\n      tl.to("#${id}", { opacity: 0, duration: 0.15, ease: "power1.in" }, ${(t1 - 0.15).toFixed(3)});\n`;
  if (kind === 'photo' || kind === 'vocal') {
    html = `<img class="ph" id="${id}-img" src="${it.src}" alt="" /><div class="shade"></div>`;
    js += `      tl.fromTo("#${id}-img", { scale: 1.0 }, { scale: 1.08, duration: ${d.toFixed(3)}, ease: "none", immediateRender: false }, ${t0.toFixed(3)});\n`;
    if (kind === 'vocal') {
      html += `<div class="bubble" id="${id}-b"><div class="play"></div>${wave(`${id}-w`, 22, 90)}<div class="meta"><span>0:30</span><span>17:00</span></div></div>`;
      js += `      tl.fromTo("#${id}-b", { opacity: 0, y: -30 }, { opacity: 1, y: 0, duration: 0.3, ease: "back.out(1.6)", immediateRender: false }, ${(t0 + 0.3).toFixed(3)});\n`;
      js += waveAnim(`${id}-w`, t0 + 0.5, d - 0.6);
    }
  } else if (kind === 'clip') {
    // Clip de la banque de dooc, muet, plein écran (proxy 1080x1920 fait par build.mjs depuis `clip`).
    // Options : start (s dans le clip), pos (object-position). Clip trop court pour le plan : ralenti (≥ 0,5).
    const ms = it.start ?? 0;
    const rate = Math.max(0.5, Math.min(1, (it.clipDur - ms) / d));
    html = `<video class="clip ph" id="${id}-v" src="${it.src}" muted playsinline data-start="${t0.toFixed(3)}" data-duration="${d.toFixed(3)}" data-media-start="${ms}" data-playback-rate="${+rate.toFixed(3)}" data-track-index="3"${it.pos ? ` style="object-position:${it.pos}"` : ''}></video>`;
    js += `      tl.fromTo("#${id}-v", { scale: 1.0 }, { scale: 1.06, duration: ${d.toFixed(3)}, ease: "none", immediateRender: false }, ${t0.toFixed(3)});\n`;
  } else if (kind === 'texte') {
    // Carte générique : kicker (petit, accent), big, mid (apparaît au mot steps[0] si donné). Reprendre les mots dits.
    html = `<div class="card" id="${id}-c">${it.kicker ? `<div class="kicker">${texte(it.kicker)}</div>` : ''}<div class="big">${texte(it.big)}</div>${it.mid ? `<div class="mid" id="${id}-m">${texte(it.mid)}</div>` : ''}</div>`;
    js += `      tl.fromTo("#${id}-c", { scale: 0.92 }, { scale: 1, duration: 0.3, ease: "back.out(1.6)", immediateRender: false }, ${t0.toFixed(3)});\n`;
    if (it.mid && it.steps) js += `      tl.fromTo("#${id}-m", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.25, ease: "power2.out", immediateRender: false }, ${Math.max(t0 + 0.2, it.at(it.steps[0]) - 0.05).toFixed(3)});\n`;
  } else if (kind === 'voix') {
    html = `<div class="card"><div class="kicker">Voix clonée par IA</div>${wave(`${id}-w`, 24, 220)}<div class="big">30 s de voix</div><div class="mid">5 minutes de travail</div></div>`;
    js += waveAnim(`${id}-w`, t0 + 0.1, d - 0.2);
  } else if (kind === 'noms') {
    const rows = ['Nom du client', 'Ton nom', 'Nom de la comptable'];
    html = `<div class="card"><div class="kicker">Dans le vocal</div>${rows.map((r, k) => `<div class="row" id="${id}-r${k}"><div class="chk"></div>${r}</div>`).join('')}</div>`;
    it.steps.forEach((w, k) => { js += `      tl.fromTo("#${id}-r${k}", { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.25, ease: "power2.out", immediateRender: false }, ${Math.max(t0 + 0.1, it.at(w) - 0.05).toFixed(3)});\n`; });
  } else if (kind === 'virement') {
    html = `<div class="card"><div class="chk" style="transform:scale(2);margin:30px 0"></div><div class="big" style="font-size:66px">Virement envoyé</div><div class="mid">Montant&nbsp;: ••••• €</div><div class="mid" style="color:#e5484d">Compte externe</div></div>`;
  } else if (kind === 'regle') {
    html = `<div class="card"><div class="kicker">Une seule règle</div><div class="box" id="${id}-a">Demandé à l'oral</div><div class="arrow" id="${id}-ar"></div><div class="box acc" id="${id}-c">Validé à l'écrit</div></div>`;
    js += `      tl.fromTo(["#${id}-ar", "#${id}-c"], { opacity: 0, y: -20 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.1, ease: "power2.out", immediateRender: false }, ${Math.max(t0 + 0.2, it.at(it.steps[0]) - 0.1).toFixed(3)});\n`;
  } else if (kind === 'appel') {
    const labels = ['Appel entrant', 'Tu raccroches', 'Tu rappelles'];
    html = `<div class="call"><div class="avatar"></div>${labels.map((l, k) => `<div class="state" id="${id}-s${k}">${l}</div>`).join('')}<div class="btns"><div class="btn red" id="${id}-red"></div><div class="btn green" id="${id}-green"></div></div></div>`;
    const ts = it.steps.map((w) => it.at(w) - 0.05);
    ts.forEach((t, k) => {
      js += `      tl.set("#${id}-s${k}", { opacity: 1 }, ${Math.max(t0, t).toFixed(3)});\n`;
      if (ts[k + 1]) js += `      tl.set("#${id}-s${k}", { opacity: 0 }, ${ts[k + 1].toFixed(3)});\n`;
    });
    js += `      tl.fromTo("#${id}-red", { scale: 1 }, { scale: 1.25, duration: 0.15, yoyo: true, repeat: 1, immediateRender: false }, ${ts[1].toFixed(3)});\n`;
    js += `      tl.fromTo("#${id}-green", { scale: 1 }, { scale: 1.25, duration: 0.15, yoyo: true, repeat: 1, immediateRender: false }, ${ts[2].toFixed(3)});\n`;
  }
  return {
    // un <video> timé ne doit pas être dans un élément timé (lint video_nested_in_timed_element) : enveloppe d'un clip non timée
    html: kind === 'clip'
      ? `        <div class="ill" id="${id}">${html}</div>`
      : `        <div class="clip ill" id="${id}" data-start="${t0.toFixed(3)}" data-duration="${d.toFixed(3)}" data-track-index="2">${html}</div>`,
    js: fade + js,
  };
}
