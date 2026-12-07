// Contact letter: a pixel-art envelope pops up, breaks its seal and opens, the
// letter slides out and settles in the middle of the screen. Opened from the mailbox.
// Envelope sprites: "Envelope" by Jordan Irwin (AntumDeluge), CC-BY 4.0, recoloured.
// Paper: "Paper-Textures (seamless)" by Leschge, CC0. Both from OpenGameArt.org.

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bare = url => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const BASE = import.meta.env?.BASE_URL ?? './';
const asset = name => `${BASE}letter/${name}`;

// stage size in CSS px; it is scaled down to fit small screens
const STAGE_W = 420, STAGE_H = 680;
// when each step of the opening starts (ms): pop in, break the seal, slide out, settle
const STEPS = [['p1', 30], ['p2', 650], ['p3', 1150], ['p4', 1900]];

export function createLetter(content, ghUrl, { reduced = false } = {}) {
  const rows = [
    content.email && { k: 'Email', v: content.email, href: `mailto:${content.email}` },
    content.linkedin && { k: 'LinkedIn', v: bare(content.linkedin), href: content.linkedin },
    { k: 'GitHub', v: bare(ghUrl), href: ghUrl },
    content.cv && { k: 'CV', v: 'Download my CV', href: content.cv },
    content.location && { k: 'Based in', v: content.location },
  ].filter(Boolean);
  const first = content.name.split(' ')[0];
  const sprite = (cls, file) => `<img class="env ${cls}" src="${asset(file)}" alt="" width="32" height="32" draggable="false">`;

  const root = document.createElement('div');
  root.className = 'mail';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'mail-title');
  root.innerHTML = `
    <div class="mail-backdrop"></div>
    <div class="mail-stage">
      ${sprite('env-back', 'envelope-opened.png')}
      <div class="mail-slot">
        <article class="letter" style="background-image: url('${asset('paper.webp')}')">
          <button type="button" class="mail-close" aria-label="Close the letter">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg>
          </button>
          <p class="letter-kicker"><span class="cube" aria-hidden="true"></span>Mail from the island</p>
          <h2 id="mail-title">Let's talk</h2>
          <p class="letter-intro">Thanks for visiting the island. Here is where you can reach me:</p>
          <ul class="letter-list">${rows.map(r => r.href
            ? `<li><a href="${esc(r.href)}"${r.href.startsWith('mailto:') ? '' : ' target="_blank" rel="noopener"'}><span class="k">${esc(r.k)}</span><span class="v">${esc(r.v)}</span><span class="arr" aria-hidden="true">↗</span></a></li>`
            : `<li><div class="row"><span class="k">${esc(r.k)}</span><span class="v">${esc(r.v)}</span></div></li>`).join('')}
          </ul>
          <footer class="letter-foot">
            <a class="letter-credit" href="https://opengameart.org/content/envelope" target="_blank" rel="noopener">Envelope art: AntumDeluge, CC-BY</a>
            <span class="letter-sign">— ${esc(first)}</span>
          </footer>
        </article>
      </div>
      ${sprite('env-front', 'envelope-front.png')}
      ${sprite('env-sealed', 'envelope-sealed.png')}
    </div>`;
  document.body.appendChild(root);

  const stage = root.querySelector('.mail-stage');
  const closeBtn = root.querySelector('.mail-close');
  const letter = root.querySelector('.letter');
  let timers = [], returnFocus = null, isOpen = false;
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const fit = () => {
    const s = Math.min(1, (innerWidth - 24) / STAGE_W, (innerHeight - 24) / STAGE_H);
    stage.style.setProperty('--s', s.toFixed(3));
  };

  function open() {
    if (isOpen) return;
    isOpen = true;
    clear();
    returnFocus = document.activeElement;
    root.className = 'mail' + (reduced ? ' instant' : '');
    root.hidden = false;
    fit();
    // centre the letter at the end, whatever its height (letter top sits at y=500 in the stage)
    stage.style.setProperty('--ly-end', `${Math.round((STAGE_H - letter.offsetHeight) / 2 - 500)}px`);
    if (reduced) root.classList.add('p1', 'p2', 'p3', 'p4');
    else {
      void root.offsetWidth;   // start the transitions from the closed state
      for (const [cls, at] of STEPS) timers.push(setTimeout(() => root.classList.add(cls), at));
    }
    closeBtn.focus({ preventScroll: true });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    clear();
    root.classList.add('closing');
    timers.push(setTimeout(() => {
      root.hidden = true;
      root.className = 'mail';
      returnFocus?.focus?.({ preventScroll: true });
    }, reduced ? 0 : 320));
  }

  closeBtn.onclick = close;
  root.querySelector('.mail-backdrop').onclick = close;
  addEventListener('resize', () => { if (isOpen) fit(); });
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    // keep keyboard focus inside the letter
    const items = [...root.querySelectorAll('.letter a, .letter button')];
    const i = items.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); items.at(-1).focus(); }
    else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
  });

  return { open, close, get isOpen() { return isOpen; } };
}
