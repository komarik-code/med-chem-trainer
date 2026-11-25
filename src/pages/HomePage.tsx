import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, Dna, FlaskConical, Play, PlayCircle, Trash2 } from 'lucide-react'
import { useQuizData } from '../lib/data'
import { useStore } from '../lib/store'
import { progressStore, sessionStore } from '../lib/progress'
import { aggregate, percent, plural } from '../lib/stats'
import { MODES, MODE_ORDER, abandonSession, categoryLabel, startSession } from '../lib/session'
import { CategoryCard } from '../components/CategoryCard'
import { groupBySubject, isBiology, subjectId } from '../lib/titles'
import type { Category, ProgressData } from '../lib/types'
import { ModeIcon, MODE_TONE } from '../components/ModeIcon'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { StreakChip } from '../components/Streak'
import { BackupReminder } from '../components/BackupReminder'
import { Card, ProgressBar, ProgressRing, SectionTitle, StatTile, cx } from '../components/ui'

export function HomePage() {
  const data = useQuizData()
  const progress = useStore(progressStore)
  const active = useStore(sessionStore)
  const nav = useNavigate()
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const all = data.categories.flatMap((c) => c.questions)
  const a = aggregate(all, progress)

  return (
    <div className="animate-in">
      <header className="flex items-end justify-between gap-3 pt-6 pb-5">
        <div>
          <p className="text-sm font-medium text-ink-3">Тренажер тестів</p>
          <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">ХімТренажер</h1>
        </div>
        <StreakChip />
      </header>

      <BackupReminder />

      {active && (
        <Card className="mb-4 flex items-center gap-3 border-accent/40 p-4">
          <div className={cx('grid size-11 shrink-0 place-items-center rounded-2xl', MODE_TONE[active.config.mode])}>
            <ModeIcon mode={active.config.mode} className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-bold">Незавершений тест</div>
            <div className="truncate text-sm text-ink-3">
              {MODES[active.config.mode].title} · {Object.keys(active.answers).length} з {active.questionIds.length}
            </div>
          </div>
          <button type="button" aria-label="Скасувати тест" onClick={() => setConfirmDiscard(true)} className="grid size-11 place-items-center rounded-xl text-ink-3 hover:bg-surface-2">
            <Trash2 className="size-5" />
          </button>
          <button type="button" onClick={() => nav('/quiz')} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink">
            <PlayCircle className="size-4" /> Далі
          </button>
        </Card>
      )}

      <Card className="p-4">
        <div className="flex items-center gap-4">
          <ProgressRing value={a.total ? a.seen / a.total : 0} size={92}>
            <div>
              <div className="text-xl font-extrabold tabular-nums">{percent(a.seen, a.total)}%</div>
              <div className="text-[10px] font-medium text-ink-3">пройдено</div>
            </div>
          </ProgressRing>
          <div className="min-w-0">
            <div className="text-2xl font-extrabold tabular-nums">{a.total}</div>
            <div className="text-sm text-ink-3">
              {plural(a.total, 'питання', 'питання', 'питань')} у {data.categories.length} {plural(data.categories.length, 'темі', 'темах', 'темах')}
            </div>
            <div className="mt-1 text-sm text-ink-2">
              Відповідали на <b className="tabular-nums">{a.seen}</b>
            </div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <StatTile label="Правильних" value={a.correct} tone="ok" />
          <StatTile label="Помилок" value={a.wrong} tone="bad" />
          <StatTile label="Повторити" value={a.review} tone="warn" />
        </div>
      </Card>

      <SectionTitle>Режими</SectionTitle>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {MODE_ORDER.map((m) => {
          const count = m === 'mistakes' ? a.review : null
          return (
            <button
              key={m}
              type="button"
              onClick={() => nav(`/setup/${m}`)}
              className="flex min-h-24 flex-col items-start justify-between rounded-card border border-line/60 bg-surface p-3.5 text-left shadow-card transition active:scale-[0.98]"
            >
              <div className="flex w-full items-start justify-between">
                <div className={cx('grid size-10 place-items-center rounded-xl', MODE_TONE[m])}>
                  <ModeIcon mode={m} className="size-5" />
                </div>
                {count !== null && count > 0 && <span className="rounded-full bg-bad px-2 text-xs leading-5 font-bold text-white tabular-nums">{count}</span>}
              </div>
              <div className="mt-3">
                <div className="text-[15px] leading-tight font-bold">{MODES[m].title}</div>
                <div className="mt-0.5 text-xs text-ink-3">{MODES[m].short}</div>
              </div>
            </button>
          )
        })}
      </div>

      <SectionTitle>Розділи</SectionTitle>
      <div className="flex flex-col gap-3">
        {groupBySubject(data.categories).map((g) => (
          <SubjectSection key={g.subject} subject={g.subject || 'Теми'} items={g.items} progress={progress} allCategories={data.categories} hasActive={!!active} onStart={(ids) => { if (startSession({ mode: 'all', categoryIds: ids, limit: null }, data)) nav('/quiz') }} />
        ))}
      </div>

      <ConfirmDialog
        open={confirmDiscard}
        title="Скасувати незавершений тест?"
        text={
          active ? (
            <>
              {MODES[active.config.mode].title}, {categoryLabel(active.config.categoryIds, data)}. Відповіді, які вже перевірені, залишаться в статистиці.
            </>
          ) : null
        }
        confirmLabel="Скасувати тест"
        cancelLabel="Залишити"
        danger
        onConfirm={() => {
          abandonSession()
          setConfirmDiscard(false)
        }}
        onCancel={() => setConfirmDiscard(false)}
      />
    </div>
  )
}

const OPEN_KEY = 'home-open-sections'

function readOpen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

/** Розділ (предмет) на головній — згортається, стан пам'ятається між візитами */
function SubjectSection({ subject, items, progress, allCategories, hasActive, onStart }: { subject: string; items: Category[]; progress: ProgressData; allCategories: Category[]; hasActive: boolean; onStart: (ids: string[]) => void }) {
  const [confirm, setConfirm] = useState(false)
  const start = () => (hasActive ? setConfirm(true) : onStart(items.map((c) => c.id)))
  const [open, setOpen] = useState(() => readOpen().includes(subject))
  const a = aggregate(items.flatMap((c) => c.questions), progress)
  const toggle = () => {
    const next = !open
    setOpen(next)
    const list = readOpen().filter((s) => s !== subject)
    localStorage.setItem(OPEN_KEY, JSON.stringify(next ? [...list, subject] : list))
  }
  const bio = isBiology(subject)

  return (
    <section>
      <Card className={cx('p-4', open && 'border-accent/40')}>
        <button type="button" onClick={toggle} aria-expanded={open} className="flex w-full items-center gap-3 text-left">
          <div className={cx('grid size-11 shrink-0 place-items-center rounded-2xl', bio ? 'bg-[#138a7a1a] text-[#138a7a]' : 'bg-[#5b5bd61a] text-[#5b5bd6]')}>
            {bio ? <Dna className="size-5" /> : <FlaskConical className="size-5" />}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-[16px] leading-snug font-bold">{subject}</h3>
            <div className="text-sm text-ink-3">
              {items.length} {plural(items.length, 'тема', 'теми', 'тем')} · {a.total} {plural(a.total, 'питання', 'питання', 'питань')} · пройдено {percent(a.seen, a.total)}%
            </div>
          </div>
          <ChevronDown className={cx('size-5 shrink-0 text-ink-3 transition-transform duration-200', open && 'rotate-180')} />
        </button>
        <ProgressBar className="mt-3 h-1.5" value={a.total ? a.seen / a.total : 0} />
        <button type="button" onClick={start} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink transition active:scale-[0.98]">
          <Play className="size-4" /> Пройти весь розділ · {a.total} {plural(a.total, 'питання', 'питання', 'питань')}
        </button>
      </Card>
      <ConfirmDialog
        open={confirm}
        title="Почати новий тест?"
        text="Незавершений тест буде скасовано. Відповіді, які вже перевірені, залишаться в статистиці."
        confirmLabel="Почати"
        cancelLabel="Залишити"
        onConfirm={() => {
          setConfirm(false)
          onStart(items.map((c) => c.id))
        }}
        onCancel={() => setConfirm(false)}
      />
      {open && (
        <div className="mt-3 flex flex-col gap-3 border-l-2 border-line/60 pl-3">
          {items.length > 1 && (
            <CategoryCard
              category={{ id: subjectId(subject), title: `${subject} (Усі теми разом)`, description: '', count: items.reduce((n, c) => n + c.count, 0), file: '', questions: items.flatMap((c) => c.questions) }}
              progress={progress}
              index={0}
            />
          )}
          {items.map((c) => (
            <CategoryCard key={c.id} category={c} progress={progress} index={allCategories.indexOf(c)} />
          ))}
        </div>
      )}
    </section>
  )
}
