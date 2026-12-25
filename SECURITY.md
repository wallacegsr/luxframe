# Security

## Reporting a problem

Please report security problems privately, not in a public issue: on this
repository's **Security** tab, choose **Report a vulnerability**. Say what you
found, which version it's in (HACS shows it, and so does the browser's
console), and how to see it happen.

Fixes go into the latest version, so please check it's still there after
updating.

## What LuxFrame can and can't protect

LuxFrame runs inside Home Assistant's own page, signed in as whoever is signed
in there. It has no server, account or password of its own, and sends nothing
anywhere but your Home Assistant, apart from pictures whose addresses you put
in its config yourself. The one exception is [Santa](README.md#santa): while
there's a Santa page or tile on the dashboard, the tablet asks Google's Santa
Tracker for his route. It sends nothing about your home, though Google sees the
address the request comes from, as any website does.

So what a wall tablet can do is up to the user it's signed in as:

- **Give a wall tablet its own user, and don't make it an administrator.**
  Anyone at the tablet can do whatever that user can. Edits made by a user who
  isn't an administrator stay on that tablet; an administrator's are saved for
  everyone who uses the dashboard.
- **`lock_editing` isn't a lock on the house.** It stops a passer-by who holds
  a tile from rearranging the dashboard. It doesn't limit what the tiles
  control, and someone who can type an address can get past it.
- **Neither is `pin`.** It keeps children and guests from editing and from the
  devices you choose, on LuxFrame's own controls. It's kept as plain text in
  the dashboard's config, which every Home Assistant user who can open the
  dashboard can read, and Home Assistant never checks it. Don't use a PIN that
  opens anything else.
- **An alarm asks for its code** when Home Assistant says it has one. A lock
  asks only for a second tap, and the `pin` if you list it there, so leave a
  door off a tablet a visitor can reach if they mustn't open it.
