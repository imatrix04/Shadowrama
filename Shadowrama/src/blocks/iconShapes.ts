/**
 * Tracés d'icônes, dessinés sur une grille de 24 × 24 et prévus pour un trait de 2.
 *
 * Sélection tirée de Lucide 1.96 (https://lucide.dev), embarquée ici plutôt qu'installée :
 * le paquet complet pèse 26 Mo. Cercles et rectangles y sont convertis en tracés.
 *
 * Licences ISC (Lucide) et MIT (Feather) : texte complet dans public/licences/lucide.txt (livré avec l’application).
 */
export interface IconShape {
  id: string
  label: string
  category: string
  paths: string[]
}

export const ICON_SHAPES: IconShape[] = [
  // Idées et projets
  { id: 'idee', label: 'Idée', category: 'Idées et projets', paths: ['M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5', 'M9 18h6', 'M10 22h4'] },
  { id: 'fusee', label: 'Fusée', category: 'Idées et projets', paths: ['M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5', 'M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09', 'M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z', 'M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05'] },
  { id: 'cible', label: 'Cible', category: 'Idées et projets', paths: ['M2 12a10 10 0 1 1 20 0a10 10 0 1 1 -20 0', 'M6 12a6 6 0 1 1 12 0a6 6 0 1 1 -12 0', 'M10 12a2 2 0 1 1 4 0a2 2 0 1 1 -4 0'] },
  { id: 'drapeau', label: 'Drapeau', category: 'Idées et projets', paths: ['M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528'] },
  { id: 'puzzle', label: 'Puzzle', category: 'Idées et projets', paths: ['M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z'] },
  { id: 'etincelles', label: 'Étincelles', category: 'Idées et projets', paths: ['M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z', 'M20 2v4', 'M22 4h-4', 'M2 20a2 2 0 1 1 4 0a2 2 0 1 1 -4 0'] },
  { id: 'baguette', label: 'Baguette magique', category: 'Idées et projets', paths: ['m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72', 'm14 7 3 3', 'M5 6v4', 'M19 14v4', 'M10 2v2', 'M7 8H3', 'M21 16h-4', 'M11 3H9'] },
  { id: 'carte', label: 'Carte', category: 'Idées et projets', paths: ['M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z', 'M15 5.764v15', 'M9 3.236v15'] },
  { id: 'boussole', label: 'Boussole', category: 'Idées et projets', paths: ['M2 12a10 10 0 1 1 20 0a10 10 0 1 1 -20 0', 'm16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z'] },
  { id: 'cle', label: 'Clé', category: 'Idées et projets', paths: ['M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z', 'M16 7.5a0.5 0.5 0 1 1 1 0a0.5 0.5 0 1 1 -1 0'] },
  // Travail et finance
  { id: 'mallette', label: 'Mallette', category: 'Travail et finance', paths: ['M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16', 'M4 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2v-10a2 2 0 0 1 2 -2z'] },
  { id: 'immeuble', label: 'Immeuble', category: 'Travail et finance', paths: ['M10 12h4', 'M10 8h4', 'M14 21v-3a2 2 0 0 0-4 0v3', 'M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2', 'M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16'] },
  { id: 'poignee-de-main', label: 'Poignée de main', category: 'Travail et finance', paths: ['m11 17 2 2a1 1 0 1 0 3-3', 'm14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4', 'm21 3 1 11h-2', 'M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3', 'M3 4h8'] },
  { id: 'graphique', label: 'Graphique', category: 'Travail et finance', paths: ['M3 3v16a2 2 0 0 0 2 2h16', 'M18 17V9', 'M13 17V5', 'M8 17v-3'] },
  { id: 'hausse', label: 'Hausse', category: 'Travail et finance', paths: ['M16 7h6v6', 'm22 7-8.5 8.5-5-5L2 17'] },
  { id: 'baisse', label: 'Baisse', category: 'Travail et finance', paths: ['M16 17h6v-6', 'm22 17-8.5-8.5-5 5L2 7'] },
  { id: 'euro', label: 'Euro', category: 'Travail et finance', paths: ['M4 10h12', 'M4 14h9', 'M19 6a7.7 7.7 0 0 0-5.2-2A7.9 7.9 0 0 0 6 12c0 4.4 3.5 8 7.8 8 2 0 3.8-.8 5.2-2'] },
  { id: 'tirelire', label: 'Épargne', category: 'Travail et finance', paths: ['M11 17h3v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a3.16 3.16 0 0 0 2-2h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1a5 5 0 0 0-2-4V3a4 4 0 0 0-3.2 1.6l-.3.4H11a6 6 0 0 0-6 6v1a5 5 0 0 0 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1z', 'M16 10h.01', 'M2 8v1a2 2 0 0 0 2 2h1'] },
  { id: 'panier', label: 'Panier', category: 'Travail et finance', paths: ['m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18', 'M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25', 'M16 20a2 2 0 1 1 4 0a2 2 0 1 1 -4 0', 'M6 20a2 2 0 1 1 4 0a2 2 0 1 1 -4 0'] },
  { id: 'calendrier', label: 'Calendrier', category: 'Travail et finance', paths: ['M8 2v3', 'M16 2v3', 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2z', 'M3 9h18'] },
  { id: 'horloge', label: 'Horloge', category: 'Travail et finance', paths: ['M2 12a10 10 0 1 1 20 0a10 10 0 1 1 -20 0', 'M12 6v6l4 2'] },
  { id: 'liste-validee', label: 'Liste validée', category: 'Travail et finance', paths: ['M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-6a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1z', 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2', 'm9 14 2 2 4-4'] },
  // Personnes et échanges
  { id: 'personne', label: 'Personne', category: 'Personnes et échanges', paths: ['M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2', 'M8 7a4 4 0 1 1 8 0a4 4 0 1 1 -8 0'] },
  { id: 'equipe', label: 'Équipe', category: 'Personnes et échanges', paths: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M16 3.128a4 4 0 0 1 0 7.744', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M5 7a4 4 0 1 1 8 0a4 4 0 1 1 -8 0'] },
  { id: 'discussion', label: 'Discussion', category: 'Personnes et échanges', paths: ['M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719'] },
  { id: 'courrier', label: 'Courrier', category: 'Personnes et échanges', paths: ['m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7', 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2z'] },
  { id: 'telephone', label: 'Téléphone', category: 'Personnes et échanges', paths: ['M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384'] },
  { id: 'megaphone', label: 'Mégaphone', category: 'Personnes et échanges', paths: ['M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z', 'M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14', 'M8 6v8'] },
  { id: 'pouce', label: 'Pouce levé', category: 'Personnes et échanges', paths: ['M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88', 'M7 10v12'] },
  { id: 'coeur', label: 'Cœur', category: 'Personnes et échanges', paths: ['M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5'] },
  { id: 'sourire', label: 'Sourire', category: 'Personnes et échanges', paths: ['M15 10V9', 'M16.472 15a6 6 0 0 1-8.943 0', 'M9 10V9', 'M2 12a10 10 0 1 1 20 0a10 10 0 1 1 -20 0'] },
  { id: 'diplome', label: 'Diplôme', category: 'Personnes et échanges', paths: ['M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z', 'M22 10v6', 'M6 12.5V16a6 3 0 0 0 12 0v-3.5'] },
  { id: 'livre', label: 'Livre', category: 'Personnes et échanges', paths: ['M12 5v16', 'M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z'] },
  // Technique et science
  { id: 'ordinateur', label: 'Ordinateur', category: 'Technique et science', paths: ['M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z', 'M20.054 15.987H3.946'] },
  { id: 'mobile', label: 'Mobile', category: 'Technique et science', paths: ['M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-16a2 2 0 0 1 2 -2z', 'M12 18h.01'] },
  { id: 'code', label: 'Code', category: 'Technique et science', paths: ['m16 18 6-6-6-6', 'm8 6-6 6 6 6'] },
  { id: 'donnees', label: 'Données', category: 'Technique et science', paths: ['M3 5a9 3 0 1 1 18 0a9 3 0 1 1 -18 0', 'M3 5v14a9 3 0 0 0 18 0V5', 'M3 12a9 3 0 0 0 18 0'] },
  { id: 'nuage', label: 'Nuage', category: 'Technique et science', paths: ['M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9'] },
  { id: 'wifi', label: 'Wi-Fi', category: 'Technique et science', paths: ['M12 20h.01', 'M2 8.82a15 15 0 0 1 20 0', 'M5 12.859a10 10 0 0 1 14 0', 'M8.5 16.429a5 5 0 0 1 7 0'] },
  { id: 'engrenage', label: 'Engrenage', category: 'Technique et science', paths: ['M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915', 'M9 12a3 3 0 1 1 6 0a3 3 0 1 1 -6 0'] },
  { id: 'outil', label: 'Outil', category: 'Technique et science', paths: ['M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z'] },
  { id: 'bouclier', label: 'Bouclier', category: 'Technique et science', paths: ['M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z', 'm9 12 2 2 4-4'] },
  { id: 'cadenas', label: 'Cadenas', category: 'Technique et science', paths: ['M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-7a2 2 0 0 1 2 -2z', 'M7 11V7a5 5 0 0 1 10 0v4'] },
  { id: 'eclair', label: 'Éclair', category: 'Technique et science', paths: ['M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z'] },
  { id: 'robot', label: 'Robot', category: 'Technique et science', paths: ['M12 8V4H8', 'M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-8a2 2 0 0 1 2 -2z', 'M2 14h2', 'M20 14h2', 'M15 13v2', 'M9 13v2'] },
  { id: 'science', label: 'Science', category: 'Technique et science', paths: ['M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2', 'M6.453 15h11.094', 'M8.5 2h7'] },
  { id: 'atome', label: 'Atome', category: 'Technique et science', paths: ['M11 12a1 1 0 1 1 2 0a1 1 0 1 1 -2 0', 'M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5', 'M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5'] },
  // Nature et lieux
  { id: 'feuille', label: 'Feuille', category: 'Nature et lieux', paths: ['M11 20a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20', 'M2 21a5 5 0 0 1 2.911-4.544C7.613 15.212 8.351 15.24 11 13'] },
  { id: 'arbre', label: 'Arbre', category: 'Nature et lieux', paths: ['m17 14 3 3.3a1 1 0 0 1-.7 1.7H4.7a1 1 0 0 1-.7-1.7L7 14h-.3a1 1 0 0 1-.7-1.7L9 9h-.2A1 1 0 0 1 8 7.3L12 3l4 4.3a1 1 0 0 1-.8 1.7H15l3 3.3a1 1 0 0 1-.7 1.7z', 'M12 22v-3'] },
  { id: 'soleil', label: 'Soleil', category: 'Nature et lieux', paths: ['M8 12a4 4 0 1 1 8 0a4 4 0 1 1 -8 0', 'M12 2v2', 'M12 20v2', 'm4.93 4.93 1.41 1.41', 'm17.66 17.66 1.41 1.41', 'M2 12h2', 'M20 12h2', 'm6.34 17.66-1.41 1.41', 'm19.07 4.93-1.41 1.41'] },
  { id: 'lune', label: 'Lune', category: 'Nature et lieux', paths: ['M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401'] },
  { id: 'goutte', label: 'Goutte', category: 'Nature et lieux', paths: ['M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7'] },
  { id: 'flamme', label: 'Flamme', category: 'Nature et lieux', paths: ['M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4'] },
  { id: 'montagne', label: 'Montagne', category: 'Nature et lieux', paths: ['M9.895 2.553a1 1 0 0 0-1.777-.021l-.061.135-6 17A1 1 0 0 0 3 21h18a1 1 0 0 0 .942-1.336l-5-14a1 1 0 0 0-1.717-.296l-1.208 1.993a1 1 0 0 1-1.752-.067z'] },
  { id: 'globe', label: 'Globe', category: 'Nature et lieux', paths: ['M2 12a10 10 0 1 1 20 0a10 10 0 1 1 -20 0', 'M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20', 'M2 12h20'] },
  { id: 'lieu', label: 'Lieu', category: 'Nature et lieux', paths: ['M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0', 'M9 10a3 3 0 1 1 6 0a3 3 0 1 1 -6 0'] },
  { id: 'maison', label: 'Maison', category: 'Nature et lieux', paths: ['M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8', 'M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'] },
  { id: 'avion', label: 'Avion', category: 'Nature et lieux', paths: ['M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2'] },
  { id: 'voiture', label: 'Voiture', category: 'Nature et lieux', paths: ['M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2', 'M5 17a2 2 0 1 1 4 0a2 2 0 1 1 -4 0', 'M9 17h6', 'M15 17a2 2 0 1 1 4 0a2 2 0 1 1 -4 0'] },
  // Loisirs et culture
  { id: 'appareil-photo', label: 'Appareil photo', category: 'Loisirs et culture', paths: ['M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z', 'M9 13a3 3 0 1 1 6 0a3 3 0 1 1 -6 0'] },
  { id: 'musique', label: 'Musique', category: 'Loisirs et culture', paths: ['M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19', 'M15 16a3 3 0 1 1 6 0a3 3 0 1 1 -6 0', 'M3 19a3 3 0 1 1 6 0a3 3 0 1 1 -6 0'] },
  { id: 'palette', label: 'Palette', category: 'Loisirs et culture', paths: ['M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z', 'M13 6.5a0.5 0.5 0 1 1 1 0a0.5 0.5 0 1 1 -1 0', 'M17 10.5a0.5 0.5 0 1 1 1 0a0.5 0.5 0 1 1 -1 0', 'M6 12.5a0.5 0.5 0 1 1 1 0a0.5 0.5 0 1 1 -1 0', 'M8 7.5a0.5 0.5 0 1 1 1 0a0.5 0.5 0 1 1 -1 0'] },
  { id: 'film', label: 'Film', category: 'Loisirs et culture', paths: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2z', 'M7 3v18', 'M3 7.5h4', 'M3 12h18', 'M3 16.5h4', 'M17 3v18', 'M17 7.5h4', 'M17 16.5h4'] },
  { id: 'jeu', label: 'Jeu', category: 'Loisirs et culture', paths: ['M6 11L10 11', 'M8 9L8 13', 'M15 12L15.01 12', 'M18 10L18.01 10', 'M17.32 5H6.68a4 4 0 0 0-3.978 3.59l-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258q-.01-.075-.017-.151A4 4 0 0 0 17.32 5'] },
  { id: 'repas', label: 'Repas', category: 'Loisirs et culture', paths: ['M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2', 'M7 2v20', 'M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7'] },
  { id: 'cafe', label: 'Café', category: 'Loisirs et culture', paths: ['M10 2v2', 'M14 2v2', 'M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1', 'M6 2v2'] },
  { id: 'cadeau', label: 'Cadeau', category: 'Loisirs et culture', paths: ['M12 7v14', 'M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8', 'M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5', 'M4 7h16a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1z'] },
  { id: 'sport', label: 'Sport', category: 'Loisirs et culture', paths: ['M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z', 'm2.5 21.5 1.4-1.4', 'm20.1 3.9 1.4-1.4', 'M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z', 'm9.6 14.4 4.8-4.8'] },
  // Signes
  { id: 'coche', label: 'Coche', category: 'Signes', paths: ['M20 6 9 17l-5-5'] },
  { id: 'valide', label: 'Validé', category: 'Signes', paths: ['M2 12a10 10 0 1 1 20 0a10 10 0 1 1 -20 0', 'm16 9-5.5 5.5L8 12'] },
  { id: 'croix', label: 'Croix', category: 'Signes', paths: ['M18 6 6 18', 'm6 6 12 12'] },
  { id: 'alerte', label: 'Alerte', category: 'Signes', paths: ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', 'M12 9v4', 'M12 17h.01'] },
  { id: 'info', label: 'Information', category: 'Signes', paths: ['M2 12a10 10 0 1 1 20 0a10 10 0 1 1 -20 0', 'M12 16v-4', 'M12 8h.01'] },
  { id: 'question', label: 'Question', category: 'Signes', paths: ['M2 12a10 10 0 1 1 20 0a10 10 0 1 1 -20 0', 'M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5', 'M12 17h.01'] },
  { id: 'etoile', label: 'Étoile', category: 'Signes', paths: ['M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z'] },
  { id: 'trophee', label: 'Trophée', category: 'Signes', paths: ['M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2', 'M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2', 'M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3', 'M4 22h16', 'M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z', 'M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3'] },
  { id: 'medaille', label: 'Médaille', category: 'Signes', paths: ['m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526', 'M6 8a6 6 0 1 1 12 0a6 6 0 1 1 -12 0'] },
  { id: 'couronne', label: 'Couronne', category: 'Signes', paths: ['M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z', 'M5 21h14'] },
  { id: 'oeil', label: 'Œil', category: 'Signes', paths: ['M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0', 'M9 12a3 3 0 1 1 6 0a3 3 0 1 1 -6 0'] },
  { id: 'loupe', label: 'Loupe', category: 'Signes', paths: ['m21 21-4.34-4.34', 'M3 11a8 8 0 1 1 16 0a8 8 0 1 1 -16 0'] },
  { id: 'infini', label: 'Infini', category: 'Signes', paths: ['M6 16c5 0 7-8 12-8a4 4 0 0 1 0 8c-5 0-7-8-12-8a4 4 0 1 0 0 8'] },
  { id: 'fleche', label: 'Flèche', category: 'Signes', paths: ['M5 12h14', 'm12 5 7 7-7 7'] },
]
