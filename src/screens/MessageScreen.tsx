import { useState } from 'preact/hooks'
import { savedOf } from '../engine/index.ts'
import { kg } from '../format.ts'
import { draftMessage, messageKind } from '../message/message.ts'
import { useView, type View } from './context.ts'

function messageHeadline({ record, log }: View, kind: ReturnType<typeof messageKind>): string {
  if (kind === null) return 'Nothing to send. Everything is cold.'
  const last = log.find((entry) => entry.closedAt !== null)
  if (kind === 'light-back' && last) return `Tell the house ${kg(savedOf(last).kg)} was saved.`
  return `Send this and ${kg(record.firstGroupTotal.kg)} gets cooked in time.`
}

type CopyState = 'idle' | 'copied' | 'refused'
const COPY_LABEL: Record<CopyState, string> = {
  idle: 'Copy',
  copied: 'Copied',
  refused: 'Select the text to copy it',
}

export function MessageScreen() {
  const view = useView()
  const { record, estimate, session } = view
  const [edited, setEdited] = useState<string | null>(null)
  const [copyState, setCopyState] = useState<CopyState>('idle')
  const kind = messageKind(record)
  const headline = messageHeadline(view, kind)
  if (kind === null) {
    return (
      <main class="screen">
        <h1 class="headline" data-testid="headline">
          {headline}
        </h1>
        <p class="subline">When the light goes, the plan is written here.</p>
      </main>
    )
  }
  const draft = draftMessage(record, kind, {
    demo: session.isDemo,
    softening: estimate.kind === 'soft',
  })
  const text = edited ?? draft
  const canShare = typeof navigator.share === 'function'
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopyState('copied')
    } catch {
      setCopyState('refused')
    }
  }
  const share = async () => {
    try {
      await navigator.share({ text })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copy()
    }
  }
  return (
    <main class="screen message-screen">
      <h1 class="headline" data-testid="headline">
        {headline}
      </h1>
      <div class="message">
        <label for="message">
          {edited === null ? 'Written from the cook-first list' : 'Edited by you'}
        </label>
        <textarea
          id="message"
          rows={8}
          value={text}
          onInput={(event) => {
            setEdited(event.currentTarget.value)
            setCopyState('idle')
          }}
        />
        {edited !== null && (
          <button type="button" class="plain" onClick={() => setEdited(null)}>
            Put the written plan back
          </button>
        )}
      </div>
      <div class="buttons column screen-actions">
        <a
          class="button primary"
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
        >
          Send on WhatsApp
        </a>
        {canShare && (
          <button type="button" onClick={() => void share()}>
            Share
          </button>
        )}
        <button type="button" onClick={() => void copy()}>
          {COPY_LABEL[copyState]}
        </button>
        <p class="note">You press send in your own app.</p>
      </div>
    </main>
  )
}
