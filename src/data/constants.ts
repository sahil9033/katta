export type DeptId = 'COMP' | 'IT' | 'AIML' | 'ECS' | 'MECH'

export interface Department {
  id: DeptId
  short: string
  name: string
  nameMr: string
  cssVar: string
  colorLight: string
  colorDark: string
}

export const DEPARTMENTS: Department[] = [
  {
    id: 'COMP',
    short: 'Comp',
    name: 'Computer Engineering',
    nameMr: 'संगणक अभियांत्रिकी',
    cssVar: 'var(--comp)',
    colorLight: '#1D4ED8',
    colorDark: '#8FADFF'
  },
  {
    id: 'IT',
    short: 'IT',
    name: 'Information Technology',
    nameMr: 'माहिती तंत्रज्ञान',
    cssVar: 'var(--it)',
    colorLight: '#047857',
    colorDark: '#46D19D'
  },
  {
    id: 'AIML',
    short: 'AI&ML',
    name: 'CSE AI & ML',
    nameMr: 'संगणक विज्ञान आणि अभियांत्रिकी (एआय आणि एमएल)',
    cssVar: 'var(--aiml)',
    colorLight: '#A81E63',
    colorDark: '#FF85B5'
  },
  {
    id: 'ECS',
    short: 'ECS',
    name: 'Electronics & Computer Science',
    nameMr: 'इलेक्ट्रॉनिक्स आणि संगणक विज्ञान',
    cssVar: 'var(--ecs)',
    colorLight: '#B23A06',
    colorDark: '#FF9B63'
  },
  {
    id: 'MECH',
    short: 'Mech',
    name: 'Mechatronics',
    nameMr: 'मेकाट्रॉनिक्स अभियांत्रिकी',
    cssVar: 'var(--mech)',
    colorLight: '#6D28D9',
    colorDark: '#BEA2FF'
  }
]

export interface YearDef {
  id: string
  name: string
  semesters: number[]
}

export const YEARS: YearDef[] = [
  { id: 'FE', name: 'First year', semesters: [1, 2] },
  { id: 'SE', name: 'Second year', semesters: [3, 4] },
  { id: 'TE', name: 'Third year', semesters: [5, 6] },
  { id: 'BE', name: 'Final year', semesters: [7, 8] }
]

export const ALL_SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8]

export const EMAIL_DOMAIN = 'pvppcoe.ac.in'
export const COLLEGE_NAME = 'PVPPCOE'

export const POST_TYPES = [
  { id: 'post', label: 'Post' },
  { id: 'doubt', label: 'Doubt' },
  { id: 'event', label: 'Event' },
  { id: 'team', label: 'Team' },
  { id: 'notes', label: 'Notes' },
  { id: 'notice', label: 'Notice' }
] as const

export const TEAM_KINDS = [
  { id: 'event', label: 'Event' },
  { id: 'mini_project', label: 'Mini project' },
  { id: 'study_group', label: 'Study group' },
  { id: 'sports', label: 'Sports' }
] as const

export const SUGGESTED_SKILLS = [
  'React',
  'TypeScript',
  'Python',
  'Java',
  'C++',
  'ML / AI',
  'UI/UX',
  'Figma',
  'Flutter',
  'Node.js',
  'Firebase',
  'Embedded / IoT',
  'CAD / SolidWorks',
  'Robotics',
  'Video editing',
  'Public speaking'
]

export function departmentById(id: string | undefined): Department | undefined {
  return DEPARTMENTS.find((d) => d.id === id)
}

export function yearById(id: string | undefined): YearDef | undefined {
  return YEARS.find((y) => y.id === id)
}

export function departmentLabel(id: string | undefined): string {
  return departmentById(id)?.short ?? id ?? ''
}
