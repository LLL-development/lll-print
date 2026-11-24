import { useEffect, useId, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSubmit } from '../../lib/useSubmit'
import { Upload, X } from 'lucide-react'

import { data } from '../../lib/api/source'
import { formatMalaysiaDate } from '../../lib/dates'
import type { Job, JobFile } from '../../lib/types'
import { may, me } from '../../lib/access'
import '../../styles/confirm-order.css'
import '../../styles/production-tools.css'

/**
 * Artwork, laid out like canvas-F Artwork.html: the mockup picture (shown on
 * the job sheet) and the print file for the printer, up to 20 MB each.
 *
 * <p>A file is kept the moment it is chosen and gone the moment Remove is
 * pressed, so the board's Cancel and Save both just close the popup; the
 * footer keeps only Close.
 */

const KINDS: { kind: JobFile['kind']; title: string; what: string; hint: string; accept: string }[] = [
  { kind: 'mockup', title: 'Mockup', what: 'Picture of the design', hint: 'JPG or PNG. Shows on the job sheet.', accept: '.jpg,.jpeg,.png' },
  { kind: 'print', title: 'Print file', what: 'File for the printer', hint: 'PDF, AI or PNG. Up to 20 MB.', accept: '.pdf,.ai,.png' },
]

const LARGEST = 20 * 1024 * 1024

function size(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function ending(name: string): string {
  return name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toUpperCase() : 'FILE'
}

export function Artwork({ job, onClose }: { job: Job; onClose: () => void }) {
  const titleId = useId()
  const dialog = useRef<HTMLDivElement>(null)
  const held = useQueryClient()
  const [refused, setRefused] = useState<string | null>(null)
  // Anybody on Print Jobs sees the files; only Edit adds or removes them.
  const canEdit = may(me(), 'print_jobs', 'edit')

  const files = useQuery({ queryKey: ['job-files', job.id], queryFn: () => data.jobFiles(job.id) })

  useEffect(() => {
    dialog.current?.focus()
  }, [])

  const add = useSubmit({
    mutationFn: ({ kind, file }: { kind: JobFile['kind']; file: File }) => data.addJobFile(job.id, kind, file),
    onSuccess: () => {
      setRefused(null)
      void held.invalidateQueries({ queryKey: ['job-files', job.id] })
    },
    onError: (notKept: Error) => setRefused(notKept.message),
  })

  const remove = useSubmit({
    mutationFn: (fileId: number) => data.removeJobFile(job.id, fileId),
    onSuccess: () => void held.invalidateQueries({ queryKey: ['job-files', job.id] }),
    onError: (notRemoved: Error) => setRefused(notRemoved.message),
  })

  return (
    <div className="nq co aw">
      <div
        ref={dialog}
        className="dlg sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            onClose()
          }
        }}
      >
        <div className="ch">
          <div>
            <h1 id={titleId}>Artwork</h1>
            <p>{job.number} &middot; {job.jobTitle}</p>
          </div>
          <button type="button" className="cx" title="Close" aria-label="Close" onClick={onClose}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="cb2">
          {KINDS.map(one => {
            const theirs = (files.data ?? []).filter(file => file.kind === one.kind)
            return (
              <div key={one.kind} style={{ display: 'contents' }}>
                <div className="k2">{one.title}</div>
                {canEdit && (
                <label className="drop">
                  <Upload size={22} strokeWidth={1.8} aria-hidden="true" />
                  <div><b>{one.what}</b><span>{one.hint}</span></div>
                  <span className="pick">Choose file</span>
                  <input
                    type="file"
                    accept={one.accept}
                    disabled={add.isPending}
                    aria-label={`Choose ${one.title.toLowerCase()}`}
                    onChange={event => {
                      const file = event.target.files?.[0]
                      event.target.value = ''
                      if (file === undefined) {
                        return
                      }
                      if (file.size > LARGEST) {
                        setRefused('A file can be up to 20 MB.')
                        return
                      }
                      add.mutate({ kind: one.kind, file })
                    }}
                  />
                </label>
                )}
                {theirs.length > 0 && (
                  <div className="files">
                    {theirs.map(file => (
                      <div key={file.id} className="file">
                        <span className="thumb">{ending(file.fileName)}</span>
                        <div><b>{file.fileName}</b><span>{size(file.sizeBytes)} &middot; added {formatMalaysiaDate(file.addedAt)}</span></div>
                        {canEdit && <button type="button" className="rm2" disabled={remove.isPending} onClick={() => remove.mutate(file.id)}>Remove</button>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
          {add.isPending && <p className="none" role="status">Adding the file...</p>}
          {refused !== null && <p className="refused" role="alert">{refused}</p>}
        </div>

        <div className="cf">
          <span className="ref">{job.number}</span>
          <div className="acts"><button type="button" className="go" onClick={onClose}>Close</button></div>
        </div>
      </div>
    </div>
  )
}
