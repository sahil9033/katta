import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { DEPARTMENTS, SUGGESTED_SKILLS, YEARS } from '../data/constants'
import { Button } from '../components/ui/button'
import { TextField } from '../components/ui/text-field'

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
              <TextField
                id="ob-name"
                label="Full name"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />

              <div>
                <p className="label">Department</p>
                <div className="stack--1">
                  {DEPARTMENTS.map((d) => (
                    <Button
                      key={d.id}
                      variant={dept === d.id ? 'primary' : 'secondary'}
                      icon={
                        <span
                          className="dept-dot"
                          style={{ background: d.cssVar }}
                          aria-hidden="true"
                        />
                      }
                      style={{ justifyContent: 'flex-start' }}
                      onClick={() => setDept(d.id)}
                    >
                      {d.name}
                    </Button>
                  ))}
                </div>
              </div>

              <div>
                <p className="label">Year</p>
                <div className="row wrap">
                  {YEARS.map((y) => (
                    <Button
                      key={y.id}
                      size="sm"
                      variant={year === y.id ? 'primary' : 'secondary'}
                      onClick={() => setYear(y.id)}
                    >
                      {y.id} · {y.name}
                    </Button>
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
                    <Button
                      key={s}
                      size="sm"
                      variant={selected ? 'primary' : 'secondary'}
                      onClick={() => toggleSkill(s)}
                    >
                      {s}
                    </Button>
                  )
                })}
              </div>
              <div className="row">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <TextField
                    placeholder="Add another skill"
                    value={customSkill}
                    onChange={(e) => setCustomSkill(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomSkill())}
                  />
                </div>
                <Button variant="secondary" onClick={addCustomSkill}>
                  Add
                </Button>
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
              <Button
                variant={openToTeam ? 'primary' : 'secondary'}
                style={{ justifyContent: 'flex-start' }}
                onClick={() => setOpenToTeam(true)}
              >
                Yes, show me in Looking for a team
              </Button>
              <Button
                variant={!openToTeam ? 'primary' : 'secondary'}
                style={{ justifyContent: 'flex-start' }}
                onClick={() => setOpenToTeam(false)}
              >
                Not right now
              </Button>
            </>
          ) : null}

          {error ? (
            <p className="error-text" role="alert">
              {error}
            </p>
          ) : null}

          <Button loading={busy} onClick={next}>
            {step === 'team' ? (busy ? 'Saving…' : 'Enter Katta') : 'Continue'}
          </Button>

          {step !== 'identity' ? (
            <Button variant="ghost" onClick={() => setStep(step === 'team' ? 'skills' : 'identity')}>
              Back
            </Button>
          ) : (
            <Button variant="ghost" onClick={logOut}>
              Log out
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
