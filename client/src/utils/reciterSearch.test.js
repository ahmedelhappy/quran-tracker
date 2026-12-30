import { describe, expect, it } from 'vitest';
import { getReciter, RECITERS } from '../data/reciters';
import { hasOtherStyles, reciterGroups } from './reciterSearch';

const search = (query, options) => reciterGroups(query, { recents: [], isArabic: false, ...options });
const ids = (groups) => groups.flatMap(({ reciters }) => reciters.map(({ id }) => id));

describe('reciterGroups', () => {
  it('has everyone by style, in the order of their names, with the ones used lately first', () => {
    const groups = search('', { recents: ['ea.ghamdi', 'ar.alafasy'] });
    expect(groups.map(({ key }) => key)).toEqual(['recent', 'murattal', 'mujawwad', 'muallim']);
    expect(ids(groups.slice(0, 1))).toEqual(['ea.ghamdi', 'ar.alafasy']);
    expect(ids(groups.slice(1))).toHaveLength(RECITERS.length);
    const names = groups[1].reciters.map(({ nameEn }) => nameEn);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')));
    expect(groups.map(({ first }) => first)).toEqual([0, 2, 32, 35]);
  });

  it('leaves out the ones used lately, and the styles with nobody, once something is typed', () => {
    expect(search('afasy', { recents: ['ar.alafasy'] }).map(({ key }) => key)).toEqual(['murattal']);
    expect(search('nobody at all')).toEqual([]);
  });

  it('finds a name however it is typed', () => {
    for (const typed of ['Al-Afasy', 'al afasy', 'ALAFASY', 'العفاسي', 'العفاسى', 'مشارِي']) expect(ids(search(typed)), typed).toContain('ar.alafasy');
    for (const typed of ['عبدالباسط', 'عبد الباسط', 'Abdulbasit']) expect(ids(search(typed)), typed).toContain('ar.abdulbasitmurattal');
    expect(ids(search('مجود'))).toEqual(ids(search('mujawwad')));
  });
});

it('hasOtherStyles tells the ones recorded in two styles', () => {
  expect(hasOtherStyles(getReciter('ar.husary'))).toBe(true);
  expect(hasOtherStyles(getReciter('ar.alafasy'))).toBe(false);
});
