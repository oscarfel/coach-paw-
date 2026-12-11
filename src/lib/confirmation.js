// Confirmation dans le style de l'app, à la place du confirm() du navigateur
// (qui ne s'affiche pas dans certaines apps installées : il répondait « Annuler » tout seul).
//
// Utilisation : if (!(await demanderConfirmation("Supprimer cette recette ?"))) return;
// Options : { titre, bouton: "Supprimer", danger: true }
//
// La fenêtre est affichée par <FenetreConfirmation /> (components/confirmation.jsx),
// placée une seule fois à la racine de l'app.

let afficher = null;

export function brancherConfirmation(fn) {
  afficher = fn;
  return () => { if (afficher === fn) afficher = null; };
}

export function demanderConfirmation(message, options = {}) {
  // Filet de sécurité si la fenêtre n'est pas montée (ne devrait pas arriver)
  if (!afficher) return Promise.resolve(window.confirm(message));
  return new Promise((resolve) => afficher({ message, ...options, resolve }));
}
