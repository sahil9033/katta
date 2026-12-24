import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { DepartmentPicker, YearPicker } from '../components/Pickers'

type Step = 'name' | 'department' | 'year'

/** One question per screen: name, then department, then year. */
export function Onboarding() {
  const { profile, saveOnboarding, logOut } = useAuth()
  const [step, setStep] = useState<Step>('name')
  const [name, setName] = useState(profile?.name ?? '')
  const [department, setDepartment] = useState(profile?.department ?? '')
  const [year, setYear] = useState(profile?.year ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const total = 3
  const index = step === 'name' ? 1 : step === 'department' ? 2 : 3

  const next = async () => {
    setError(null)
    if (step === 'name') {
      if (!name.trim()) return setError('Enter your name.')
      setStep('department')
    } else if (step === 'department') {
      if (!department) return setError('Pick your department.')
      setStep('year')
    } else {
      if (!year) return setError('Pick your year.')
      setBusy(true)
      try {
        await saveOnboarding({ name: name.trim(), department, year })
      } catch {
        setError('Could not save your details. Try again.')
        setBusy(false)
      }
    }
  }

  const back = () => {
    setError(null)
    if (step === 'year') setStep('department')
    else if (step === 'department') setStep('name')
  }

  return (
    <div className="app">
      <div className="screen stack stack--3">
        <p className="small">
          Step {index} of {total}
        </p>

        {step === 'name' ? (
          <>
            <h1 className="large-title">What is your name?</h1>
            <input
              className="field"
              type="text"
              autoComplete="name"
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && next()}
              autoFocus
            />
          </>
        ) : null}

        {step === 'department' ? (
          <>
            <h1 className="large-title">Which department?</h1>
            <DepartmentPicker value={department} onChange={setDepartment} />
          </>
        ) : null}

        {step === 'year' ? (
          <>
            <h1 className="large-title">Which year?</h1>
            <YearPicker value={year} onChange={setYear} />
          </>
        ) : null}

        {error ? (
          <p className="error-text" role="alert">
            {error}
          </p>
        ) : null}

        <div className="stack" style={{ marginTop: 'auto' }}>
          <button className="btn" onClick={next} disabled={busy}>
            {step === 'year' ? (busy ? 'Saving…' : 'Finish') : 'Continue'}
          </button>
          {step !== 'name' ? (
            <button className="btn btn--ghost" onClick={back}>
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
