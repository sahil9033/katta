import { departmentById } from '../data/constants'

export function DepartmentTag({ id }: { id?: string | null }) {
  const dept = departmentById(id ?? undefined)
  if (!dept) return null
  return (
    <span className="dept-badge">
      <span className="dept-dot" style={{ background: dept.cssVar }} aria-hidden="true" />
      <span>{dept.short}</span>
    </span>
  )
}
