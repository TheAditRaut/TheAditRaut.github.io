'use strict';
/* Marks the section being read in the menu, and keeps it in view where the menu swipes sideways. */
{
  const links = [...document.querySelectorAll('.rail nav a[href^="#"]')];
  const parts = links.map(a => document.querySelector(a.hash));
  const nav = document.querySelector('.rail nav');
  let was = -1;
  const mark = () => {
    const line = innerHeight * .4;
    let at = -1;
    parts.forEach((p, i) => { if (p.getBoundingClientRect().top < line) at = i; });
    if (scrollY + innerHeight > document.documentElement.scrollHeight - 4) at = parts.length - 1;
    links.forEach((a, i) => { if (i === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    if (at === was) return;
    was = at;
    if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({left: at < 0 ? 0 : links[at].offsetLeft - (nav.clientWidth - links[at].offsetWidth) / 2});
  };
  addEventListener('scroll', mark, {passive: true}); addEventListener('resize', mark); mark();
}
