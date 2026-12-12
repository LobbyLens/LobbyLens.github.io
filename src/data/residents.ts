import type { Resident } from '../types';

export const venkataAathee: Resident = { id: 'resident-venkata-aathee-11', firstName: 'Venkata', lastName: 'Aathee', fullName: 'Venkata Aathee', unit: '11', aliases: [], email: '', active: true };

const roster: [string, string, string][] = [
  ['Yasmeen', 'Ferris', '335'],
  ['Hassiba', 'Ferris', '335'],
  ['Kayla', 'Neveu Gordon', '1202'],
  ['Ari', 'Armani', '1127'],
  ['Heather', 'MacDonald', '329'],
  ['Kate', 'Beers', '1620'],
  ['Kirean', 'Neath', '1527'],
  ['Julie', 'Toth', '216'],
  ['Jessica', 'Barwell', '103'],
  ['Ranjeet', 'Massey', '1219']
];

export const demoResidents: Resident[] = [venkataAathee, ...roster.map(([firstName, lastName, unit]) => ({
  id: `resident-${firstName.toLowerCase()}-${lastName.toLowerCase().replace(/\s+/g, '-')}-${unit}`,
  firstName, lastName, fullName: `${firstName} ${lastName}`, unit, aliases: [], email: '', active: true
}))];
