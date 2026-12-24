import type { Wanderer } from './heaven';

/** What there is to say about the best of them, in a sentence or two. Everything else about them gets worked out. */

export const wandererStories: Record<Wanderer, string> = {
  sun: 'A star like many others, only that the next one is 270,000 times as far away. Never look at it through a telescope.',
  moon: 'Twelve people have walked on it, the last of them in December 1972.',
  mercury: 'It never gets far away from the sun, so most people have never seen it.',
  venus: 'After the sun and the moon, nothing up there is brighter. Its clouds never open, so nobody can see what is below them.',
  mars: 'As far as we know, nobody lives there but a few robots of ours.',
  jupiter: 'Ordinary binoculars are enough to see its four large moons. Galileo found them in January 1610.',
  saturn: 'Any small telescope shows the rings. Galileo had one of the first, and thought that Saturn had ears.',
  uranus: 'Just bright enough to be seen in a very dark night, by somebody who knows where it is. Nobody noticed that it moves until 1781.',
  neptune: 'Found with pen and paper: in 1846, somebody worked out where it had to be, and there it was. It takes a telescope to see it.',
};

/** By their names, as the International Astronomical Union writes them. */
export const starStories: Record<string, string> = {
  Sirius: 'Outside of our solar system, nothing in our night is brighter. In ancient Egypt, they waited for its first morning in summer, because the Nile rose soon after.',
  Canopus: 'The second brightest of all. Spacecraft find their way by it.',
  Arcturus: 'In 1933, its light switched on the World’s Fair in Chicago.',
  'Rigil Kentaurus': 'Our nearest neighbour: this one, Toliman right next to it, and a small red one that is too faint to be seen.',
  Toliman: 'It goes around with Rigil Kentaurus, once in 80 years. Without a telescope, both look like one star.',
  Vega: 'It was the pole star 14,000 years ago, and in about 12,000 years it will be again.',
  Capella: 'It looks like one star, but it is four. Its name means little goat.',
  Rigel: 'If it were as near as Sirius, it would be as bright as half a moon.',
  Procyon: 'Its name means before the dog: in the evening, it comes up a little before Sirius does.',
  Achernar: 'It turns so fast that it is much wider than it is high. Its name means the end of the river.',
  Betelgeuse: 'So large that it would reach beyond Mars, if it were in the place of the sun. One day it is going to explode: tomorrow, or in a hundred thousand years.',
  Hadar: 'Together with Rigil Kentaurus it points to the Southern Cross.',
  Altair: 'It turns once around in less than ten hours. The sun needs more than three weeks for that.',
  Acrux: 'The foot of the Southern Cross.',
  Gacrux: 'The top of the Southern Cross, and the nearest of the red giants.',
  Aldebaran: 'The eye of the Bull. It seems to belong to the swarm of stars around it, but it is not even half as far away.',
  Spica: 'Two stars, so close that they go around each other in four days.',
  Antares: 'Its name means rival of Mars, because it is just as red.',
  Pollux: 'The brighter one of the two brothers. The other one is Castor.',
  Castor: 'It looks like one star, but it is six.',
  Fomalhaut: 'The only bright star in its part of the sky. There is a ring of dust around it.',
  Deneb: 'The tail of the Swan. It shines as bright as many thousand suns, or else nobody could see it from so far away.',
  Regulus: 'It lies right on the way of the sun. Every now and then, the moon passes in front of it.',
  Alnilam: 'The one in the middle of Orion’s belt, and the furthest away of the three.',
  Alnitak: 'One of the three stars in Orion’s belt.',
  Mintaka: 'One of the three stars in Orion’s belt. It lies right above the equator.',
  Shaula: 'The sting of the Scorpion.',
  Alphard: 'Its name means the lonely one. Look around it, and you see why.',
  Polaris: 'It stays where it is, and everything else turns around it. How high it stands is how far north you are.',
  Dubhe: 'Go from Merak to this one, and then five times as far again. That is where the pole star is.',
  Merak: 'Go from this one to Dubhe, and then five times as far again. That is where the pole star is.',
  Algol: 'Every two days and 21 hours it gets much darker for a while, because another star passes in front of it. Its name means head of the demon.',
  Mizar: 'Look closely: there is another one right next to it. That is Alcor.',
  Alcor: 'Whoever could see it next to Mizar was said to have good eyes.',
  Alcyone: 'The brightest of the Pleiades, the Seven Sisters. Most people only count six.',
  Atlas: 'One of the Pleiades. He is the father of the seven.',
  Maia: 'One of the Pleiades, the Seven Sisters.',
  Electra: 'One of the Pleiades, the Seven Sisters.',
  Merope: 'One of the Pleiades, the Seven Sisters.',
  Taygeta: 'One of the Pleiades, the Seven Sisters.',
  Alpheratz: 'One corner of the large square of Pegasus, although it belongs to Andromeda.',
  Mirach: 'From here it is not far to the Andromeda Galaxy: a small faint cloud, for whoever has a dark night.',
  Thuban: 'This was the pole star when the pyramids were built.',
  Kochab: 'Three thousand years ago there was no better pole star than this one.',
  Errai: 'In about a thousand years, this will be the pole star.',
  Alderamin: 'In about 5,500 years, this will be the pole star.',
  Albireo: 'A small telescope shows that there are two of them: one is golden, and the other one is blue.',
  'Double Double': 'Good eyes see two of them. A telescope shows that each of the two is two again.',
  'The Garnet Star': 'One of the reddest that can be seen at all without a telescope.',
  Vindemiatrix: 'The one that picks the grapes: when it came up right before the sun, it was time for that.',
  Zubeneschamali: 'Its name is Arabic for the northern claw. The Scales used to be a part of the Scorpion.',
  Zubenelgenubi: 'Its name is Arabic for the southern claw. The Scales used to be a part of the Scorpion.',
  Denebola: 'The tail of the Lion.',
  Enif: 'The nose of Pegasus.',
  'Cor Caroli': 'The heart of Charles, named after a king of England who lost his head.',
  Navi: 'Ivan, backwards. The astronaut Virgil Ivan Grissom put it on a list of stars as a joke, and it stayed there.',
  Regor: 'Roger, backwards. It got onto a list of stars as a joke, after the astronaut Roger Chaffee.',
  Sualocin: 'Read it backwards, and then Rotanev next to it. Nicolaus Venator worked at the observatory in Palermo, and helped with a list of stars in 1814.',
  Rotanev: 'Read it backwards, after Sualocin next to it. Nicolaus Venator worked at the observatory in Palermo, and helped with a list of stars in 1814.',
  Peacock: 'It had no name until the 1930s, when British pilots needed one to find their way by it.',
  Avior: 'It had no name until the 1930s, when British pilots needed one to find their way by it.',
  Ran: 'One of the nearest that are a bit like the sun, but much younger.',
  Keid: 'Whoever knows Star Trek knows it as well: Vulcan goes around this one.',
  Titawin: 'In 1999, it was the first star like the sun with more than one planet that anybody knew of.',
};

/** By their Latin names. */
export const figureStories: Record<string, string> = {
  Andromeda: 'A princess, chained to a rock. In a dark night, there is a small faint cloud next to her: another galaxy, two and a half million light years away. Hardly anybody has ever seen further than that without a telescope.',
  Aquila: 'The eagle that carried the lightning for Zeus.',
  Aries: 'When the Greeks drew up their list, the sun stood in front of it on the first day of spring. It has moved on to the Fishes since then.',
  Auriga: 'He carries a goat on his shoulder. That is Capella.',
  'Boötes': 'Follow the tail of the Great Bear in a curve, and you get to Arcturus.',
  Cancer: 'None of its stars is bright, but in the middle there is a swarm of them that looks like a small cloud.',
  'Canis Major': 'One of Orion’s dogs, with the brightest star of the whole night.',
  'Canis Minor': 'The other one of Orion’s dogs.',
  Capricornus: 'A goat with the tail of a fish.',
  Carina: 'A part of the Argo, the ship of the Argonauts. It was so large that somebody cut it into pieces in the 18th century.',
  Puppis: 'A part of the Argo, the ship of the Argonauts. It was so large that somebody cut it into pieces in the 18th century.',
  Vela: 'A part of the Argo, the ship of the Argonauts. It was so large that somebody cut it into pieces in the 18th century.',
  Cassiopeia: 'A queen on her chair. Everybody else sees a W, or an M.',
  Centaurus: 'Our nearest neighbours are in here.',
  Cepheus: 'A king: the husband of Cassiopeia, and the father of Andromeda.',
  Cetus: 'The monster that came to eat Andromeda.',
  Columba: 'The dove from Noah’s ark.',
  'Coma Berenices': 'Queen Berenice of Egypt gave her hair to the gods. The next day it was gone, and somebody clever found it up here.',
  Crux: 'It is on the flags of Brazil, Australia, New Zealand and some others. In 1500, somebody on the ships of Pedro Álvares Cabral drew it in a letter from Brazil to the king of Portugal.',
  Cygnus: 'It flies along the Milky Way. The first black hole that most people could agree on is in here.',
  Delphinus: 'Two of its stars are called Sualocin and Rotanev. Read them backwards.',
  Dorado: 'The Large Magellanic Cloud is in here: a small galaxy next to ours, named after the captain whose crew wrote about it.',
  Draco: 'It winds itself around the pole. One of its stars was the pole star when the pyramids were built.',
  Eridanus: 'A river. It begins next to Orion’s foot, and ends far in the south.',
  Gemini: 'Two brothers, Castor and Pollux.',
  Hercules: 'He has always stood on his head, and nobody knows why.',
  Hydra: 'The largest of them all, and hardly anybody has ever seen it.',
  Leo: 'One of the few that look like their name.',
  Libra: 'It used to be the claws of the Scorpion. Its stars are still called that.',
  Lynx: 'Hevelius said that it takes the eyes of a lynx to see it.',
  Lyra: 'The lyre of Orpheus.',
  Mensa: 'The only one that is named after a mountain: the one above Cape Town.',
  Octans: 'The south pole of the sky is in here, but there is no bright star to show where.',
  Ophiuchus: 'The sun spends more than two weeks of every December in front of it, but there is no horoscope for that.',
  Orion: 'A hunter. He stands above the equator, so nearly everybody on earth can see him.',
  Pegasus: 'A horse with wings. Most of it is a large, empty square.',
  Perseus: 'He carries the head of Medusa. Its eye is Algol, a star that winks every three days or so.',
  Pisces: 'On the first day of spring, the sun stands in front of them.',
  Sagittarius: 'Most people see a teapot. The middle of our galaxy is behind its spout.',
  Scorpius: 'It killed Orion, and since then one of them only comes up when the other one is gone.',
  Scutum: 'The shield of a king of Poland.',
  'Serpens Caput': 'The front end of the only one that comes in two pieces. Ophiuchus holds it in the middle.',
  'Serpens Cauda': 'The far end of the only one that comes in two pieces. Ophiuchus holds it in the middle.',
  Taurus: 'Its eye is Aldebaran, and the Pleiades sit on its back.',
  Tucana: 'Next to it is the Small Magellanic Cloud, a small galaxy that travels along with ours.',
  'Ursa Major': 'Its seven brightest stars are the Plough, or the Big Dipper. The two at its far end point to the pole star.',
  'Ursa Minor': 'The end of its tail is the pole star.',
  Virgo: 'Behind her there are more than a thousand galaxies, but it takes a telescope to see them.',
  Vulpecula: 'In 1967, Jocelyn Bell found the first pulsar in here. For a while it was called LGM, for little green men.',
};

const DUTCH = ['Apus', 'Chamaeleon', 'Dorado', 'Grus', 'Hydrus', 'Indus', 'Musca', 'Pavo', 'Phoenix', 'Triangulum Australe', 'Tucana', 'Volans'];
const PLANCIUS = ['Camelopardalis', 'Columba', 'Monoceros'];
const HEVELIUS = ['Canes Venatici', 'Lacerta', 'Leo Minor', 'Lynx', 'Scutum', 'Sextans', 'Vulpecula'];
const LACAILLE = ['Antlia', 'Caelum', 'Circinus', 'Fornax', 'Horologium', 'Mensa', 'Microscopium', 'Norma', 'Octans', 'Pictor', 'Pyxis', 'Reticulum', 'Sculptor', 'Telescopium'];

/** Who has put it there. */
export function namedBy(latin: string): string {
  if (DUTCH.includes(latin)) return 'Two Dutch sailors named it when they mapped the southern sky, on their way to the East Indies in 1595.';
  if (PLANCIUS.includes(latin)) return 'Petrus Plancius, a mapmaker in Amsterdam, put it there around the year 1600.';
  if (HEVELIUS.includes(latin)) return 'Johannes Hevelius, a brewer and astronomer in Danzig, put it where there was some space left, around the year 1687.';
  if (LACAILLE.includes(latin)) return 'Nicolas-Louis de Lacaille named it. He spent two years at the Cape of Good Hope, from 1751 on, and cared more for tools than for gods.';
  if (latin === 'Crux') return 'The Greeks still counted it as a part of the Centaur.';
  if (latin === 'Coma Berenices') return 'The Greeks knew the story, but it only got a place of its own in the 16th century.';
  if (['Carina', 'Puppis', 'Vela'].includes(latin)) return 'That was Nicolas-Louis de Lacaille, at the Cape of Good Hope.';
  return 'It is one of the 48 on the list that Ptolemy made in Alexandria, about 1,900 years ago. They were old even then.';
}
