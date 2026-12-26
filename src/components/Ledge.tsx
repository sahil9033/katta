import { Avatar } from './Avatar'

interface LedgeProps {
  /** Distinct people who posted or replied this week, newest first. */
  people: { name: string }[]
  /** How many distinct people were active. The ledge hides below 3. */
  count: number
}

/**
 * The ledge — the one decorative element in the app. A thick stone-coloured bar
 * with the avatars of people active this week sitting on it. Hidden when fewer
 * than three people were around.
 */
export function Ledge({ people, count }: LedgeProps) {
  if (count < 3) return null
  const shown = people.slice(0, 8)
  return (
    <div className="ledge" aria-label={`${count} here this week`}>
      <div className="ledge__bar" />
      <div className="ledge__people">
        <div className="ledge__who">
          {shown.map((person, i) => (
            <span key={`${person.name}-${i}`} className="avatar-ring">
              <Avatar name={person.name} />
            </span>
          ))}
        </div>
        <span className="ledge__count">{count} here this week</span>
      </div>
    </div>
  )
}
