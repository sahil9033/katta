import { describe, expect, it } from 'vitest'
import { notesDownloadUrl } from '../src/lib/notesDownload'

describe('notesDownloadUrl', () => {
  it('creates a direct download URL for recognized Drive file links', () => {
    expect(notesDownloadUrl('https://drive.google.com/file/d/file_123/view?usp=sharing')).toBe(
      'https://drive.google.com/uc?export=download&id=file_123'
    )
    expect(notesDownloadUrl('https://drive.google.com/uc?id=file_123')).toBe(
      'https://drive.google.com/uc?export=download&id=file_123'
    )
  })

  it('exports Google Docs and Sheets as PDFs and Slides through its PDF endpoint', () => {
    expect(notesDownloadUrl('https://docs.google.com/document/d/doc_123/edit')).toBe(
      'https://docs.google.com/document/d/doc_123/export?format=pdf'
    )
    expect(notesDownloadUrl('https://docs.google.com/spreadsheets/u/0/d/sheet_123/edit')).toBe(
      'https://docs.google.com/spreadsheets/d/sheet_123/export?format=pdf'
    )
    expect(notesDownloadUrl('https://docs.google.com/presentation/d/slides_123/edit')).toBe(
      'https://docs.google.com/presentation/d/slides_123/export/pdf'
    )
  })

  it('leaves unsupported or malformed links without a download URL', () => {
    expect(notesDownloadUrl('https://drive.google.com/open?id=file_123')).toBeNull()
    expect(notesDownloadUrl('https://example.com/file/d/file_123')).toBeNull()
    expect(notesDownloadUrl('javascript:alert(1)')).toBeNull()
    expect(notesDownloadUrl('not a URL')).toBeNull()
  })
})
