import { departmentById } from '../data/constants'
import type { TeamSeat } from '../data/types'

interface BenchProps {
  seats: TeamSeat[]
  onTapEmptySeat?: (seatIndex: number, seat: TeamSeat) => void
  disabled?: boolean
}

function initials(name?: string | null): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/**
 * Signature <Bench>: a row of seats standing on a 5px ink ledge.
 * Used ONLY on team posts, the team list, team detail, and the team composer.
 */
export function Bench({ seats, onTapEmptySeat, disabled }: BenchProps) {
  return (
    <div className="bench" aria-label="Team bench">
      <div className="bench__seats">
        {seats.map((seat, idx) => {
          if (seat.uid) {
            const color = departmentById(seat.dept ?? undefined)?.cssVar ?? 'var(--ink)'
            return (
              <div
                key={`${idx}-${seat.uid}`}
                className="bench__seat bench__seat--filled"
                style={{ background: color }}
                title={`${seat.name ?? 'Member'} (${seat.role})`}
              >
                <span>{initials(seat.name)}</span>
              </div>
            )
          }

          return (
            <button
              key={`empty-${idx}`}
              type="button"
              className="bench__seat bench__seat--empty"
              onClick={() => onTapEmptySeat?.(idx, seat)}
              disabled={disabled || !onTapEmptySeat}
              title={`Join as ${seat.role}`}
            >
              <span>{seat.role || 'Anyone'}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
