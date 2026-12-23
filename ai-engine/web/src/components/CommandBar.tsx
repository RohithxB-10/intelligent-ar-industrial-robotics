import { useState } from 'react'
import type { FormEvent } from 'react'
import { SendIcon, SparkleIcon } from './icons'

interface CommandBarProps {
  onSubmit: (command: string) => void
}

export function CommandBar({ onSubmit }: CommandBarProps) {
  const [value, setValue] = useState('')

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const command = value.trim()
    if (!command) return
    onSubmit(command)
    setValue('')
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="glass-panel flex w-full max-w-2xl items-center gap-2.5 rounded-full py-1.5 pl-4 pr-1.5"
    >
      <SparkleIcon className="h-4 w-4 shrink-0 text-amber-accent" />
      <input
        type="text"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-label="Ask or command"
        placeholder="Ask or command... (try 'xray', 'explode', 'vr', 'J5')"
        className="min-w-0 flex-1 border-none bg-transparent p-0 text-body-sm text-ink-light placeholder:text-ink-muted focus:ring-0"
      />
      <button
        type="submit"
        aria-label="Send command"
        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#171717] text-white transition-colors hover:bg-[#2b2b2b]"
      >
        <SendIcon />
      </button>
    </form>
  )
}
