import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

// Déplacer un élément d'une liste verticale par sa poignée (exercices, blocs de course).
// Pendant le geste, rien n'est redessiné par React et l'ordre de la page ne change pas : on
// décale seulement les éléments (transform). L'ordre est enregistré une fois, au relâchement.
// (Changer l'ordre en plein geste recréait l'élément tenu : le doigt le « lâchait » et il
// restait bloqué en l'air.)
//
// const { tenu, commencer } = useDeplacement();
// onPointerDown={(e) => commencer(e, { cle, cles, element: (cle) => noeud, ecart, deposer: (de, vers) => … })}
// Ne pas mettre `transform`, `transition` ni `zIndex` dans le style des éléments déplacés.
const BORD = 70; // zone de défilement automatique, en haut et en bas de la fenêtre
const RETOUR = 170;

function parentDefilant(el) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
  }
  return document.scrollingElement;
}

export function useDeplacement() {
  const [tenu, setTenu] = useState(null); // clé de l'élément tenu (pour le mettre en valeur)
  const arreter = useRef(null);
  useEffect(() => () => arreter.current?.(), []);

  const commencer = useCallback((e, { cle, cles, element, ecart, deposer }) => {
    if (arreter.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const el = element(cle);
    const de = cles.indexOf(cle);
    if (!el || de < 0) return;
    e.preventDefault();
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignoré */ }
    if (navigator.vibrate) navigator.vibrate(10);

    const id = e.pointerId;
    flushSync(() => setTenu(cle));

    const boite = parentDefilant(el);
    const defil0 = boite.scrollTop;
    const els = cles.map(element);
    const pos = els.map((x) => { const r = x.getBoundingClientRect(); return { haut: r.top, h: r.height }; });
    const y0 = e.clientY;
    const { haut, h } = pos[de];
    const dernier = pos[pos.length - 1];
    const min = pos[0].haut - haut - 14, max = dernier.haut + dernier.h - haut - h + 14;
    let y = y0, vers = de, image = 0, minuterie = 0;

    els.forEach((x, i) => {
      x.style.willChange = "transform";
      x.style.transition = i === de ? "none" : "transform .2s cubic-bezier(.2,.8,.2,1)";
    });
    el.style.zIndex = "5";

    const placer = () => {
      const dy = Math.min(max, Math.max(min, y - y0 + boite.scrollTop - defil0));
      el.style.transform = `translate3d(0, ${dy}px, 0) scale(1.02)`;
      let cible = de;
      for (let i = de + 1; i < pos.length && haut + h + dy > pos[i].haut + pos[i].h / 2; i++) cible = i;
      for (let i = de - 1; i >= 0 && haut + dy < pos[i].haut + pos[i].h / 2; i--) cible = i;
      if (cible === vers) return;
      vers = cible;
      if (navigator.vibrate) navigator.vibrate(5);
      els.forEach((x, i) => {
        if (i === de) return;
        const pas = i > de && i <= vers ? -(h + ecart) : i < de && i >= vers ? h + ecart : 0;
        x.style.transform = pas ? `translate3d(0, ${pas}px, 0)` : "";
      });
    };
    // Une seule mise à jour par image, et plus aucune dès que le doigt ne bouge plus
    const dessiner = () => {
      image = 0;
      const r = boite.getBoundingClientRect();
      const bas = Math.min(r.bottom, window.innerHeight), top = Math.max(r.top, 0);
      const force = y < top + BORD ? -(top + BORD - y) : y > bas - BORD ? y - (bas - BORD) : 0;
      const avantDefil = boite.scrollTop;
      if (force) boite.scrollTop += Math.sign(force) * Math.min(12, 2 + Math.abs(force) / 6);
      placer();
      if (force && boite.scrollTop !== avantDefil) demander();
    };
    const demander = () => { if (!image) image = requestAnimationFrame(dessiner); };

    const bouger = (ev) => { if (ev.pointerId === id) { y = ev.clientY; demander(); } };
    const detacher = () => {
      cancelAnimationFrame(image);
      window.removeEventListener("pointermove", bouger);
      window.removeEventListener("pointerup", lacher);
      window.removeEventListener("pointercancel", lacher);
    };
    const nettoyer = () => els.forEach((x) => { x.style.transform = ""; x.style.transition = ""; x.style.willChange = ""; x.style.zIndex = ""; });
    const lacher = (ev) => {
      if (ev.pointerId !== id) return;
      if (ev.type === "pointerup") { y = ev.clientY; placer(); }
      detacher();
      // La carte rejoint sa place, puis l'ordre est enregistré (sans saut visible)
      const fin = vers > de ? pos[vers].haut + pos[vers].h - h - haut : pos[vers].haut - haut;
      el.style.transition = `transform ${RETOUR}ms cubic-bezier(.2,.8,.2,1)`;
      el.style.transform = `translate3d(0, ${fin}px, 0)`;
      minuterie = setTimeout(() => {
        arreter.current = null;
        nettoyer();
        flushSync(() => { if (vers !== de) deposer(de, vers); setTenu(null); });
      }, RETOUR);
    };
    window.addEventListener("pointermove", bouger);
    window.addEventListener("pointerup", lacher);
    window.addEventListener("pointercancel", lacher);
    arreter.current = () => { detacher(); clearTimeout(minuterie); arreter.current = null; };
  }, []);

  return { tenu, commencer };
}

// Copie de la liste avec l'élément `de` remis à la place `vers`
export function deplacerDans(liste, de, vers) {
  const a = [...liste];
  a.splice(vers, 0, ...a.splice(de, 1));
  return a;
}
