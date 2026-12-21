// One decision per document, including when a callback is later cleaned up.
let checked = false

export async function countPageview() {
  if (checked) return
  checked = true
  const website = import.meta.env.VITE_UMAMI_WEBSITE_ID?.trim()
  if (
    !import.meta.env.PROD ||
    import.meta.env.MODE !== 'production' ||
    !website ||
    location.origin !== 'https://clips.bamboechop.at' ||
    (location.pathname !== '/' && location.pathname !== '/index.html')
  )
    return

  try {
    await fetch('https://insights.bamboechop.at/api/send', {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'event',
        payload: { website, hostname: 'clips.bamboechop.at', url: '/' },
      }),
    })
  } catch {
    // Blocking, network failures and CORS errors need no retry or diagnostics.
  }
}
