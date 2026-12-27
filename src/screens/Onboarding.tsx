import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { DEPARTMENTS, SUGGESTED_SKILLS, YEARS } from '../data/constants'
import { Button } from '../components/ui/button-clean'
import { TextField } from '../components/ui/text-field-clean'
import { Select } from '../components/ui/select-clean'
import { TagInput } from '../components/ui/tag-input-clean'
import { Switch } from '../components/ui/switch-clean'
import { Card, CardContent } from '../components/ui/card-clean'

type Step = 'identity' | 'skills' | 'team'

export function Onboarding() {
  const { profile, saveOnboarding, logOut } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('identity')
  const [name, setName] = useState(profile?.name ?? '')
  const [dept, setDept] = useState(profile?.dept ?? '')
  const [year, setYear] = useState(profile?.year ?? '')
  const [skills, setSkills] = useState<string[]>(profile?.skills ?? [])
  const [openToTeam, setOpenToTeam] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const toggleSkill = (skill: string) => {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : prev.length < 12 ? [...prev, skill] : prev
    )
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
    <div className="shell auth-shell">
      <div className="shell__center auth-center">
        <Card>
          <CardContent>
            <div className="stack">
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

              <Select
                label="Department"
                value={dept || null}
                options={DEPARTMENTS.map((department) => ({
                  value: department.id,
                  label: department.name
                }))}
                onChange={setDept}
                size="lg"
              />

              <Select
                label="Year"
                value={year || null}
                options={YEARS.map((item) => ({ value: item.id, label: item.name }))}
                onChange={setYear}
                size="lg"
              />
            </>
          ) : null}

          {step === 'skills' ? (
            <>
              <h1 className="heading" style={{ fontSize: 24 }}>
                Pick at least 3 skills
              </h1>
              <p className="small">Selected: {skills.length}</p>
              <TagInput
                label="Your skills"
                value={skills}
                onChange={setSkills}
                max={12}
                placeholder="Add a skill"
              />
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
              <Switch
                checked={openToTeam}
                onChange={(event) => setOpenToTeam(event.target.checked)}
                label="Show me in Looking for a team"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate('/chats?tab=friends&find=1')}
              >
                Add classmates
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
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
