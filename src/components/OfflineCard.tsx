import { CloudDownload, Smartphone, WifiOff } from 'lucide-react'
import { promptInstall, usePwa } from '../lib/pwa'
import { Button, Card, cx } from './ui'

const STATUS = {
  ready: { title: 'Готово до роботи без інтернету', text: 'Усі питання й картинки збережено на цьому пристрої.' },
  loading: { title: 'Зберігаємо питання на пристрій…', text: 'Не закривай сторінку й не вимикай інтернет, поки тут не з’явиться «Готово».' },
  error: { title: 'Не вдалося зберегти все', text: 'Перевір інтернет і відкрий сторінку ще раз.' },
  unsupported: { title: 'Тут офлайн-режим недоступний', text: 'Відкрий сайт у звичайному вікні Chrome або Safari за адресою, що починається з https.' },
}

const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** Стан офлайн-режиму і встановлення на головний екран. */
export function OfflineCard() {
  const { offline, canInstall, installed } = usePwa()
  const ready = offline === 'ready'
  const Icon = ready ? WifiOff : CloudDownload
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3" role="status">
        <div className={cx('grid size-11 shrink-0 place-items-center rounded-2xl', ready ? 'bg-ok-soft text-ok' : offline === 'error' ? 'bg-bad-soft text-bad' : 'bg-accent-soft text-accent')}>
          <Icon className={cx('size-5', offline === 'loading' && 'animate-pulse')} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-bold">{STATUS[offline].title}</div>
          <p className="mt-0.5 text-sm text-ink-2">{STATUS[offline].text}</p>
        </div>
      </div>
      {!installed && canInstall && (
        <Button block className="mt-4" onClick={promptInstall} icon={<Smartphone className="size-5" />}>
          Встановити як апку
        </Button>
      )}
      {!installed && !canInstall && offline !== 'unsupported' && (
        <p className="mt-3 text-sm text-ink-3">
          {isIos
            ? 'Щоб додати іконку: у Safari натисни «Поділитися» → «На початковий екран». Потім один раз відкрий апку з іконки з інтернетом і дочекайся тут «Готово»: вона зберігає все окремо від Safari. Прогрес теж окремий — перенеси його через експорт та імпорт нижче.'
            : 'Щоб додати іконку: меню браузера → «Встановити» або «Додати на головний екран».'}
        </p>
      )}
    </Card>
  )
}
