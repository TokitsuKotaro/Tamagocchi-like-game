interface DeathNoticeProps {
  open: boolean
  petName: string
  onRestart: () => void
}

export function DeathNotice({ open, petName, onRestart }: DeathNoticeProps) {
  if (!open) return null

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#2b2b3b]/80 p-6"
      role="alertdialog"
      aria-modal="true"
      aria-label="おほしさまに なったよ"
    >
      <div className="flex w-full max-w-xs flex-col items-center gap-3 rounded-3xl border-4 border-[#f7e8d0] bg-[#fdf6ec] p-6 text-center shadow-2xl">
        <p className="text-5xl" aria-hidden="true">
          🌟
        </p>
        <p className="text-xl font-bold text-[#6b4f3a]">おほしさまに なったよ</p>
        <p className="text-sm leading-relaxed text-[#8a6a52]">
          {petName}は そらの おほしさまに なって
          <br />
          いつも みまもってくれているよ。
        </p>
        <p className="text-xs text-[#8a6a52]">ずかんは そのまま のこるよ。</p>
        <button
          type="button"
          onClick={onRestart}
          className="mt-1 h-14 w-full rounded-2xl bg-[#f2b8c6] text-base font-bold text-[#6b4f3a] shadow active:scale-95"
        >
          あたらしい タマゴを むかえる
        </button>
      </div>
    </div>
  )
}
