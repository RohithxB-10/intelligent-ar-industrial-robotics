interface ToastProps {
  message: string
}

export function Toast({ message }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-toast-in fixed left-1/2 top-20 z-[60] -translate-x-1/2 rounded-full border border-[#2b2b2b] bg-[#171717] px-4 py-2 text-body-sm text-white shadow-[0_14px_34px_rgba(23,23,23,0.22)] xl:top-24"
    >
      <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-blue-400 align-middle" />
      {message}
    </div>
  )
}
