import { Badge, type BadgeTone } from './ui/badge'
import { departmentById, type DeptId } from '../data/constants'

const TONE: Record<DeptId, BadgeTone> = {
  COMP: 'info',
  IT: 'success',
  AIML: 'danger',
  ECS: 'warning',
  MECH: 'purple'
}

export function DepartmentTag({ id }: { id?: string | null }) {
  const dept = departmentById(id ?? undefined)
  if (!dept) return null
  return (
    <Badge tone={TONE[dept.id]} dot>
      {dept.short}
    </Badge>
  )
}
