import { departmentById } from '../data/constants'

export function DepartmentTag({ id, small }: { id: string; small?: boolean }) {
  const dept = departmentById(id)
  if (!dept) return null
  return (
    <span
      className="tag"
      style={{
        background: dept.color,
        fontSize: small ? '0.6875rem' : undefined
      }}
      title={dept.name}
      aria-label={dept.name}
    >
      {dept.code}
    </span>
  )
}
