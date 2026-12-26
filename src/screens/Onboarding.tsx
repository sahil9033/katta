import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { DEPARTMENTS, SUGGESTED_SKILLS, YEARS } from '../data/constants'

type Step = 'identity' | 'skills' | 'team'

export function Onboarding() {
  const { profile, saveOnboarding, logOut } = useAuth()
  const [step, setStep] = useState<Step>('identity')
  const [name, setName] = useState(profile?.name ?? '')
  const [dept, setDept] = useState(profile?.dept ?? '')
  const [year, setYear] = useState(profile?.year ?? '')
  const [skills, setSkills] = useState<string[]>(profile?.skills ?? [])
  const [customSkill, setCustomSkill] = useState('')
  const [openToTeam, setOpenToTeam] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const toggleSkill = (skill: string) => {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : prev.length < 12 ? [...prev, skill] : prev
    )
  }

  const addCustomSkill = () => {
    const clean = customSkill.trim()
    if (!clean) return
    if (!skills.includes(clean)) setSkills((prev) => [...prev, clean])
    setCustomSkill('')
  }

  const next = async () => {
    setError(null)
    if (step === 'identity') {
      if (!name.trim()) return setError('Enter your name.')
      if (!dept) return setError('Pick your department.')
      if (!year) return setError('Pick your year.')
      setStep('skills')
      return
    }
    if (step === 'skills') {
      if (skills.length < 3) return setError('Pick at least 3 skills so teammates can find you.')
      setStep('team')
      return
    }
    setBusy(true)
    try {
      await saveOnboarding({
        name: name.trim(),
        dept,
        year,
        skills,
        openToTeam
      })
    } catch {
      setError('Could not save your profile. Try again.')
      setBusy(false)
    }
  }

  return (
    <div className="shell">
      <div className="shell__center" style={{ margin: '0 auto', borderLeft: '1px solid var(--line)' }}>
        <div className="pad stack">
          <p className="small">
            Step {step === 'identity' ? 1 : step === 'skills' ? 2 : 3} of 3
          </p>

          {step === 'identity' ? (
            <>
              <h1 className="heading" style={{ fontSize: 24 }}>
                Tell classmates who you are
              </h1>
              <div>
                <label className="label" htmlFor="ob-name">
                  Full name
                </label>
                <input
                  id="ob-name"
                  className="field"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div>
                <p className="label">Department</p>
                <div className="stack--1">
                  {DEPARTMENTS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className="btn btn--secondary"
                      style={{
                        justifyContent: 'flex-start',
                        borderColor: dept === d.id ? 'var(--ink)' : 'var(--line)',
                        borderWidth: dept === d.id ? 2 : 1
                      }}
                      onClick={() => setDept(d.id)}
                    >
                      <span className="dept-dot" style={{ background: d.cssVar }} aria-hidden="true" />
                      <span>{d.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="label">Year</p>
                <div className="row wrap">
                  {YEARS.map((y) => (
                    <button
                      key={y.id}
                      type="button"
                      className="btn btn--secondary btn--sm"
                      style={{
                        borderColor: year === y.id ? 'var(--ink)' : 'var(--line)',
                        borderWidth: year === y.id ? 2 : 1
                      }}
                      onClick={() => setYear(y.id)}
                    >
                      {y.id} · {y.name}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : null}

          {step === 'skills' ? (
            <>
              <h1 className="heading" style={{ fontSize: 24 }}>
                Pick at least 3 skills
              </h1>
              <p className="small">Selected: {skills.length}</p>
              <div className="row wrap">
                {SUGGESTED_SKILLS.map((s) => {
                  const selected = skills.includes(s)
                  return (
                    <button
                      key={s}
                      type="button"
                      className={selected ? 'btn btn--sm' : 'btn btn--secondary btn--sm'}
                      onClick={() => toggleSkill(s)}
                    >
                      {s}
                    </button>
                  )
                })}
              </div>
              <div className="row">
                <input
                  className="field"
                  placeholder="Add another skill"
                  value={customSkill}
                  onChange={(e) => setCustomSkill(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomSkill())}
                />
                <button type="button" className="btn btn--secondary" onClick={addCustomSkill}>
                  Add
                </button>
              </div>
            </>
          ) : null}

          {step === 'team' ? (
            <>
              <h1 className="heading" style={{ fontSize: 24 }}>
                Looking for a team?
              </h1>
              <p className="small">
                Students looking for hackathon, mini-project, or competition teammates can find you
                in Teams.
              </p>
              <button
                type="button"
                className="btn btn--secondary"
                style={{
                  justifyContent: 'flex-start',
                  borderColor: openToTeam ? 'var(--ink)' : 'var(--line)',
                  borderWidth: openToTeam ? 2 : 1
                }}
                onClick={() => setOpenToTeam(true)}
              >
                Yes, show me in Looking for a team
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                style={{
                  justifyContent: 'flex-start',
                  borderColor: !openToTeam ? 'var(--ink)' : 'var(--line)',
                  borderWidth: !openToTeam ? 2 : 1
                }}
                onClick={() => setOpenToTeam(false)}
              >
                Not right now
              </button>
            </>
          ) : null}

          {error ? (
            <p className="error-text" role="alert">
              {error}
            </p>
          ) : null}

          <button className="btn" onClick={next} disabled={busy}>
            {step === 'team' ? (busy ? 'Saving…' : 'Enter Katta') : 'Continue'}
          </button>

          {step !== 'identity' ? (
            <button
              className="btn btn--ghost"
              onClick={() => setStep(step === 'team' ? 'skills' : 'identity')}
            >
              Back
            </button>
          ) : (
            <button className="btn btn--ghost" onClick={logOut}>
              Log out
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
