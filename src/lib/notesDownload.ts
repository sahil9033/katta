const FILE_ID = /^[A-Za-z0-9_-]+$/

export function notesDownloadUrl(link: string | null | undefined): string | null {
  if (!link) return null

  let url: URL
  try {
    url = new URL(link)
  } catch {
    return null
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

  if (url.hostname === 'drive.google.com') {
    const fileId = /\/file\/d\/([A-Za-z0-9_-]+)/.exec(url.pathname)?.[1]
    const directId = url.pathname === '/uc' ? url.searchParams.get('id') : null
    const id = fileId ?? directId
    if (!id || !FILE_ID.test(id)) return null

    const download = new URL('https://drive.google.com/uc')
    download.searchParams.set('export', 'download')
    download.searchParams.set('id', id)
    return download.toString()
  }

  if (url.hostname !== 'docs.google.com') return null

  const match = /\/(document|spreadsheets|presentation)\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)/.exec(
    url.pathname
  )
  if (!match || !FILE_ID.test(match[2])) return null

  const [, kind, id] = match
  if (kind === 'presentation') {
    return `https://docs.google.com/presentation/d/${id}/export/pdf`
  }

  const download = new URL(`https://docs.google.com/${kind}/d/${id}/export`)
  download.searchParams.set('format', 'pdf')
  return download.toString()
}
