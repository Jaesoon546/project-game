/* 꿀꺽탑 그림: 아이콘, 탑, 세포 */
const Art = (() => {
  const INK = '#17323a', SUN = '#ffd23f', CREAM = '#fff6e0', BRICK = '#c9502f', BRICK2 = '#a63c20', RED = '#ff5238';
  // 층마다 물 색이 바뀐다
  const FLOOR = ['#1fae9f', '#1a9fb0', '#1f8cc0', '#2f74c4', '#4a62c0', '#6656b8', '#8049a6', '#94418c', '#5f3a86', '#33305f'];

  const P = {
    magnet: '<path d="M5 4v8a7 7 0 0 0 14 0V4h-5v8a2 2 0 0 1-4 0V4z" fill="#ff5238"/><path d="M5 4h5v4H5zM14 4h5v4h-5z" fill="#fff"/>',
    split: '<circle cx="9" cy="10" r="7" fill="#ffd23f"/><circle cx="18" cy="17" r="4.5" fill="#ffd23f"/><circle cx="18" cy="17" r="1.4" fill="#17323a"/><circle cx="9" cy="10" r="2.2" fill="#17323a"/>',
    toxin: '<path d="M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z" fill="#8ac926"/><circle cx="9.7" cy="14.5" r="1.7" fill="#17323a"/><circle cx="14.3" cy="14.5" r="1.7" fill="#17323a"/><path d="M10 19h4" stroke="#17323a" stroke-width="1.6"/>',
    dash: '<path d="M10 5l8 7-8 7v-4H7v-6h3z" fill="#ff8a1f"/><path d="M2 8h4M1 12h4M2 16h4" stroke="#ff8a1f" stroke-width="2"/>',
    regen: '<path d="M12 21C4 15 2 11 3 7.500A5 5 0 0 1 12 6a5 5 0 0 1 9 1.500c1 3.500-1 7.500-9 13.500z" fill="#ff6f91"/><path d="M12 8.500v7M8.500 12h7" stroke="#fff" stroke-width="2.400"/>',
    para: '<circle cx="16" cy="8" r="6" fill="#b0413e"/><path d="M12 12c-3 1-2 4-5 4s-2 4-5 4" fill="none" stroke="#b0413e" stroke-width="3" stroke-linecap="round"/><circle cx="17.500" cy="7" r="1.700" fill="#fff"/>',
    hole: '<ellipse cx="12" cy="12" rx="11" ry="5" fill="none" stroke="#ff8a1f" stroke-width="2.400" transform="rotate(-20 12 12)"/><circle cx="12" cy="12" r="5.500" fill="#17323a"/>',
    orbit: '<circle cx="12" cy="12" r="5" fill="#ffd23f"/><circle cx="12" cy="12" r="9.500" fill="none" stroke="#1f8cc0" stroke-width="1.500"/><circle cx="3.500" cy="8" r="2.600" fill="#ff5238"/><circle cx="20" cy="7" r="2.600" fill="#ff5238"/><circle cx="12" cy="21" r="2.600" fill="#ff5238"/>',
    plague: '<circle cx="12" cy="12" r="6" fill="#8ac926"/><path d="M12 1.500v5M12 17.500v5M1.500 12h5M17.500 12h5M4.600 4.600l3.500 3.500M15.900 15.900l3.500 3.500M19.400 4.600l-3.500 3.500M8.100 15.900l-3.500 3.500" stroke="#5d9210" stroke-width="2.200" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="#17323a"/>',
    vamp: '<path d="M2 6c4 0 6 2 10 2s6-2 10-2c0 8-4 12-10 12S2 14 2 6z" fill="#b0213a"/><path d="M7 10l2 6 2-5zM17 10l-2 6-2-5z" fill="#fff"/>',
    grav: '<circle cx="12" cy="12" r="4.500" fill="#17323a"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5" stroke="#ff5238" stroke-width="2.400"/><path d="M9 4l3 3 3-3M9 20l3-3 3 3M4 9l3 3-3 3M20 9l-3 3 3 3" fill="none" stroke="#ff5238" stroke-width="2"/>',
    charm: '<g fill="#2e9e4f"><circle cx="8" cy="8" r="4.300"/><circle cx="16" cy="8" r="4.300"/><circle cx="8" cy="15" r="4.300"/><circle cx="16" cy="15" r="4.300"/></g><path d="M12 12c0 5 1 8 3 10" stroke="#1d6b34" stroke-width="2" fill="none"/>',
    eye: '<path d="M1.500 12C5 6 8.500 4 12 4s7 2 10.500 8C19 18 15.500 20 12 20S5 18 1.500 12z" fill="#fff" stroke="#17323a" stroke-width="1.500"/><circle cx="12" cy="12" r="4.800" fill="#8049a6"/><circle cx="12" cy="12" r="2" fill="#17323a"/>',
    shield: '<path d="M12 2l9 3v7c0 5-4 8.500-9 10.500C7 20.500 3 17 3 12V5z" fill="#2f74c4"/><path d="M12 2l9 3v7c0 5-4 8.500-9 10.500z" fill="#235a9c"/><path d="M7.500 12l3 3 6-6.500" fill="none" stroke="#fff" stroke-width="2.400"/>',
    star: '<path d="M12 1.500l3.200 6.800 7.300.9-5.400 5 1.500 7.300L12 17.900l-6.600 3.600 1.500-7.300-5.400-5 7.300-.9z" fill="#ffb81f"/><circle cx="12" cy="12" r="2.600" fill="#8049a6"/>',
    angel: '<ellipse cx="12" cy="4" rx="5" ry="1.800" fill="none" stroke="#ffb81f" stroke-width="1.800"/><path d="M12 8l5 2v4c0 3-2 5-5 6.500C9 19 7 17 7 14v-4z" fill="#2f74c4"/><path d="M6 10C2 8 1 10 1 12c0 3 3 5 5.500 5zM18 10c4-2 5 0 5 2 0 3-3 5-5.500 5z" fill="#fff" stroke="#17323a" stroke-width="1"/>',
    glass: '<path d="M5 2h14v3H5zM5 19h14v3H5z" fill="#a63c20"/><path d="M7 5h10c0 4-4 5-4 7s4 3 4 7H7c0-4 4-5 4-7S7 9 7 5z" fill="#d9f2f2"/><path d="M9 7h6l-3 3.500zM8 19c0-2 2-3 4-3s4 1 4 3z" fill="#ffb81f"/>',
    skull: '<path d="M12 2a9 8.500 0 0 0-9 8.500c0 3 1.500 5 3.500 6V20h11v-3.500c2-1 3.500-3 3.500-6A9 8.500 0 0 0 12 2z" fill="#f4ead2" stroke="#17323a" stroke-width="1.300"/><circle cx="8.300" cy="11" r="2.400" fill="#8049a6"/><circle cx="15.700" cy="11" r="2.400" fill="#8049a6"/><path d="M10 17v3M14 17v3" stroke="#17323a" stroke-width="1.300"/>',
    door: '<path d="M4 22V10a8 8 0 0 1 16 0v12z" fill="#8a4b22"/><path d="M12 2a8 8 0 0 1 8 8v12h-8z" fill="#6d3816"/><circle cx="16.500" cy="13.500" r="1.500" fill="#ffd23f"/>',
    calm: '<path d="M2 9c3-3 5-3 7 0s5 3 7 0 4-3 6 0M2 16c3-3 5-3 7 0s5 3 7 0 4-3 6 0" fill="none" stroke="#1f8cc0" stroke-width="2.400"/>',
    trap: '<path d="M2 20L6 6l4 14zM8.500 20L12 3l3.500 17zM14 20l4-14 4 14z" fill="#7d8b91"/><path d="M1 20h22v2H1z" fill="#17323a"/>',
    fog: '<path d="M5 14a4 4 0 0 1 1-8 6 6 0 0 1 11 1 4 4 0 0 1 2 7z" fill="#b8c9cf"/><path d="M4 18h12M8 21h12" stroke="#b8c9cf" stroke-width="2"/>',
    spirit: '<path d="M12 2c5 0 7 4 7 8v11l-3.500-2.500L12 21l-3.500-2.500L5 21V10c0-4 2-8 7-8z" fill="#bff0e4" stroke="#17323a" stroke-width="1.200"/><circle cx="9.500" cy="10" r="1.400" fill="#17323a"/><circle cx="14.500" cy="10" r="1.400" fill="#17323a"/>',
    gold: '<circle cx="12" cy="12" r="10" fill="#ffb81f"/><circle cx="12" cy="12" r="7" fill="#ffd96b"/><path d="M15 9.500a4 4 0 1 0 0 5h-2.500" fill="none" stroke="#a86400" stroke-width="2"/>',
  };
  const icon = (k, s = 32) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true">${P[k] || ''}</svg>`;

  // SVG 주인공. 몸속에 보물이 비친다.
  const hero = (x, y, r, mood = 'happy', coins = 3) => {
    const c = [[-.45, .42], [.02, .6], [.44, .4], [-.18, .3], [.24, .72], [.6, .1]].slice(0, coins).map(([a, b]) => `<circle cx="${a * r}" cy="${b * r}" r="${r * .17}" fill="#ff9d0a" stroke="#fff3c0" stroke-width="${r * .04}"/>`).join('');
    const eye = mood === 'dead' ? `<path d="M${-.5 * r} ${-.3 * r}l${.26 * r} ${.26 * r}m0 ${-.26 * r}l${-.26 * r} ${.26 * r}M${.24 * r} ${-.3 * r}l${.26 * r} ${.26 * r}m0 ${-.26 * r}l${-.26 * r} ${.26 * r}" stroke="${INK}" stroke-width="${r * .08}"/>`
      : [-.34, .34].map(a => `<circle cx="${a * r}" cy="${-.14 * r}" r="${r * .2}" fill="#fff"/><circle cx="${(a + .05) * r}" cy="${-.16 * r}" r="${r * .11}" fill="${INK}"/>`).join('');
    const mouth = mood === 'dead' ? `<path d="M${-.18 * r} ${.24 * r}q${.18 * r} ${-.16 * r} ${.36 * r} 0" fill="none" stroke="${INK}" stroke-width="${r * .07}"/>` : `<path d="M${-.2 * r} ${.1 * r}q${.2 * r} ${.32 * r} ${.4 * r} 0z" fill="#b0213a"/>`;
    return `<g transform="translate(${x} ${y})"><path d="M0 ${-r}C${.66 * r} ${-r} ${1.04 * r} ${-.5 * r} ${r} ${.08 * r}S${.6 * r} ${r} 0 ${.98 * r}S${-1.02 * r} ${.66 * r} ${-r} ${.04 * r}S${-.6 * r} ${-r} 0 ${-r}z" fill="${SUN}" stroke="${INK}" stroke-width="${r * .07}"/><path d="M${-.72 * r} ${-.42 * r}q${.2 * r} ${-.34 * r} ${.5 * r} ${-.4 * r}" stroke="#fff" stroke-width="${r * .12}" stroke-linecap="round" fill="none"/>${c}${eye}${mouth}
      <g transform="translate(0 ${-.86 * r}) rotate(-8)"><ellipse rx="${.78 * r}" ry="${.17 * r}" fill="#8a4b22" stroke="${INK}" stroke-width="${r * .05}"/><path d="M${-.44 * r} 0q0 ${-.6 * r} ${.44 * r} ${-.52 * r}T${.44 * r} 0z" fill="#a9622f" stroke="${INK}" stroke-width="${r * .05}"/><path d="M${-.44 * r} ${-.02 * r}q${.44 * r} ${.14 * r} ${.88 * r} 0v${-.13 * r}q${-.44 * r} ${.14 * r} ${-.88 * r} 0z" fill="${RED}"/></g></g>`;
  };
  const foe = (x, y, r, c = RED) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${c}" stroke="${INK}" stroke-width="${r * .08}"/><path d="M${-.6 * r} ${-.5 * r}l${.42 * r} ${.2 * r}M${.6 * r} ${-.5 * r}l${-.42 * r} ${.2 * r}" stroke="${INK}" stroke-width="${r * .11}"/><circle cx="${-.32 * r}" cy="${-.12 * r}" r="${r * .15}" fill="#fff"/><circle cx="${.32 * r}" cy="${-.12 * r}" r="${r * .15}" fill="#fff"/><circle cx="${-.29 * r}" cy="${-.1 * r}" r="${r * .07}" fill="${INK}"/><circle cx="${.29 * r}" cy="${-.1 * r}" r="${r * .07}" fill="${INK}"/><path d="M${-.45 * r} ${.24 * r}h${.9 * r}l${-.15 * r} ${.24 * r}l${-.15 * r} ${-.2 * r}l${-.15 * r} ${.24 * r}l${-.15 * r} ${-.24 * r}l${-.15 * r} ${.2 * r}z" fill="#fff" stroke="${INK}" stroke-width="${r * .04}"/></g>`;
  const cloud = (x, y, s, o = 1) => `<path transform="translate(${x} ${y}) scale(${s})" opacity="${o}" d="M0 20a14 14 0 0 1 6-26 20 20 0 0 1 37-5 16 16 0 0 1 26 12 10 10 0 0 1 1 19z" fill="#fff"/>`;
  const bricks = (x, y, w, h) => { let s = ''; for (let j = 0; j * 11 < h - 6; j++) for (let i = 0; i < 3; i++) { const bx = x + ((i * 97 + j * 53) % Math.max(20, w - 26)); s += `<rect x="${bx}" y="${y + 5 + j * 11}" width="20" height="6" rx="1.500" fill="${BRICK2}" opacity=".55"/>`; } return s; };

  // 시작 화면의 탑
  const poster = () => {
    const h = 33; let t = '';
    for (let i = 9; i >= 0; i--) {
      const w = 170 - i * 5, y = 400 - (i + 1) * h, x = 232 - w / 2;
      t += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${BRICK}"/>${bricks(x + 3, y, w, h)}<rect x="${x + w * .72}" y="${y}" width="${w * .28}" height="${h}" fill="#7a2712" opacity=".28"/><rect x="${x - 4}" y="${y + h - 4}" width="${w + 8}" height="5" rx="2" fill="#f0b27a"/>`;
      for (const k of i % 2 ? [.5] : [.27, .73]) t += `<circle cx="${x + w * k}" cy="${y + 14}" r="10.500" fill="#f0b27a"/><circle cx="${x + w * k}" cy="${y + 14}" r="8" fill="${FLOOR[i]}"/><path d="M${x + w * k - 5} ${y + 11}q3-4 7-4" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>`;
    }
    const top = 400 - 10 * h;
    return `<svg viewBox="0 0 390 400" role="img" aria-label="보물이 가득한 벽돌 탑과 모자를 쓴 노란 세포">
      <circle cx="78" cy="96" r="42" fill="#fff" opacity=".22"/>${cloud(18, 120, 1.05, .95)}${cloud(312, 172, .95, .9)}${cloud(300, 40, .7, .6)}
      <path d="M0 400V352q60-34 130-14t130 4 130-18v76z" fill="#0f7f76"/>
      <g><path d="M180 ${top}l52-52 52 52z" fill="#ffb81f"/><path d="M232 ${top - 52}l52 52h-34z" fill="#e08d00"/><path d="M232 ${top - 52}v-14" stroke="${INK}" stroke-width="3"/><path d="M232 ${top - 66}l26 6-26 8z" fill="${RED}"/></g>${t}
      <path d="M0 400V380q80-20 170-6t220-8v34z" fill="#0b6a62"/>${foe(340, 336, 30)}${hero(92, 318, 66, 'happy', 6)}</svg>`;
  };

  // 귀환/도전 화면의 탑: 지금 층과 위의 두 층
  const ladder = (cur, info) => {
    const H = 84; let t = '';
    for (let k = 2; k >= -1; k--) {
      const n = cur + k, y = 168 - k * H; if (n < 1) continue;
      if (n > 10) { if (n === 11) t += `<path d="M40 ${y + H}L195 ${y + 14}l155 ${H - 14}z" fill="#ffb81f"/><path d="M195 ${y + 14}l155 ${H - 14}H240z" fill="#e08d00"/>`; continue; }
      const c = FLOOR[n - 1], f = info(n);
      t += `<rect x="40" y="${y}" width="310" height="${H}" fill="${BRICK}"/>${bricks(44, y, 60, H)}${bricks(286, y, 60, H)}<rect x="318" y="${y}" width="32" height="${H}" fill="#7a2712" opacity=".25"/>
        <rect x="104" y="${y + 9}" width="182" height="${H - 22}" rx="30" fill="#f0b27a"/><rect x="110" y="${y + 15}" width="170" height="${H - 34}" rx="24" fill="${k > 0 ? '#1d2b3f' : c}"/>${k > 0 ? `<rect x="110" y="${y + 15}" width="170" height="${H - 34}" rx="24" fill="${c}" opacity=".55"/>` : `<path d="M126 ${y + 26}h40" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/>`}
        <rect x="32" y="${y + H - 7}" width="326" height="9" rx="3" fill="#f0b27a"/>
        <text x="72" y="${y + 46}" text-anchor="middle" font-size="20" fill="#fff" font-family="Jua,sans-serif">${n}층</text>`;
      if (k === 0) t += hero(195, y + 45, 24, 'happy', f.coins);
      if (k === 1) t += f.icon ? `<g transform="translate(173 ${y + 17}) scale(1.800)">${P[f.icon]}</g>` : `<text x="195" y="${y + 52}" text-anchor="middle" font-size="34" fill="#fff" font-family="Jua,sans-serif">?</text>`;
      if (k === 2) t += foe(195, y + 41, 17, '#4a4a6a');
    }
    return `<svg viewBox="0 0 390 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${cloud(-14, 60, .8, .8)}${cloud(330, 130, .9, .8)}${t}</svg>`;
  };
  return { INK, SUN, CREAM, BRICK, BRICK2, RED, FLOOR, P, icon, hero, foe, poster, ladder };
})();
