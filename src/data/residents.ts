import type { Resident } from '../types';
const names = [
  'Maya Chen','Daniel Chen','Amira Patel','Rohan Patel','Olivia Martin','Noah Martin','Sofia Reyes','Mateo Reyes','Ava Thompson','Ethan Thompson',
  'Leila Haddad','Samir Haddad','Emma Wilson','Liam Wilson','Zoe Campbell','Jack Campbell','Nina Park','Owen Park','Isabella Rossi','Marco Rossi',
  'Grace Kim','Henry Kim','Ella Brown','Lucas Brown','Chloe Nguyen','Minh Nguyen','Aria Singh','Kabir Singh','Mila Dubois','Theo Dubois',
  'Sarah Ahmed','Yusuf Ahmed','Ruby Clarke','Adam Clarke','Lena Fischer','Paul Fischer','Ivy Morgan','Leo Morgan','Priya Shah','Neil Shah',
  'Hannah Lee','Oscar Lee','Freya Scott','Eli Scott','Mira Desai','Jay Desai','Alice Wu','Ben Wu','Daria Novak','Ivan Novak'
];
export const venkataAathee: Resident = { id: 'resident-venkata-aathee-11', firstName: 'Venkata', lastName: 'Aathee', fullName: 'Venkata Aathee', unit: '11', aliases: [], email: '', active: true };
export const demoResidents: Resident[] = [...names.map((fullName, i) => {
  const [firstName, ...rest] = fullName.split(' '); const lastName = rest.join(' '); const unit = String(i < 40 ? 1001 + Math.floor(i / 2) : 1021 + i - 40);
  return { id: `demo-${i + 1}`, firstName, lastName, fullName, unit, aliases: [], email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.com`, active: true };
}), venkataAathee];
