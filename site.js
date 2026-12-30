'use strict';
/* Marks the section being read in the side menu. */
{
  const links = [...document.querySelectorAll('.rail nav a[href^="#"]')];
  const parts = links.map(a => document.querySelector(a.hash));
  const mark = () => {
    const line = innerHeight * .4;
    let at = -1;
    parts.forEach((p, i) => { if (p.getBoundingClientRect().top < line) at = i; });
    if (scrollY + innerHeight > document.documentElement.scrollHeight - 4) at = parts.length - 1;
    links.forEach((a, i) => { if (i === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  };
  addEventListener('scroll', mark, {passive: true}); addEventListener('resize', mark); mark();
}
