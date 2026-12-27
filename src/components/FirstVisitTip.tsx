import { useState } from 'react'
import { Button } from './ui/button-clean'
import { Card, CardContent, CardHeader } from './ui/card-clean'

const TIP_KEY = 'katta_v3_tip_done'

const STEPS = [
  {
    title: 'Home photo feed & stories',
    body: 'See campus and department photo posts, 24-hour stories, and your notifications at the top.'
  },
  {
    title: 'Talk in Campus, Department & Friends',
    body: 'Switch between Campus channels, Department Doubts/Notes/Notices, and friend DMs in one tap.'
  },
  {
    title: 'Teams with the Bench',
    body: 'Tap any empty seat on a team bench to request a spot and join its private team space.'
  }
]

export function FirstVisitTip() {
  const [step, setStep] = useState(0)
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(TIP_KEY) === '1')

  if (dismissed) return null

  const finish = () => {
    localStorage.setItem(TIP_KEY, '1')
    setDismissed(true)
  }

  const current = STEPS[step]

  return (
    <div style={{ padding: '8px 16px 0' }}>
      <Card>
        <CardHeader
          title={`Quick tour (${step + 1}/3): ${current.title}`}
          action={
            <Button variant="ghost" size="sm" onClick={finish}>
              Skip
            </Button>
          }
        />
        <CardContent>
          <p className="small" style={{ marginBottom: 10 }}>
            {current.body}
          </p>
          <div className="row" style={{ gap: 8 }}>
            {step < STEPS.length - 1 ? (
              <Button size="sm" onClick={() => setStep((s) => s + 1)}>
                Next
              </Button>
            ) : (
              <Button size="sm" onClick={finish}>
                Got it
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
