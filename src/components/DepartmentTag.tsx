import { Badge } from './ui/badge-clean'
import { departmentById, type DeptId } from '../data/constants'

export function DepartmentTag({ id }: { id?: string | null }) {
  const dept = departmentById(id ?? undefined)
  if (!dept) return null
  return (
    <Badge tone="neutral">
      {dept.short}
    </Badge>
  )
}
