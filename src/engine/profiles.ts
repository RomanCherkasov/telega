import { ProfileSpec } from './types';

export const PROFILES: ProfileSpec[] = [
  {
    id: 'alu-40x40',
    name: 'Алюминиевый профиль 40×40 (1,8 кг/м)',
    shortName: 'Алюм. 40×40',
    material: 'aluminum',
    sectionW: 40,
    sectionD: 40,
    linearMassKgPerM: 1.8,
  },
  {
    id: 'alu-45x45',
    name: 'Алюминиевый профиль 45×45 (2,2 кг/м)',
    shortName: 'Алюм. 45×45',
    material: 'aluminum',
    sectionW: 45,
    sectionD: 45,
    linearMassKgPerM: 2.2,
  },
  {
    id: 'alu-40x80',
    name: 'Алюминиевый профиль 40×80 (3,2 кг/м)',
    shortName: 'Алюм. 40×80',
    material: 'aluminum',
    sectionW: 40,
    sectionD: 80,
    linearMassKgPerM: 3.2,
  },
  {
    id: 'steel-40x40x2',
    name: 'Стальная труба 40×40×2 (2,33 кг/м)',
    shortName: 'Сталь 40×40×2',
    material: 'steel',
    sectionW: 40,
    sectionD: 40,
    linearMassKgPerM: 2.33,
  },
  {
    id: 'steel-50x50x3',
    name: 'Стальная труба 50×50×3 (4,31 кг/м)',
    shortName: 'Сталь 50×50×3',
    material: 'steel',
    sectionW: 50,
    sectionD: 50,
    linearMassKgPerM: 4.31,
  },
];

export function getProfileById(id: string): ProfileSpec {
  return PROFILES.find((p) => p.id === id) ?? PROFILES[0];
}
