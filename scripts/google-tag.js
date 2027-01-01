// Cookieless public page views. Keep the container's automatic form and history
// listeners in a blank document so they never observe the application's forms.
(() => {
  if (!['https://brillaprep.org', 'https://www.brillaprep.org'].includes(location.origin)) return
  const pages = new Set(/* PUBLIC_PATHS */)
  const container = 'https://www.googletagmanager.com/gtm.js?id=GTM-5SQ8TBB9'
  let frame, previous, send, queue = [], source = ''
  try {
    const ref = new URL(document.referrer)
    if (ref.protocol === 'https:') source = ref.origin + '/'
  } catch { /* Direct visit. */ }

  function start() {
    const el = document.createElement('iframe')
    el.tabIndex = -1
    el.setAttribute('aria-hidden', 'true')
    el.style.cssText = 'position:fixed;bottom:0;left:0;width:1px;height:1px;opacity:0;border:0;pointer-events:none'
    el.title = 'Page measurement'
    el.referrerPolicy = 'no-referrer'
    el.src = '/google-measure'
    el.onload = () => {
      if (frame !== el || send || !queue.length) return
      const w = el.contentWindow
      if (w.location.pathname !== '/google-measure' || !w.document.querySelector('#measurement')) return
      // An empty measurement document would otherwise look fully scrolled to GA4.
      w.document.body.style.minHeight = '10000px'
      w.dataLayer = w.dataLayer || []
      w.gtag = function () { w.dataLayer.push(arguments) }
      w.gtag('consent', 'default', {
        analytics_storage: 'denied', ad_storage: 'denied',
        ad_user_data: 'denied', ad_personalization: 'denied'
      })
      w.gtag('set', {
        ...queue.shift(), allow_google_signals: false, allow_ad_personalization_signals: false,
        ads_data_redaction: true
      })
      w.gtag('js', new w.Date())
      const tag = w.document.createElement('script')
      tag.async = true
      tag.referrerPolicy = 'no-referrer'
      tag.src = container
      w.document.head.appendChild(tag)
      send = fields => w.gtag('event', 'page_view', { ...fields, send_to: 'G-N8C10EGXVG' })
      queue.forEach(send)
      queue = []
    }
    frame = el
    document.body.appendChild(el)
  }

  function route() {
    const { pathname, search, hash } = location
    if (!pages.has(pathname) || /[=@]/.test(hash) ||
        [...new URLSearchParams(search).keys()].some(k => /token|code|state|reference|trxref|email|password|secret|session/i.test(k))) {
      frame?.remove()
      frame = previous = send = undefined
      queue = []
      source = ''
      return
    }
    if (previous === pathname) return
    const fields = {
      page_location: location.origin + pathname,
      page_referrer: source,
      page_title: pathname === '/' ? 'Brilla Prep' : 'Brilla Prep | ' + pathname.split('/').filter(Boolean).join(' / ').replaceAll('-', ' ')
    }
    previous = pathname
    source = fields.page_location
    if (send) send(fields)
    else {
      queue.push(fields)
      if (!frame) start()
    }
  }
  // React Router navigations do not create new documents.
  addEventListener('DOMContentLoaded', () => {
    for (const key of ['pushState', 'replaceState']) {
      const original = history[key]
      history[key] = function (...args) {
        const result = original.apply(this, args)
        route()
        return result
      }
    }
    addEventListener('popstate', route)
    addEventListener('hashchange', route)
    route()
  }, { once: true })
})()
