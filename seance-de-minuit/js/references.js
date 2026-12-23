/* LES RÉFÉRENCES — les œuvres qui ont inspiré les trois monstres et la forêt.
   Chaque œuvre : [image, titre, auteur et année, explication]. L'image est img/references/<image>.webp,
   recadrée depuis les planches de recherche. Droits : chaque image appartient à ses auteurs, elle est citée ici avec son nom. */
const FR = {
  suivant: 'Suivant', precedent: 'Précédent', retour: 'Fermer',
  tableaux: [
    { titre: 'L’araignée', texte: 'Elle a des pattes trop longues et un visage qui sourit.', oeuvres: [
      ['maman', 'Maman', 'Louise Bourgeois, 1999', 'Une araignée en bronze de neuf mètres de haut. Les pattes du jeu viennent d’elle.'],
      ['enemy', 'Enemy', 'Denis Villeneuve, 2013', 'Une araignée géante traverse Toronto, et personne ne réagit.'],
      ['the-mist', 'The Mist', 'Frank Darabont, 2007', 'Quelque chose d’énorme marche dans le brouillard. On ne voit presque que ses pattes.'],
      ['premier-contact', 'Premier contact', 'Denis Villeneuve, 2016', 'Des mains géantes dessinent des cercles à l’encre. Les spirales du jeu leur ressemblent.']
    ] },
    { titre: 'La taupe', texte: 'Elle a un torse et des bras humains, mais pas de visage.', oeuvres: [
      ['alien', 'Alien, le huitième passager', 'Ridley Scott, 1979', 'Pas d’yeux, une mâchoire énorme, et tu la vois toujours trop tard.'],
      ['aliens', 'Aliens, le retour', 'James Cameron, 1986', 'La même bête, mais cette fois il y en a partout.'],
      ['pumpkinhead', 'Pumpkinhead', 'Stan Winston, 1988', 'Un démon tout maigre. Regarde la taille de ses mains.'],
      ['the-descent', 'The Descent', 'Neil Marshall, 2005', 'Des filles coincées dans une grotte, avec des créatures aveugles qui les écoutent.']
    ] },
    { titre: 'La chenille', texte: 'Elle pend des arbres, et sa bouche est plus grande que toi.', oeuvres: [
      ['dune', 'Dune', 'David Lynch, 1984', 'Le ver sort du sable et sa bouche prend toute la place.'],
      ['tremors', 'Tremors', 'Ron Underwood, 1990', 'Tu marches, il t’entend, il t’attrape par en dessous.'],
      ['stranger-things', 'Stranger Things', 'les frères Duffer, 2016', 'Sa tête s’ouvre comme une fleur, avec des dents partout.'],
      ['spookies', 'Spookies', 'Genie Joseph, 1986', 'Une peau toute plissée et une bouche pleine de crocs. La chenille a les mêmes plis.']
    ] },
    { titre: 'La forêt', texte: 'Presque tout est en noir, devant un ciel rouge.', note: 'Lynch, Murnau, Villeneuve, Ocelot : chacun a sa façon de filmer. C’est ça, le cinéma d’auteur.', oeuvres: [
      ['ombres', 'Le théâtre d’ombres', 'art traditionnel', 'Un drap, une lampe, des silhouettes en carton. Le jeu marche pareil.'],
      ['nosferatu', 'Nosferatu', 'F. W. Murnau, 1922', 'On ne voit que son ombre dans l’escalier, et ça suffit.'],
      ['princes', 'Princes et Princesses', 'Michel Ocelot, 2000', 'Des personnages tout noirs dans une forêt bleue. Ici, elle est rouge.'],
      ['estampe', 'L’estampe japonaise', 'gravure sur bois', 'Les branches tordues des arbres viennent de là.'],
      ['ulysse-31', 'Ulysse 31', 'Bernard Deyriès, 1981', 'Un dessin animé pour enfants, avec des décors qui faisaient vraiment peur.'],
      ['samurai-jack', 'Samurai Jack', 'Genndy Tartakovsky, 2001', 'Un ciel rouge, des tours noires et presque pas de dialogues.']
    ] }
  ]
};

const EN = {
  suivant: 'Next', precedent: 'Previous', retour: 'Close',
  tableaux: [
    { titre: 'The spider', texte: 'Her legs are too long, and her face is smiling.', oeuvres: [
      ['maman', 'Maman', 'Louise Bourgeois, 1999', 'A bronze spider nine metres tall. The legs in the game come from her.'],
      ['enemy', 'Enemy', 'Denis Villeneuve, 2013', 'A giant spider crosses Toronto, and nobody reacts.'],
      ['the-mist', 'The Mist', 'Frank Darabont, 2007', 'Something huge walks through the fog. You see little more than its legs.'],
      ['premier-contact', 'Arrival', 'Denis Villeneuve, 2016', 'Giant hands draw circles in ink. The spirals in the game look like them.']
    ] },
    { titre: 'The mole', texte: 'She has a human chest and arms, but no face.', oeuvres: [
      ['alien', 'Alien', 'Ridley Scott, 1979', 'No eyes, a huge jaw, and you always see it too late.'],
      ['aliens', 'Aliens', 'James Cameron, 1986', 'The same beast, but this time they are everywhere.'],
      ['pumpkinhead', 'Pumpkinhead', 'Stan Winston, 1988', 'A skinny demon. Look at the size of those hands.'],
      ['the-descent', 'The Descent', 'Neil Marshall, 2005', 'Women trapped in a cave, with blind creatures listening to them.']
    ] },
    { titre: 'The caterpillar', texte: 'She hangs from the trees, and her mouth is bigger than you.', oeuvres: [
      ['dune', 'Dune', 'David Lynch, 1984', 'The worm comes out of the sand, and its mouth takes up all the space.'],
      ['tremors', 'Tremors', 'Ron Underwood, 1990', 'You walk, it hears you, it grabs you from below.'],
      ['stranger-things', 'Stranger Things', 'The Duffer Brothers, 2016', 'Its head opens like a flower, with teeth everywhere.'],
      ['spookies', 'Spookies', 'Genie Joseph, 1986', 'Wrinkled skin and a mouth full of fangs. The caterpillar has the same folds.']
    ] },
    { titre: 'The forest', texte: 'Almost everything is black, in front of a red sky.', note: 'Lynch, Murnau, Villeneuve, Ocelot: each has their own way of filming. That is auteur cinema.', oeuvres: [
      ['ombres', 'Shadow theatre', 'traditional art', 'A sheet, a lamp, cardboard silhouettes. The game works the same way.'],
      ['nosferatu', 'Nosferatu', 'F. W. Murnau, 1922', 'You only see his shadow on the stairs, and that is enough.'],
      ['princes', 'Princes and Princesses', 'Michel Ocelot, 2000', 'All-black characters in a blue forest. Here, it is red.'],
      ['estampe', 'Japanese prints', 'woodblock prints', 'This is where the twisted branches come from.'],
      ['ulysse-31', 'Ulysses 31', 'Bernard Deyriès, 1981', 'A cartoon for children, with truly scary scenery.'],
      ['samurai-jack', 'Samurai Jack', 'Genndy Tartakovsky, 2001', 'A red sky, black towers and almost no dialogue.']
    ] }
  ]
};
export const REFERENCES = { fr: FR, en: EN };
