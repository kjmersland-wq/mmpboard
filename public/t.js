/*! MMP Board tracker. Usage:
 * <script defer src="https://mmpboard.com/t.js" data-site="YOUR_SITE_KEY"></script>
 * Custom events:  window.mmp("signup_completed", { plan: "pro" })
 * Click tracking: add data-mmp-click="Label" to any element (links to other sites are tracked automatically).
 * No storage: add data-storage="none" to store nothing on the device; visitors are then counted
 * with a daily rotating hash on the server instead.
 */
(function () {
  var script = document.currentScript
  if (!script) return
  var siteKey = script.getAttribute("data-site")
  if (!siteKey) return
  var endpoint = script.getAttribute("data-api") || new URL("/api/track", script.src).href
  var noStorage = script.getAttribute("data-storage") === "none"

  function visitorId() {
    if (noStorage) return null
    try {
      var id = localStorage.getItem("mmp_vid")
      if (!id) {
        id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, "")
        localStorage.setItem("mmp_vid", id)
      }
      return id
    } catch (e) {
      return null
    }
  }

  function send(type, name, metadata) {
    var body = JSON.stringify({
      site_key: siteKey,
      type: type,
      name: name || null,
      path: location.pathname + location.search,
      referrer: document.referrer || null,
      metadata: metadata || null,
      visitor_id: visitorId(),
    })
    if (navigator.sendBeacon && navigator.sendBeacon(endpoint, new Blob([body], { type: "text/plain" }))) return
    fetch(endpoint, { method: "POST", body: body, keepalive: true, headers: { "Content-Type": "text/plain" } }).catch(function () {})
  }

  var lastPath = null
  function pageview() {
    if (location.pathname === lastPath) return
    lastPath = location.pathname
    send("pageview")
  }

  // Single-page apps
  var push = history.pushState
  history.pushState = function () {
    push.apply(this, arguments)
    pageview()
  }
  window.addEventListener("popstate", pageview)

  document.addEventListener(
    "click",
    function (e) {
      var el = e.target && e.target.closest ? e.target.closest("[data-mmp-click], a[href]") : null
      if (!el) return
      var label = el.getAttribute("data-mmp-click")
      if (label) return send("click", label)
      if (el.host && el.host !== location.host) send("click", "Outbound: " + el.host, { href: el.href })
    },
    true
  )

  window.mmp = function (name, metadata) {
    send("custom", name, metadata)
  }

  pageview()
})()
