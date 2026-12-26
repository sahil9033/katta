// Departments and years are stored as editable data so an admin can add or
// rename one without a code change. These values seed the `departments`
// collection on first run and act as the offline fallback.

import type { Katta } from './types'

export interface Department {
  id: string
  name: string
  nameMr: string
  code: string
  intake: number
  nba: boolean
  color: string
}

export const DEPARTMENTS: Department[] = [
  {
    id: 'COMP',
    name: 'Computer Engineering',
    nameMr: 'संगणक अभियांत्रिकी',
    code: 'COMP',
    intake: 120,
    nba: true,
    color: '#1D4ED8'
  },
  {
    id: 'IT',
    name: 'Information Technology',
    nameMr: 'माहिती तंत्रज्ञान',
    code: 'IT',
    intake: 120,
    nba: true,
    color: '#0F766E'
  },
  {
    id: 'AIML',
    name: 'Computer Science and Engineering (AI & ML)',
    nameMr: 'संगणक विज्ञान आणि अभियांत्रिकी (एआय आणि एमएल)',
    code: 'AIML',
    intake: 120,
    nba: false,
    color: '#7E22CE'
  },
  {
    id: 'ECS',
    name: 'Electronics and Computer Science',
    nameMr: 'इलेक्ट्रॉनिक्स आणि संगणक विज्ञान',
    code: 'ECS',
    intake: 120,
    nba: false,
    color: '#4D7C0F'
  },
  {
    id: 'MECH',
    name: 'Mechatronics Engineering',
    nameMr: 'मेकाट्रॉनिक्स अभियांत्रिकी',
    code: 'MECH',
    intake: 60,
    nba: false,
    color: '#BE123C'
  }
]

export interface YearDef {
  id: string
  name: string
  nameMr: string
  semesters: number[]
}

export const YEARS: YearDef[] = [
  { id: 'FE', name: 'First Year', nameMr: 'प्रथम वर्ष', semesters: [1, 2] },
  { id: 'SE', name: 'Second Year', nameMr: 'द्वितीय वर्ष', semesters: [3, 4] },
  { id: 'TE', name: 'Third Year', nameMr: 'तृतीय वर्ष', semesters: [5, 6] },
  { id: 'BE', name: 'Final Year', nameMr: 'अंतिम वर्ष', semesters: [7, 8] }
]

export const ALL_SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8]

export const EMAIL_DOMAIN = 'pvppcoe.ac.in'

export const POST_TYPES = [
  { id: 'post', label: 'Post' },
  { id: 'ask', label: 'Ask' },
  { id: 'event', label: 'Event' },
  { id: 'teamup', label: 'Team-up' },
  { id: 'notice', label: 'Notice' }
] as const

export const NOTE_TYPES = [
  { id: 'notes', label: 'Notes' },
  { id: 'paper', label: 'Old paper' },
  { id: 'lab', label: 'Lab manual' },
  { id: 'syllabus', label: 'Syllabus' }
] as const

export const COLLEGE_NAME = 'PVPPCOE'

export function departmentById(id: string | undefined): Department | undefined {
  return DEPARTMENTS.find((d) => d.id === id)
}

export function yearById(id: string | undefined): YearDef | undefined {
  return YEARS.find((y) => y.id === id)
}

export function departmentLabel(id: string | undefined): string {
  return departmentById(id)?.code ?? id ?? ''
}

/* ------------------------------------------------------------------ kattas */

/**
 * The Kattas every student sees. Campus and one per department always exist;
 * the rest are opt-in interest Kattas. Seeded into `kattas/{id}` on first run
 * so an admin can edit them in the console without a code change.
 */
export const CAMPUS_KATTA_ID = 'campus'

export const INTEREST_KATTAS: { id: string; name: string; about: string }[] = [
  { id: 'placements', name: 'Placements and internships', about: 'Openings, referrals and prep tips.' },
  { id: 'hackathons', name: 'Hackathons and projects', about: 'Find teammates and share what you built.' },
  { id: 'sports', name: 'Sports', about: 'Matches, trials and practice.' },
  { id: 'cultural', name: 'Cultural and fests', about: 'Fest planning, auditions and events.' },
  { id: 'lostfound', name: 'Lost and found', about: 'Lost something? Post it here.' }
]

export const KATTA_SEEDS: Katta[] = [
  {
    id: CAMPUS_KATTA_ID,
    type: 'campus',
    name: 'Campus',
    about: 'Everything happening at PVPPCOE.',
    deptId: null
  },
  ...DEPARTMENTS.map(
    (d): Katta => ({
      id: d.id,
      type: 'dept',
      name: d.name,
      about: `The ${d.name} katta.`,
      deptId: d.id
    })
  ),
  ...INTEREST_KATTAS.map(
    (k): Katta => ({ id: k.id, type: 'interest', name: k.name, about: k.about, deptId: null })
  )
]

export function kattaById(id: string | undefined): Katta | undefined {
  return KATTA_SEEDS.find((k) => k.id === id)
}

