import type { ReactNode } from 'react'
import { InputField, InputGroup } from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

export function FormGroup({ children }: { children: ReactNode }) {
  return <InputGroup className="w-full max-w-none">{children}</InputGroup>
}

export function FieldSelect({
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  placeholder?: string
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="pl-2.5 text-[13px] text-muted-foreground">{label}</div>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger placeholder={placeholder || '选择'} />
        <SelectContent>
          {options.map((opt, i) => (
            <SelectItem key={opt.value} index={i} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

export function TextAreaField({
  label,
  value,
  onChange,
  rows = 6,
  hint,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
  hint?: string
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="pl-2.5 text-[13px] text-muted-foreground">{label}</span>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'w-full resize-y rounded-lg bg-transparent px-2.5 py-2 text-[13px] text-foreground',
          'ring-1 ring-border outline-none placeholder:text-muted-foreground',
          'focus:bg-card'
        )}
      />
      {hint ? <span className="pl-2.5 text-[12px] text-muted-foreground">{hint}</span> : null}
    </label>
  )
}

export { InputField }
