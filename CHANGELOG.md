# Changelog

All notable changes to LuxFrame are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.41.2] - 2027-01-02

### Fixed

- Picking an entity in a card's own visual editor, such as the Advanced Camera Card's,
  no longer freezes the page and leaves a `- null` where the tile was. The same goes for
  a card in the quick panel, which lost its card.
- An empty entry among a page's tiles, a `- null` in YAML, no longer leaves the whole
  page blank. The other tiles show, and the entry is gone once an edit is saved.

## [0.41.1] - 2027-01-02

### Changed

- A `navigation` there isn't, such as a typo, is refused with the ones there are, as
  other settings are, rather than shown as dots.

### Fixed

- Without anything along the bottom, the time on a photos page, and the panel and
  button on Santa's, are clear of the line a phone draws along the bottom of its screen.
- The version in the corner of a clock page is clear of that line too, with page dots as
  well as without.
- On a phone, the ha-xbloom panel's tabs no longer cover the page dots or page bar, and
  take less room when there are neither.

## [0.41.0] - 2027-01-02

### Added

- Pages can go without anything along the bottom, neither dots nor a bar, and their
  tiles take the room: **None** under Customize → Pages → **Shown along the bottom**,
  or `navigation: none`. Pages still change with a swipe or the arrow keys.

### Fixed

- The last tiles on a long room or scenes page can be scrolled clear of the page bar,
  and on a phone, of the page dots.

## [0.40.2] - 2027-01-02

### Changed

- On a week calendar, a day with more on it than fits has smaller letters before
  anything is left out, and names go over as many lines as there's room for.
- In Storybook, a short, wide live weather tile has the hours in a slim strip along
  the bottom, more of them than before, rather than on a card over half of the view.
  What's coming is at the top right.

### Fixed

- A week calendar's events no longer run off the bottom of a day on a device that
  draws text larger than usual, as Android does when its font size is turned up. The
  words are measured as the device draws them.

## [0.40.1] - 2027-01-02

### Added

- A tile can go without its title, such as "Laundry" or a light's name, which leaves
  more room for the rest: **Show it on the tile** in its settings, or
  `show_name: false`.
- In Storybook, a calendar tile can go without the bar along the bottom that has the
  date and what's next: **Bar along the bottom** in its settings, or `footer: false`.
  The days of a week take the room, and show more of their events on a short tile.

### Fixed

- On a very short week calendar, a day's only event no longer gives way to "1 more",
  and how many more there are no longer spills out under the day.

## [0.40.0] - 2027-01-01

### Added

- The xBloom page, with xBloom Studio, has looks of its own in Storybook and Nothing,
  on its Brew, Recipes and Manual tabs. In Storybook it's a coffee bar, with the
  machine pouring as yours does, a glass that fills for each pour, the brew as a hill
  with a flag for every pour, and the coffees as bags on a shelf. In Nothing the
  weight is in a ring of dots, the pours and the brew are drawn in columns of them,
  and the grind and the water are a dial and bars to drag. Recipe details, the editor
  and Settings take the theme's colors.
- `machine_color` on the xBloom page, and **Machine color** in Customize: Storybook
  draws the machine in white, black, sage, sage and gold, white and black, or blue.

### Fixed

- On the xBloom page, a ratio such as 1:15.5 no longer spills out of its box on a
  narrow recipe card.

## [0.39.3] - 2027-01-01

### Fixed

- Dragging along the hours on a `live-weather` tile moves all of the times together,
  as far apart as ever. The one being dragged used to push its neighbors out, and was
  left between two gaps.
- Holding still on those hours, or on a slider on a tile, no longer starts editing in
  the middle of a drag.
- The hours on the weather page and in the weather's details can be dragged along with
  a mouse, which couldn't get to the last of them before.
- In Safari before 27.3, on an iPad as well, dragging no longer selects the text under
  it.

## [0.39.2] - 2027-01-01

### Fixed

- Lights in an area named after them, such as "Couch Light" in Couch, were all just
  "Light" on a `lights` tile, in the sheet it opens and in its settings. They have
  their whole names now, and in Storybook the lamps that go with them.
- The lists of devices in a tile's settings have the names Home Assistant does, room
  and all, so a device is where you'd look for it. Two with the same name say which
  room they're in, or else their entity id.
- Those lists no longer show a device twice when Home Assistant hides a switch behind
  the light made from it, and the lists of lights leave out a plug's own settings,
  such as its child lock.

## [0.39.1] - 2027-01-01

### Changed

- **+ Add tile** opens in about half the time, and the list stays quick while you
  scroll and type. It shows the first devices at once and the rest as you scroll to
  them, where it used to stop at 200.
- Pages do far less work each time something changes in Home Assistant, which a
  house with thousands of entities does all day long. With 3,000 of them, on a
  computer slowed down to stand in for a tablet, a page of widgets takes under a third
  of the time it did, and a page of tiles about a ninth.
- What moves on a page waits while its details or an editing sheet are open over it.

### Fixed

- Choosing a widget that asks which device starts at the top of that list, with its
  question and search in view, and **Back** goes to where you were.
- A `weather` tile with no `entity` shows the same weather as the weather page and
  the live weather tile do, when Home Assistant has more than one.
- A date that can't be read in a forecast or a calendar no longer stops the tile
  it's on.

### Security

- The PIN is also asked for when an action reaches one of its devices through a
  floor or a label, or names it among the states a scene is to set.
- A website opened by a tile's `url` action can no longer send the dashboard behind
  it to another address.

## [0.39.0] - 2027-01-01

### Added

- A tile for a few lights, `type: lights`, or **Lights** under Add tile → Widgets: a
  switch for each, and one for all of them. Give it an area, a light group or a list
  of lights. A tap on a light's name opens its controls, and a tap anywhere else a
  tile for each, to dim. It's drawn for every theme:
  - In Storybook there's a lamp for each along a wall, lit as its light is, and the
    lamp goes by the name: a couch, a TV, a buffet, a ladder, motion lights.
  - In Nothing a bulb in dots fills up as far as the lights are up, with how many
    are on.
- A tile with the weather as it is outside, moving: `type: live-weather`, or **Live
  weather** under Add tile → Widgets. It rains as hard as it's raining, and the sun
  or the moon is where it is in the sky. Drag along the hours ahead and the whole
  tile goes to that time. It can take the temperature, humidity and wind from sensors
  of your own, and it puts up lights at Christmas, fireworks at New Year and bats at
  Halloween. It's drawn for every theme: over the glass, over a cottage in Storybook,
  and on a display of dots in Nothing. The `weather` tile stays as it was.
- A tile for a door's lock, `type: lock`, or **Door lock** under Add tile → Widgets:
  locked or not and since when, with **Lock** and **Unlock**, which wants a second
  tap. Its picture goes by its name (a front, back or patio door, a garage, a gate, a
  shed, a car, a safe) or is one you choose, in every theme. With a sensor for the
  door the picture opens when it does, and the tile warns when it's locked while open.
  It says when the battery is low, too.
- The week ahead on a `calendar` tile, its days side by side with what's on each:
  `view: week`, or **Week** under Add tile → Widgets. It has as many days as it has
  room for, in one row or two, and lists them on a small tile. It can show each day's
  weather beside its date. It's drawn for every theme: between thin lines on the
  glass and in Home Assistant's, as pages pegged to a string in Storybook, and under
  dates in dots in Nothing.
- A calendar tile has settings on the tablet: what it shows, which calendars, and a
  color for each. In YAML a calendar can be `{entity, color}`, on the calendar page too.
- Seven more drawings in Storybook, for any tile: `front-door`, `back-door`,
  `patio-door`, `gate`, `shed`, `car` and `safe`.

### Changed

- In Nothing, pages are plain black in the dark and white in the light, as the cards
  are, in place of the blue and purple gradient, and the glass is gray. A wallpaper
  of your own stays, as does a Home Assistant theme's `luxframe-backdrop`. On white,
  titles, badges and the page dots are dark.

### Fixed

- Enter and the space bar open the calendar from its tile in the glass, as a tap does.

## [0.38.2] - 2027-01-01

### Fixed

- Sliders show a ring when a keyboard is on them, as buttons do: dimmers, volume,
  colors, numbers and the xBloom page's. They never had, as their own shadow
  replaced it.

## [0.38.1] - 2027-01-01

### Fixed

- In Nothing, the ring around what a keyboard is on is red, or white on a red card,
  instead of the accent color. A card with a picture shows one too.

### Security

- The tools LuxFrame is built and tested with have a fixed `ws`, after two
  advisories about it (CVE-2026-162250 and CVE-2026-162251). Vite, which carries
  a copy of its own, is updated with it. Neither was ever in `luxframe.js`.

## [0.38.0] - 2027-01-01

### Added

- A fourth theme, **Nothing**, under Customize → Look → Theme or `card_theme:
  nothing`: near-black or off-white cards with names and figures in dot-matrix
  type, and red for whatever is on. Every tile has a layout of its own for it:
  - Lights have a bar to drag, fans a bar in steps, and blinds and curtains slats
    that open as far as they are.
  - The thermostat is a dial of ticks, timers and laundry are rings of dots, and
    a sensor's past is a grid of them.
  - The weather tile shows the hours and days ahead from medium up, and the alarm
    can be armed and disarmed from a large tile.
  - It follows the light or dark setting, and leaves pop-ups, badges and the quick
    panel in glass, as Storybook does.
  - The look and most of the letters come from
    [nothing-card](https://github.com/messtt/nothing-card) by messtt.

## [0.37.0] - 2027-01-01

### Added

- A washer and dryer tile, under **Add tile → Widgets** or `type: laundry`. It says
  what each machine is doing, how long it has left and when it will be done, and
  then that the load is done, until you hold its machine to clear it. In Storybook
  it's a laundry room, with the washing turning behind the doors, and in the other
  themes two panels of glass.
  - Both are found by name: LG, Samsung, Bosch, Siemens, Miele and Whirlpool
    machines, template sensors, plugs that measure power, and helpers. Others can be
    chosen in the tile's settings.
  - With a toggle helper for a finished load, clearing it on one screen clears it on
    all of them.

## [0.36.1] - 2027-01-01

### Added

- In Storybook, a tile's drawing can be chosen: tap the tile while editing and
  pick one under Drawing, or set `drawing` in YAML, such as `string-lights`. Any
  of the 35 goes with any device.

### Changed

- Storybook gives a light with "deck", "patio", "terrace", "balcony" or the like in
  its name string lights, rather than a floor lamp.
- Areas such as Outdoor, Back Yard and Garden count as outside: their rooms are
  drawn as the deck, and so are their lights.

## [0.36.0] - 2027-01-01

### Added

- A second theme, Storybook, that draws every tile as a flat, animated scene.
  Choose it under Customize → Look → Theme, or with `card_theme: storybook`.
  - Each device has a drawing for what it is, what it's called and the room it's
    in, and it does what the device does: a lamp glows as bright as it's set, a fan
    turns at its speed, curtains stand as far open as they are, a record spins with
    the album's cover beside it.
  - Room tiles show the whole room at once, with the TV, the speaker, the vacuum,
    the heating, and someone asleep in the bed from 10 PM to 7 AM, while a sensor's
    on, or never. There are eleven: living, dining, kitchen, foyer, deck, kids,
    study, guest, master, washroom, and a plain one for anything else.
  - Weather, the sun and energy are a landscape under the sky as it is, and people
    are portraits, in gray while they're out.
  - Wider tiles have more in them, dark is night, and a yellow button is on and a
    brown one off. Pop-ups, badges and the quick panel stay glass.
- Room tiles for rooms that aren't areas in Home Assistant, with the devices you
  choose, and a setting for which kind of room each is.

### Changed

- Room tiles have a button each for the lights and the fan, the room's own icon,
  its temperature, and what's going on in it, such as heating or cleaning. Each
  device is found in the area, or chosen in the tile's settings.
- Customize → Look → Theme has the theme (LuxFrame, Storybook or Home Assistant)
  and its appearance (auto, light or dark) as two settings. `theme` in YAML works
  as before, `theme: ha` included.

## [0.35.1] - 2026-12-26

### Changed

- Santa's green panel is glass: you can see who's behind it. Over his village
  it's no wider than its words, so his reindeer are out in the open.

### Fixed

- The elf with the laptop in Santa's village broke up for five seconds in every
  fifteen. The flicker was in Google's original on purpose, but looked like a
  fault. He sits still now.

## [0.35.0] - 2026-12-25

### Added

- While Santa's home, before his flight or after, a tap on his page goes between
  his village and the North Pole, as it goes between following him and the whole
  world while he flies.

### Changed

- At the North Pole the reindeer potter about: a few steps across the ice, a look
  at you, a nose in the snow. Santa bobs up and down in his sleigh again.
- A tap to the whole world is forgotten once he lands, so the next flight starts
  with the map following him.

### Fixed

- On a phone, the button for the whole world covered when he gets to his next
  stop. It's only its icon there now.

## [0.34.0] - 2026-12-25

### Added

- Reindeer lead Santa's sleigh on its way round the world: two pairs galloping,
  with Rudolph in front, or one pair on a small tile. When he's home they're
  with him at the North Pole.

### Changed

- The day after Santa's flight it's his village again, with the countdown to
  next year's. The North Pole and "See you next year!" stayed until 1 January.

## [0.33.1] - 2026-12-24

### Added

- Any page's title can be hidden, as the xBloom page's could: turn off
  **Title** under **Customize → This page**, or set `show_title: false`. The
  heading goes, and the page's name in the page bar with it. A full-screen page,
  such as Santa's or the clock, has the switch while the bar shows names.

### Fixed

- With an empty title (`title: ''`) and no badges, Home, Calendar, Cameras and
  Scenes pages kept a gap where the title had been.

## [0.33.0] - 2026-12-24

### Added

- Santa, as a page and a tile. Until Christmas Eve it's his village, with a
  countdown to takeoff. Then it follows his sleigh round the world, live, by
  Google Santa Tracker's own route: where he's going, the gifts delivered, how
  far he is from your home and about when he'll be near. Tap the page for the
  whole world, with every stop he has made and those to come. **Preview** in its
  settings shows the whole flight in 25 minutes on any day.
- While there's a Santa on the dashboard, the tablet asks Google for his route.
  It's the one part of LuxFrame that uses the internet by itself, and it sends
  nothing about your home.
- His artwork is in a second file, `luxframe-santa.js`. HACS downloads it for
  you; installing by hand, copy it beside `luxframe.js`.

### Fixed

- In Spanish, minutes were written in Italian ("5 minuti").

## [0.32.0] - 2026-12-23

### Added

- LuxFrame in German, Spanish, French, Italian and Dutch, beside English. It
  follows the language in your Home Assistant profile, dates and numbers
  included; to use another, choose it under **Customize → Look → Theme →
  Language**, or set `language` in YAML (`en` keeps it in English). The
  translations were written by an AI model and haven't been checked by native
  speakers, so corrections are welcome.

## [0.31.0] - 2026-12-23

### Added

- Hold and double-tap actions for tiles: open the details, turn it on and off,
  run a scene or script, go to a page, ask Home Assistant, or do nothing. Set
  them in a tile's settings under **Hold and double tap**, or in YAML as
  `hold_action` and `double_tap_action`, in Home Assistant's own format.

### Changed

- Holding a page's title, or the space around its tiles, now starts editing on
  grid pages too.

## [0.30.0] - 2026-12-23

### Added

- Live video on the page: turn on **Live video** in a camera tile's settings,
  or for a whole Cameras page under **Customize → This page**. Up to four
  cameras play at once, and only while they can be seen.

### Changed

- A camera's own view and the pop-up at the door now always use Home
  Assistant's video player for a camera it can stream. Until something else on
  the dashboard had loaded that player, they could show as little as two
  pictures a second.

## [0.29.0] - 2026-12-23

### Added

- A PIN, under **Customize → Locks**: the frame asks for it before anyone
  edits the dashboard, and before using the devices you choose, wherever they
  are. It's for children and guests rather than burglars; the README says what
  it doesn't cover.
- **Ask for the PIN** in a tile's settings, once a PIN is set.

### Changed

- **Lock editing** has moved from **Customize → Pages** to **Customize →
  Locks**.

## [0.28.0] - 2026-12-23

### Added

- A camera at the door: give an alert a `camera`, and its live picture comes
  up over any page when a doorbell rings or someone's seen, then goes away by
  itself. `seconds` sets how long (30 unless you say), and in Kiosk Satellite
  it wakes the screen unless `wake: false`.
- Alerts work for things that happen rather than last: a doorbell's or
  camera's `event`, a `button` or an `input_button` raises a banner for 30
  seconds each time.
- Each alert has its own settings under **Customize → Alerts**, with its
  camera, how long it stays and its place in the list.
- Lights dim as you drag, on tiles, in the popover and in their details.
  `live_dimming: false`, or **Customize → Look → Tiles → Lights dim as you
  drag**, goes back to changing them when you let go.
- `lock_editing: true`, or **Customize → Pages → Lock editing**, stops a hold
  from starting editing. Add `?luxframe-edit` to the dashboard's address to
  edit it all the same.

### Changed

- Tiles answer at once: they show the press as your finger lands, and a light
  or switch shows on or off without waiting for Home Assistant. If Home
  Assistant refuses, the tile goes back to what it was.
- Much less work for the tablet. A change in Home Assistant now redraws only
  the page showing; the others catch up in quiet moments and as they slide
  in. Pulling down the quick panel no longer redraws the pages behind it.
- The first page appears sooner. It's drawn first and the rest follow, and
  the file is a quarter smaller.
- Off screen, cameras stop fetching stills, photos stop changing, and tapes,
  timers and other moving parts stop. Each picks up where it should when it
  comes back.
- `style: auto` checks a tablet's speed again after each update and while
  pages are swiped, instead of once ever.

### Fixed

- Two fingers resting on a tile no longer start editing.
- By touch, a tile's popover could close as soon as it opened.
- The analog clock's second hand ran fast while Home Assistant sent updates.
- A to-do item that couldn't be ticked off comes back to the list instead of
  disappearing from the tile, and other controls go back to what the device
  reports as soon as an action fails.

## [0.27.0] - 2026-12-16

### Added

- xBloom: a Today's cup card for the Brew tab, with Coffee Lab's suggestion
  for the day (bag, recipe, dose and why), and buttons to use it, see
  another, or hide it for today. It isn't on the page until you add it: hold
  a card to edit, then +. Hiding needs xBloom Studio 5.7 or newer.

### Changed

- xBloom: the brew graph shows where the machine's Bluetooth connection was
  lost, as a dashed line from the last reading to the next. It no longer
  draws a spike in the flow when the connection comes back, or marks a pour
  there that began unheard.

### Removed

- xBloom: the Taste buttons (Balanced, Less sour, Less bitter) on the Start
  brew card. Change the brew's grind by tapping Grind on the recipe card.

## [0.26.0] - 2026-12-05

### Added

- Wallpapers that follow the house: `backgrounds`, on a page or on the
  card, lists wallpapers with conditions, such as one for the night or for
  cozy mode, and the first met shows in place of `background`. Also under
  Customize → This page → Wallpaper and Customize → Look → Background.
- `tint: artwork` gives the glass the color of the artwork playing, and the
  wallpaper's while nothing plays. Customize → Look → Background has a
  **Glass tint** choice for it, for the wallpaper's color, or a color.
- Room pages, the scenes page and the home page's scenes in the editor:
  while editing, tap a device or scene to rename it, give it an icon or
  pictures, set **Stays on** for a scene, change what it shows or move it;
  **−** removes one and **+** adds one.
- Upload an icon from the device: the button at the end of an Icon field
  puts it in the media folder's `luxframe/icons`, at most 256px across.

### Changed

- The editing bar wraps onto a second row on a phone, rather than running
  off the screen.

## [0.25.0] - 2026-12-05

### Added

- Upload a picture from the device in any picture field: **Upload…** puts
  it in Home Assistant's media folder (a `luxframe` folder, or the one open
  under **Choose from media…**) without replacing one of the same name, and
  makes a large photo smaller first, at most 1920px along its longest side.
  For administrators, as Home Assistant allows.
- Pictures that follow the house in the editor: entity, switch and room
  tiles, and a room page's **This page**, list them under **Pictures that
  follow the house**, each shown while something is in a state, at a time
  of day or on days of the year, and checked in the order shown. Pictures
  with conditions only YAML can say keep them.

## [0.24.0] - 2026-12-05

### Added

- Icons of your own: a file's address works anywhere an icon goes, on
  tiles, badges, the page bar and quick panel buttons. An SVG takes the
  tile's colors and lights while it's on; a PNG is drawn as it is. The Icon
  fields in the editors take an address too, with a preview.
- `icon_off` on entity, switch and scene tiles, another icon while it's
  off. Also under **When it's off** in the tile's editor.
- A wallpaper for each page: `background` on a page, a picture or any CSS
  background, slides with the page, and the glass takes its color. Also
  under Customize → This page → Wallpaper.
- `media_image`, a picture shown when a speaker has no artwork or nothing is
  playing: on what's-playing tiles, in the quick panel and a speaker's
  details, and as the cassette's label. A now-playing tile's own `image`
  wins. Also under Customize → Look → Tiles.

### Changed

- The card's `background` takes a picture's address alone, such as
  `/local/wall.jpg` or one in the media folder, as well as CSS.

## [0.23.0] - 2026-12-05

### Added

- Pictures that follow the house: `images` can be a list of pictures with
  conditions, the first whose conditions are met showing, so a room can
  look cozy while a helper is on, festive at Christmas or lamplit in the
  evening. Entity, switch and room tiles and room pages take a list.
- A `date` condition, from one day of the year to another (`from: "12-01"`,
  `to: "01-06"`), for pictures and for showing tiles and badges.
- A room page shows its room's picture across the top, with the title and
  badges over it: its area's picture in Home Assistant, or `image`,
  `image_off` and `images`. `banner: false` leaves it out. Also under
  Customize → This page.
- Scenes that stay on: `active` names a toggle helper that lights a
  scene's button while it's on, and LuxFrame switches it as the scene runs;
  `scene_off` makes a second tap undo the scene. On scene tiles (under
  **Stays on** in the tile's editor), the scenes page and the home page.
- The home page's scenes can be objects, with a `name`, and an `image`
  shown as a small round picture on the scene's chip.

## [0.22.0] - 2026-12-05

### Added

- Pictures on tiles: `image` on an entity or switch tile shows a picture of
  your own behind its words, which turn white and sit at the bottom like a
  caption. `image_off` shows another while it's off (without one, the
  picture dims), `images` one for a state, such as `cleaning` or `open`, and
  `image_fit: contain` puts a cut-out in place of the icon instead. A
  picture can be in Home Assistant's `www` folder (`/local/…`) or its media.
  Entities on a room page take the same options.
- A room tile, and each room on the home page, shows the picture set for
  its area in Home Assistant, dimmed while its lights are off; `image` and
  `image_off` on a room tile show others.
- In a tile's editor, a **Picture** field with a preview and **Choose from
  media…**, which browses Home Assistant's media folders. A picture that
  doesn't load is pointed out under the field.

## [0.21.1] - 2026-12-03

### Fixed

- With `media_style: cassette`, the quick panel could run a little past the
  screen's height, so it scrolled and took two swipes up to put away. The
  tape now sizes itself to leave room for the rest, so the panel fits.

## [0.21.0] - 2026-12-03

### Added

- `media_style: cassette` shows what's playing in the quick panel and a
  speaker's details as a tape: the artwork is its label, the title is
  written across the top, and the reels turn while it plays, winding the
  tape across as the song goes on. A readout under it shows whether it's
  playing, the time and the speaker. Speakers and Library are unchanged.
  Also under Customize → Look → Tiles.

## [0.20.6] - 2026-11-30

### Fixed

- Under an HA theme, the dimming behind a popover or a detail sheet takes
  the theme's background color, rather than LuxFrame's own purple tint in
  dark mode. A `tint`, a `luxframe-tint` or a LuxFrame wallpaper still
  sets it.

## [0.20.5] - 2026-11-30

### Fixed

- The page bar and the page dots take the tiles' own glass, so they follow
  the theme, tint and HA theme as the tiles do, rather than a darker glass
  that showed LuxFrame's own purple under an HA theme.
- Under an HA theme, sheets and popovers take the theme's dialog or card
  background, and a flat style (as on a slower tablet) no longer swaps the
  theme's tile color for LuxFrame's own. `--luxframe-sheet` still wins.

## [0.20.4] - 2026-11-30

### Fixed

- A page with its title turned off, such as an xBloom page, shows its icon
  alone in the page bar, rather than its kind's name.

## [0.20.3] - 2026-11-30

### Fixed

- An untitled page of tiles shows its icon alone in the page bar, rather
  than "Tiles" under it.
- An Icon field says when Home Assistant has no icon by the name in it,
  such as mdi:house, and Enter takes the first match for a name only begun.
  Typing with the `mdi:` prefix finds icons by keyword too, so "mdi:house"
  suggests mdi:home.

## [0.20.2] - 2026-11-30

### Added

- `navigation: icons` shows the page bar's icons without their names, as
  "A bar of icons alone" under Customize → Pages.
- The Icon fields, for a page in the page bar and for a quick panel item,
  list the icons matching what you type: "cof" finds mdi:coffee and
  mdi:coffee-maker, and "cup" finds them by keyword. They search every icon
  Home Assistant has, with any custom icon sets.

## [0.20.1] - 2026-11-30

### Added

- A page's name in the page bar can differ from its title: `bar_name` names
  it in the bar alone, so a page with no title no longer shows as "Tiles".
  `in_bar: false` leaves a page out of the bar. Both are under Customize →
  This page.

## [0.20.0] - 2026-11-29

### Added

- Count badges: "3 lights on", "1 unlocked", "2 open", "1 playing", for
  the whole home or one area, hidden while there's nothing to count. A tap
  lists what's counted, with a button to turn them all off, lock them all
  or pause them all. Add one under **+ Badge**, or with `count: lights` in
  a badge's YAML.
- A page bar in place of the page dots, with `navigation: bar` or under
  Customize → Pages: each page's icon and name along the bottom, the one
  showing lit, to go straight to any page. Icons alone on a phone. A page's
  icon comes from the area its title names, or from words in its title
  ("Kitchen", "Garden"), or its kind; `icon` on a page, or This page in
  Customize, gives it another.
- Tiles show their shape, softly shimmering, until Home Assistant has sent
  its states, rather than "Not found"; so does a Home Assistant card while
  it's built, and the calendar tile while its events load. Badges wait until
  the states arrive. The shimmer stays still with reduced motion.

## [0.19.0] - 2026-11-29

### Added

- Tapping a light's, fan's, shade's, lock's or switch's tile shows its
  everyday controls in a popover beside the tile, with the page dimmed
  behind: brightness, speed or position, on and off, Open, Stop and Close,
  Lock or Unlock. A light group lists its lights, each with its own switch.
  **More controls** opens the full details, as a tap did before; anything
  else still opens them straight away.

### Changed

- Editing a tile's settings while editing the phone's layout changes the
  phone's: its size there, Move earlier and Move later in the phone's order,
  and **Hide on the phone** (or Show) beside Remove tile.

## [0.18.0] - 2026-11-29

### Added

- `tile_style: state` (Large state, under Customize → Look). Every tile reads
  the same way: an icon chip at the top left, where it is (or what it is, on
  a room page) over its name, and its state in large type at the bottom.
  Something that's on glows softly in its color, brighter for a brighter
  light. Short tiles, as on a phone, drop the small label to keep the name
  and state.
- A grid page lays itself out for a phone: two columns and five rows to a
  screen held upright (`phone_columns`, `phone_rows`), with the tablet's
  tiles in the tablet's order. While editing, **Tablet** and **Phone** in
  the bar pick which layout to change, on either device: on Phone, moving
  and resizing tiles changes the phone alone, and − leaves a tile off the
  phone rather than removing it. Each tile keeps that under `phone` (`size`,
  `order`, `hidden`).

### Fixed

- A page with a long row of badges no longer widens itself past the screen
  on a phone, pushing the pages after it out of place; the badges scroll in
  their row.

## [0.17.9] - 2026-11-22

### Changed

- Grid rows are never shorter than 120px. On a short screen, such as a phone
  on its side, the tiles stay readable and the page scrolls instead of
  shrinking every tile to fit. A tablet's rows are taller than that, so it's
  unchanged.
- A grid page with more rows than fit scrolls its tiles under the title and
  badges, and stops with the last row above the page dots rather than
  behind them.

### Fixed

- LuxFrame ends at the bottom of the screen when Home Assistant's header is
  showing. It measures where it starts rather than relying on the header's
  height reaching it, which on some screens (a phone in landscape, say) left
  the last row of tiles and the page dots below the screen.

## [0.17.8] - 2026-11-22

### Fixed

- A card tile could freeze the whole page, which the browser or Kiosk
  Satellite then reloaded over and over. It happened when a card set to
  stretch had something spilling a few pixels past its own edge, at a tile
  size where that made it just too tall: the tile shrank it, found it fit,
  let it fill again, and repeated without end. Such a card now stays shrunk
  until its tile changes size, and it's shrunk enough to fit what spills
  over too.

## [0.17.7] - 2026-11-19

### Changed

- xBloom: picking a different recipe, or saving changes to the picked one,
  turns Beans loaded off, so the beans are confirmed for each recipe before
  Start brew. A recipe dropping out of range and back doesn't count. This
  works with an input_boolean or switch; a binary_sensor is left alone.
- Dependabot keeps the GitHub Actions in the workflows up to date, weekly and
  grouped into one pull request.

## [0.17.6] - 2026-11-18

### Changed

- Dependencies updated: js-yaml 5 for the YAML fields in the editors, and
  Vite 8.3.8 for the build. YAML fields still take `<<` merges, as Home
  Assistant's own YAML does, and a date stays the text you typed rather than
  becoming a date.
- The release and validation workflows use actions/checkout 7 and
  actions/setup-node 7, still pinned to commits. The release turns the npm
  cache off explicitly.

## [0.17.5] - 2026-11-17

### Security

- Album art and other image addresses are escaped where they go into CSS, so
  a quote in an address a media player reports can't add styles of its own
  (covering the screen, say).
- The release and validation workflows pin each GitHub Action to a commit,
  don't keep the checkout's credentials, and the release no longer builds
  from the npm cache. The release is made with GitHub's own `gh` tool rather
  than a third-party action.
- The version in the browser console's start-up line is an argument, not part
  of the format string.

## [0.17.4] - 2026-11-16

### Changed

- The xBloom page's heading is one row instead of two, which gives the cards
  about a row more height. Brew, Recipes and Manual are one segmented
  control, Settings is a gear on the right, and In range and Connected are
  one chip.
- Disconnecting the machine is behind a popover on that chip, so a stray tap
  doesn't drop the connection. Connecting is still one tap.
- On a narrow screen the xBloom warning chip shows its mark alone; a tap
  still says what's wrong.

## [0.17.3] - 2026-11-16

### Changed

- On the xBloom page's Start brew card, loading the beans is a Beans loaded
  switch above the button rather than a note and a chip under it, marked
  while it's the one thing left to do. It reads Grounds loaded when the
  grinder's left out. Clear recipe is a quiet link under the button.

## [0.17.2] - 2026-11-16

### Changed

- The xBloom page's warning (no water, out of beans) is a chip in the middle
  of the heading instead of a banner across the page, so the cards keep their
  room. A tap shows the whole message.
- The empty-tank warning no longer shows while the machine's water source is
  set to something other than the tank.

### Fixed

- In Customize, the xBloom page's Title and Glow when ready switches did
  nothing.
- Changing a page's badge settings could drop other settings of that page
  that were off or empty.

## [0.17.1] - 2026-11-16

### Fixed

- On the xBloom page in the light theme, the stage names under the ring and
  the Disconnect button were hard to read. The stage names are now in the
  text color, with the accent on their dots, and Disconnect is a red button
  with white text.

## [0.17.0] - 2026-11-16

### Added

- A home page (`type: home`): the whole home at a glance. Chips sum up the
  lights, climate, security and speakers and open what they count; under
  them, a tile for every room, and scenes. It builds itself from Home
  Assistant's areas.
- Adding LuxFrame from Home Assistant's card picker now starts with pages
  made from your areas: the home page, a page of tiles for each of the first
  six rooms, the weather and a clock.
- Alerts: a banner on every page while something needs you, such as a door
  left open or the alarm going off. Set under Customize → Alerts, or with the
  new `alerts` option.
- New card, when adding a tile: any Home Assistant card, or any custom card
  you've installed, made from scratch and set up in its own visual editor.
  A card no longer has to be on another dashboard first.
- An accent color and a size for the whole frame, under Customize → Look
  (`accent` and `scale`).
- Customize can now set the xBloom page's "beans are in" entity and a
  weather or night page's weather entity, which needed YAML before.

### Changed

- The README's install steps lead with searching for LuxFrame in HACS, now
  that it's in the default catalog; the custom repository steps stay as a
  fallback. Its screenshots are new.
- Customize is laid out like a settings app. Its sections (This page,
  Pages, Quick panel, Look, Alerts) run down the side, each with a line on
  how it stands; the quick panel and the look are split into parts (Tabs,
  Pinned, Options; Theme, Tiles, Background); and settings sit as rows on
  cards, each choice showing its value and opening a short list. Pages and
  quick panel tabs are reordered by dragging, and a page's other actions
  (start here, hide, delete) are behind one ⋯ button in place of five.
- Editor sheets close with ✕, or go Back to the sheet they came from, so a
  sheet's Done no longer sits beside the frame's.
- On/off settings are one switch everywhere, in place of Show/Hide and
  On/Off pairs and the xBloom settings' single chip.
- The xBloom page looks like the rest of LuxFrame: the frame's font for
  names and numbers, the accent color where it had its own gold, card
  headings as small section labels, plain tabs, and card options that open
  in the middle like other sheets. `luxframe-serif` and
  `luxframe-xbloom-gold` in a theme still bring the old look back.
- In the xBloom settings, the mode reads "Home Assistant control" (it said
  "Ha control"), and Disconnect is marked in red.
- Buttons are in sentence case throughout: "Turn off", "Arm away",
  "Start brew".
- Temperatures read the same everywhere, a number and a degree sign: "21.5°".
- The page dots sit on a small capsule, so they stay readable over a page
  that scrolls under them.
- The thermostat's Fan, Preset and Swing labels match the section labels
  used everywhere else.

## [0.16.3] - 2026-11-15

### Changed

- The quick panel's widgets, when there's more than one, share one card
  with a tab for each along its top, in place of the row of icons above
  them. The card lines up with the column beside it, top and bottom, and
  Ask Home Assistant sits at the bottom of that column.

## [0.16.2] - 2026-11-11

### Added

- With xBloom Studio, the Start Brew card's edge glows gold once it's ready
  to brew, without card_mod; turn it off in Customize or with `glow: false`.
  `beans_loaded` names an entity, such as an input_boolean, that must be on
  too, and the card offers Beans are in to turn it on.

## [0.16.1] - 2026-11-11

### Added

- A live brew graph on the xBloom page's Brew tab, with xBloom Studio: the
  scale's weight as it pours, filling toward the recipe's water, each pour
  marked, and the flow in grams a second. Touch it to read any moment. After
  a brew it shows that brew until the next.
- The xBloom page's Brew and Manual tabs are cards you can move, resize and
  hide in edit mode, each set to shrink to fit or scroll. Customize sets the
  page's columns and rows, upright too, and its size. New options: `columns`,
  `portrait_columns`, `rows`, `portrait_rows`, `scale`, `brew` and `manual`.
- The xBloom page's title, with xBloom Studio, can be renamed under Pages or
  hidden in Customize, as `title` (empty for none).

### Changed

- With xBloom Studio, Coffee Lab's rating now shows in the machine card, and
  the next brew's coffee, taste and beans sit beside their names in a more
  compact Start Brew card. The Manual tab's grinder, pour and scale are cards
  too.

## [0.16.0] - 2026-11-11

### Added

- The xBloom page with xBloom Studio has the same four tabs as ha-xbloom's
  panel: Brew, Recipes, Manual and Settings. Recipes lists your recipes as
  cards to search and filter, each opening to its numbers and pours with Brew
  this, Edit, Duplicate, Archive, Delete and writing it to an Easy slot; New
  recipe and Edit open a recipe editor with each pour. Community searches
  xBloom's recipe hub and imports a recipe into yours. Manual runs the
  grinder, brewer and scale on their own. Settings has the connection, mode
  and units, the Easy slots, archived recipes, descaling and scale
  calibration how-tos, and the firmware. `tab` now works with xBloom Studio
  too. ha-xbloom's Pods and Store aren't included: xBloom Studio has neither.

### Changed

- The xBloom page's Brew tab, with xBloom Studio, is laid out like the
  ha-xbloom panel's: the weight in a ring that fills toward the recipe's
  water, the brew's stages, and a recipe card with a banner, a recipe picker,
  tiles for dose, ratio, water, grind and temperature, and the pours as
  numbered steps with their running total, temperature, flow rate, pattern
  and wait, then any bypass water. Tap Dose, Ratio or Grind to change it.

## [0.15.1] - 2026-11-11

### Added

- The xBloom page works with the xBloom Studio integration
  (Alshekhi/xbloom-studio), which has no panel of its own. With it, the page
  is LuxFrame's own view of the machine: the brew under way with Pause,
  Resume and Cancel; the grinder, brewer and scale screens; the bag of coffee,
  recipes, dose, ratio, grind, pours and taste for the next brew; Start Brew
  once the recipe is ready; Coffee Lab's rating after a brew; and a banner
  when the machine needs water or beans.

### Fixed

- Room and Scenes pages can be deleted under **Customize**, like every other
  page; before, they could only be hidden.
- The xBloom page names the integrations it works with when it finds neither,
  rather than suggesting an update.

## [0.15.0] - 2026-11-11

### Added

- An xBloom page, `type: xbloom`, shows the xBloom integration's own panel:
  Brew, Recipes, Manual and Settings, as in Home Assistant's sidebar. `tab`
  picks the tab it opens on, `theme` sets light or dark, and `backdrop: true`
  shows the frame's background behind it. It's also under Add page while
  editing.

## [0.14.3] - 2026-11-10

### Added

- A LuxFrame logo, and a README header with badges for stars, downloads, the
  latest release and the build.
- A Validate workflow that builds the card and runs HACS's checks on every
  push and daily, as HACS's default store requires.

## [0.14.2] - 2026-11-10

### Changed

- **Add tile** shows an icon beside each widget, room and dashboard card,
  where it showed a first letter.

## [0.14.1] - 2026-11-10

### Added

- The README opens with a short tour of every feature, with screenshots.
- `?icons` on the dev page draws icons where Home Assistant would, instead of
  first letters.

### Fixed

- Release notes keep nested lists nested.

## [0.14.0] - 2026-11-10

### Added

- Nine widget tiles, under **Add tile → Widgets** or in YAML:
  - an action button (`type: button`) that runs a script, scene, button or any
    action, and can ask for a second tap first;
  - a sensor (`type: sensor`): its value over a graph of the last day;
  - an alarm panel (`type: alarm`);
  - a timer (`type: timer`): a ring counting down, with start and pause;
  - people (`type: people`): who's home, and where everyone else is;
  - a vacuum (`type: vacuum`): what it's doing and its battery, with start
    and pause;
  - number and choice helpers (`type: number`, `type: select`), with a
    slider or their options;
  - energy now (`type: energy`): power flowing between solar, the grid, a
    battery and the home.
- Each opens fuller controls with a tap. A sensor shows 6 hours, a day or a
  week to read by touch, with its low, average and high. An alarm panel arms
  in each mode it offers and asks for its code on a keypad. A timer starts
  for a chosen time, pauses, adds a minute, finishes or cancels. A vacuum
  docks, stops, spot cleans, locates and sets its suction. A person shows where
  they are, since when, and their phone's battery. Energy now shows the flow
  large with each sensor's day.
- Existing tiles open more, too:
  - a camera shows itself large and live, with what its device senses;
  - the weather tile shows the next hours and the week;
  - the sun tile shows the day from dawn to dusk;
  - a to-do list adds items, ticks them back on, shows due dates and clears
    the done ones;
  - a room or calendar tile with no page of its own opens in a sheet.
- Picking a sensor, alarm panel, timer, vacuum, person, helper or button on
  the tablet gives it its own tile kind.

### Changed

- Buttons (`button`, `input_button`) run with a tap on their icon, like scenes
  and scripts.

## [0.13.1] - 2026-11-10

### Added

- Tap a photo tile or the photos page to skip: the right half goes to the next
  photo, the left half back through the ones already shown. A brief arrow
  shows which way, and the interval starts over.
- **Each photo for** also offers 15 minutes and an hour.

## [0.13.0] - 2026-11-10

### Added

- A light switch tile (`type: switch`, or **Add tile → Widgets → Light
  switch**): a tap anywhere turns the light on or off, a drag up or down dims
  it, and a dimmed light shows its level as a fill. Editing a light's or
  switch's tile, **A tap** turns any entity tile into one and back.
- **Add tile → Widgets → Camera** asks which camera and adds its tile.
- The photo tile and the photos page show an album from Immich, through Home
  Assistant's Immich integration: pick it under **Photos from** while editing,
  or name it with `album` in YAML. **Photos from** also sets the media folder,
  and **Each photo for** how long each photo shows.

## [0.12.0] - 2026-11-10

### Added

- `corner_radius`, also under Customize → Look, sets how round tiles, panels
  and sheets are, from square to round. It wins over the theme, so tiles stay
  rounded under an HA theme whose cards are square.
- Customize → Look sets how long the frame waits before going back to the
  start page, or turns that off (`home_after`).

### Changed

- The quick panel goes away with a swipe up from anywhere on it, tiles and the
  dock included, or on the dimmed strip below it. Sliders keep their drags, and
  a panel or list with more below still scrolls first.

## [0.11.0] - 2026-11-10

### Added

- `tile_style: corner`, also under Customize → Look, lays tiles out as
  Apple's Home app does: the icon in a circle at the top left, the name and
  state at the bottom left.
- Themes can set `luxframe-color-light`, `-fan`, `-switch`, `-lock`,
  `-cover` and `-media`, `luxframe-danger`, `luxframe-success`,
  `luxframe-control`, `luxframe-radius-s` and `luxframe-radius-icon`.

### Changed

- The quick panel pulls down from anywhere on a page that's scrolled to its
  top, not only from the band above the title. A page scrolled down still
  scrolls back up first; the band above the title works as before, however
  far the page is scrolled. Tiles with a drag of their own (a light's
  brightness, a shade) keep it, and a swipe across still turns the page.
- Icons of things that are on take a color by kind, as in Apple's Home app:
  lights yellow, fans light blue, switches green, locks blue, shades sky
  blue, speakers purple. Scenes and the rest keep the accent.
- One set of buttons everywhere: chips, pills and round buttons share one
  size, tint, press and focus look across tiles, details, the quick panel,
  the media sheet and the editor, with every button at least 44px to tap.
  Text settles on four sizes (13, 15, 17 and titles), corners on three
  radii, and motion on two durations.
- Details: the handle sits at the top, where a swipe down closes the sheet,
  and the status line sits under the name with the controls centered below.
- The hue and warmth sliders are the same height and shape as the filled
  ones.

### Fixed

- Editing a room, scenes, calendar or cameras page no longer puts the
  Customize bar over the page's title.

## [0.10.0] - 2026-11-08

### Added

- Tapping what's playing, on a tile or in the quick panel, opens the
  speaker's details: big artwork, a bar to drag through the song, shuffle,
  repeat, and volume with mute. Beside it are your speakers: tick one to play
  along, set each one's volume, or tap one to show it instead.
- With Music Assistant, a speaker's details also have a heart that adds the
  song to its favorites, what's up next, **Move here** to take the music,
  queue and all, to another speaker, and a library: your favorites,
  playlists, albums, artists and radio, and a search, each a tap from
  playing.
- A speaker in the quick panel's dock shows what's playing on it, with the
  artwork as its icon.

## [0.9.0] - 2026-11-08

### Added

- The quick panel has a dock: a row of glass icons along its top, each
  opening its own view on a stage under it. It can hold what's playing, a
  device's controls, any Home Assistant card, and any LuxFrame tile, such as
  a camera. Tap another icon to switch, or the open one to fold the stage
  away. Each item can have its own name and icon, open first when the panel
  comes down, and show only while Home Assistant's visibility conditions are
  met. Set it up under Customize → Quick panel, or with `quick_panel: dock:`.
  Out of the box the dock holds what's playing alone, which shows without an
  icon, as before.
- The quick panel grows and shrinks with what it shows, and scrolls when it's
  taller than the screen. Swiping up once it's at the end puts it away.
- `brightness: false` in `quick_panel`, or Customize → Quick panel, hides the
  screen brightness slider.

### Changed

- Up to eight tiles can be pinned to the quick panel, from four. Past four
  they wrap to a second row.

### Fixed

- A thermostat's details show round ▼ and ▲ buttons with the temperature
  centered between them. They were squeezed into tall ovals, with the
  temperature pushed off to the right.

## [0.8.8] - 2026-11-08

### Fixed

- Swiping up or down on a Home Assistant card tile scrolls the page again.
  Every card tile kept vertical swipes to itself, even one with nothing to
  scroll; now only a `fit: scroll` card scrolls, and past its ends the page
  scrolls on.

## [0.8.7] - 2026-11-08

### Fixed

- The update notice also catches an update when the dashboard's resource URL
  stays the same between versions, as one added by hand without
  `?hacstag=` does. It checks the file itself with the server, past the
  browser's saved copy, so the tablet's Reload loads the new version.

## [0.8.6] - 2026-11-08

### Changed

- Holding a badge for a second starts editing, as holding a tile does,
  instead of opening Home Assistant's dialog. A tap still opens its details.
- Every badge shows, on one line, as on a Home Assistant dashboard; when
  there are more than fit, the line scrolls sideways. Before, at most six
  showed, and they could wrap to a second line.

## [0.8.5] - 2026-11-08

### Added

- A page can place and style its badges its own way: `badge_align` and
  `badge_style` on the page win over the frame's, and Customize sets them
  under **This page**. Look still sets them for every page.
- Badges take Home Assistant's `show_name`, `show_state`, `show_icon` and
  `state_content`. `show_name: true` puts the name over the state, as Home
  Assistant's badges do. The badge editor sets them under **Shows** and
  **State shows**.

### Changed

- A badge for an event entity or a timestamp sensor shows how long ago it
  was, such as "29 minutes ago", instead of the full date and time.
- Pulling down for the quick panel is easier to catch: the whole band above
  the page title counts as the top edge, not just a thin strip, a pull starts
  after a smaller move, and a quick flick opens the panel however short it is.

### Fixed

- A stretched card tile gives the card the tile's exact height. Cards that
  size themselves by their height, such as Home Assistant's button card, now
  fill the tile instead of being shrunk with gaps at the sides, and keep their
  glow. A card that is still too tall shrinks to fit as before, and tries full
  size again when the tile changes size.

## [0.8.4] - 2026-11-08

### Changed

- A card tile with its own background (`glass: false`) shows the card's glow
  and shadow past the tile's edge, as on a dashboard, instead of cutting them
  off. `fit: scroll` and `fit: cover` still keep to the tile.

## [0.8.3] - 2026-11-08

### Added

- When a newer LuxFrame is installed through HACS, a notice offers to reload,
  so a kiosk tablet that never refreshes picks up the update. It checks soon
  after loading, every half hour and when the screen wakes; ✕ puts it away
  until the next version. It's hidden while editing.

### Fixed

- Starting or finishing editing keeps the page on screen. When Home
  Assistant moved LuxFrame as it laid the dashboard out again, the browser
  put the pages back at the first one, and LuxFrame took that for a swipe.
  It also stopped following the tablet turning after such a move.

## [0.8.2] - 2026-11-08

### Added

- A card tile's settings switch between **Visual editor**, the card's own
  editor as Home Assistant shows it, and **YAML**. Custom cards with an
  editor work too; a card without one opens in YAML.
- A badge's settings include its YAML, so visibility conditions, an action
  and an icon can be set on the tablet.

### Fixed

- After Done, the frame stays on the page that was being edited. Saving to
  the dashboard makes Home Assistant rebuild LuxFrame, which used to open on
  the start page.

## [0.8.1] - 2026-11-08

### Added

- `badge_align` (`left`, `center`, `right`) places the badges in the title
  bar, and `badge_style: plain` shows them with no background. Both are under
  Look in Customize.

## [0.8.0] - 2026-11-08

### Added

- Badges in the title bar of tile pages, rooms, Calendar, Cameras and Scenes:
  an entity's icon and short state ("21°"), set per page or for every page.
  A tap opens details, switches the entity (`tap: toggle`), or runs a scene,
  script, button or `action`, then shows Done; holding opens Home Assistant's
  dialog. They take visibility conditions. While editing, **+ Badge** adds
  one, and tapping one sets its name, tap, pages and place.

### Changed

- A room's `sensors` show as badges, which open their details when tapped.

## [0.7.0] - 2026-11-08

### Added

- Tiles honor Home Assistant's visibility conditions (`state`,
  `numeric_state`, `screen`, `user`, `time`, `and`/`or`/`not`): a tile shows
  only while they're met, and the tiles after it close up. A card copied from
  a dashboard keeps its `visibility`, and any tile can have its own. While
  editing, a hidden tile shows faded.
- A start page: `home: true` on a page, or ⌂ in Customize's list of pages.
  The frame opens on it and goes back to it when idle, instead of the first
  page.
- `fit: scroll` (**Scroll** in the tile editor) keeps a tall card full size
  and scrolls it inside its tile, as `stretch` used to.

### Changed

- A card tile taller than its tile shrinks to fit (`fit: stretch`, the
  default) instead of scrolling, so nothing is cut off on a tablet with
  shorter rows. It fills the tile again once there's room.

## [0.6.0] - 2026-11-07

### Added

- Pages can be renamed from Customize, straight in the list of pages: tile
  pages, rooms, Calendar, Cameras and Scenes, which show their name as a
  heading. Clearing a name brings back the default heading; a room keeps its
  name.
- **+ Blank page** (formerly **+ Tiles**) adds an empty page of tiles, turns
  to it and puts its name field ready to type in. Any page added from
  Customize is turned to.

### Changed

- The title field moved from Customize's This page section into the list
  of pages, where every page that has a heading can be named.

## [0.5.3] - 2026-11-07

### Fixed

- Swiping sideways on a Home Assistant card turns the page, as it does on
  LuxFrame's own tiles. A card taller than its tile used to keep the swipe
  for itself. Scrolling up and down inside the card works as before.
- The analog clock fits a tile that's wider than it is tall, such as on a
  landscape tablet, instead of running off the bottom.

## [0.5.2] - 2026-11-07

### Fixed

- A second save in a row could miss the dashboard and land on the tablet
  only ("LuxFrame couldn't find itself in the dashboard"), and a refresh then
  lost it. LuxFrame now treats what it saved as its starting point, and when
  its card in the dashboard has changed since it loaded, it saves over it:
  the only LuxFrame card on the dashboard, or the only one in the view on
  screen. The browser console lists what had changed.
- When the browser won't store a tablet-only save, LuxFrame says the change
  wasn't saved and stays in editing, instead of reporting it saved.

## [0.5.1] - 2026-11-07

### Changed

- `fit: cover` on Home Assistant's picture cards (`picture`,
  `picture-entity`, `picture-glance`, `picture-elements`) crops the picture
  to the tile's shape instead of scaling the whole card, so badges near the
  edges stay inside the tile. It follows the tile when it's resized or the
  tablet turns. A card with its own `aspect_ratio` is scaled as before.

## [0.5.0] - 2026-11-07

### Added

- `fit` for card tiles: `cover` scales the whole card to fill the tile and
  trims the edges, `contain` shows all of it centered, and `stretch` (the
  default) works as before. With `cover`, a picture card with badges fills
  its tile instead of leaving empty glass below the picture. The tile editor
  has the same choice under Fit.

## [0.4.0] - 2026-11-07

### Added

- Tiles can be any size: `size: 3x2` is three columns by two rows, up to the
  grid's width and 8 rows tall. The presets still work.
- While editing, each tile has a corner handle; drag it to resize the tile a
  column or row at a time.
- The tile editor has Width and Height steppers beside the presets.

## [0.3.1] - 2026-11-07

### Added

- Holding still for a second on a clock, weather, calendar, cameras, photos or
  night page, or on a room or scenes page around its tiles, starts editing, so
  Customize can be reached from every page.

## [0.3.0] - 2026-11-07

### Added

- **Add tile → From your dashboards** lists the cards on your dashboards; a
  tap copies one into a card tile, sized from its place in a sections view.

### Changed

- **Paste a card's YAML** moved from Widgets to the top of From your
  dashboards.

## [0.2.0] - 2026-11-07

### Added

- `card` tiles hold any Home Assistant card, custom cards included, on glass
  by default (`glass: false` keeps the card's own look). On the tablet,
  **Add tile → Home Assistant card** takes the card's YAML.
- Thermostat tiles show mode buttons on medium and large sizes.
- The thermostat panel adds fan modes, presets and swing where the thermostat
  has them.

### Changed

- Thermostat tiles stay glass instead of turning white while on. What it's
  doing ("Heat · Heating") shows in the mode's color, with a soft glow to
  match: orange for heat, blue for cool.
- A heat/cool thermostat's tile shows its range, such as 20–24.

## [0.1.0] - 2026-11-07

### Added

- `luxframe-card`: a full-height frame of pages you swipe between, with page
  dots, arrow keys and an idle return to page 1.
- Grid pages: `rows` × `columns` of tiles sized `s`, `w`, `m` or `l`, filling
  the screen. In portrait, `portrait_rows` keeps tiles close to square.
- Grid tiles: entity, thermostat (large target, ▼/▲, current temperature and
  area), weather, digital clock, and an analog clock drawn on the background.
- Clock, room and scenes pages.
- Entity tiles: icon centered over the name and the area, with the area
  dropped from the front of the name. Tap the icon to toggle, tap the name for
  details, and drag up or down to set a light's, shade's or fan's level. A
  running fan's icon spins at its speed. Locks and garage, door and gate
  covers only open their details. Holding a tile on a grid page starts
  editing; on room and scenes pages it opens the details.
- A dragged level stays on screen until the device reports it, for up to 5
  seconds, so fading bulbs don't jump back. Quick thermostat taps go to Home
  Assistant as one change.
- A frosted-glass default look inspired by visionOS: translucent blurred tiles
  on a soft gradient, white text, and bright tiles for things that are on, in
  light and dark variants.
- `background` option for your own wallpaper behind the pages, and `tint` for
  the glass color, which otherwise comes from the wallpaper's average color.
- Theming through Home Assistant: any HA theme can set `luxframe-*` variables,
  and `theme: ha` borrows the active HA theme's colors, corners, blur and font.
- Kiosk Satellite bridge: follows its theme, goes back to page 1 on wake, and
  fills the screen when HA's header is hidden.
- Version and commit stamped into the bundle and shown on the clock page.
- HACS metadata and a tag-triggered release workflow.
- Detail pages in LuxFrame's glass look for lights (brightness, white and
  color swatches, hue and warmth), fans (speed, presets, oscillation), shades
  (position, open, stop, close), thermostats (target or range, modes), locks
  and everything else. Unlocking and opening a garage, door or gate ask for a
  second tap. Close with ✕, a swipe down or Escape; ⋯ opens Home Assistant's
  own dialog.
- Editing on the tablet: hold a grid tile and the tiles wiggle. Drag to move,
  tap to resize, rename, change or remove, add tiles from a searchable list,
  and Customize pages (title, columns, rows, show/hide, order, add, delete),
  the theme, wallpaper and tint. Done saves to the dashboard for admins, and
  on that tablet for everyone else or on YAML dashboards.
- Suggested pages: one grid page for each Home Assistant area without one,
  built from the thermostat, lights, fans, shades, locks, switches, media and
  scenes in it.
- `hidden: true` on a page keeps it out of the frame.
- Quick panel, pulled down from the top edge or opened from its handle: now
  playing with previous / play-pause / next and volume (following whichever
  speaker is playing, Music Assistant first, or `media_player`), screen
  brightness, up to four pinned tiles, and Ask Home Assistant. Set it with
  `quick_panel` or under Customize.
- Screen brightness moves the backlight in Kiosk Satellite; elsewhere a dark
  veil dims the frame, remembered per tablet.
- Ask Home Assistant: hold the top edge, or tap Ask in the quick panel, and
  type a request to Assist. Follow-ups carry on the same conversation.
  `assist: false` hides it, and `assist: {agent_id}` picks the agent.
- Tiles: calendar (up next, or the month with busy days marked), now
  playing, camera stills, a photo slideshow from a media folder, sunrise and
  sunset, to-do lists you can tick off, and rooms (temperature and lights,
  with the icon switching the room's lights). Calendar and room tiles open
  their pages.
- Pages: weather (now, 12 hours, the week), a calendar agenda, cameras,
  full-screen photos with the time, and a dim night clock that drifts to
  spare the screen.
- Plain messages when something is missing, such as "No calendar" or "No
  photos in local/holiday".
- `style`: `glass`, `flat` (solid tiles, no blur), or `auto`, which goes flat
  on devices that can't blur or blur too slowly.
- The editor adds the new tiles (Widgets and Rooms) and pages (Weather,
  Calendar, Cameras, Photos, Night, Clock).

[Unreleased]: https://github.com/wallacegsr/luxframe/compare/v0.41.2...HEAD
[0.41.2]: https://github.com/wallacegsr/luxframe/compare/v0.41.1...v0.41.2
[0.41.1]: https://github.com/wallacegsr/luxframe/compare/v0.41.0...v0.41.1
[0.41.0]: https://github.com/wallacegsr/luxframe/compare/v0.40.2...v0.41.0
[0.40.2]: https://github.com/wallacegsr/luxframe/compare/v0.40.1...v0.40.2
[0.40.1]: https://github.com/wallacegsr/luxframe/compare/v0.40.0...v0.40.1
[0.40.0]: https://github.com/wallacegsr/luxframe/compare/v0.39.3...v0.40.0
[0.39.3]: https://github.com/wallacegsr/luxframe/compare/v0.39.2...v0.39.3
[0.39.2]: https://github.com/wallacegsr/luxframe/compare/v0.39.1...v0.39.2
[0.39.1]: https://github.com/wallacegsr/luxframe/compare/v0.39.0...v0.39.1
[0.39.0]: https://github.com/wallacegsr/luxframe/compare/v0.38.2...v0.39.0
[0.38.2]: https://github.com/wallacegsr/luxframe/compare/v0.38.1...v0.38.2
[0.38.1]: https://github.com/wallacegsr/luxframe/compare/v0.38.0...v0.38.1
[0.38.0]: https://github.com/wallacegsr/luxframe/compare/v0.37.0...v0.38.0
[0.37.0]: https://github.com/wallacegsr/luxframe/compare/v0.36.1...v0.37.0
[0.36.1]: https://github.com/wallacegsr/luxframe/compare/v0.36.0...v0.36.1
[0.36.0]: https://github.com/wallacegsr/luxframe/compare/v0.35.1...v0.36.0
[0.35.1]: https://github.com/wallacegsr/luxframe/compare/v0.35.0...v0.35.1
[0.35.0]: https://github.com/wallacegsr/luxframe/compare/v0.34.0...v0.35.0
[0.34.0]: https://github.com/wallacegsr/luxframe/compare/v0.33.1...v0.34.0
[0.33.1]: https://github.com/wallacegsr/luxframe/compare/v0.33.0...v0.33.1
[0.33.0]: https://github.com/wallacegsr/luxframe/compare/v0.32.0...v0.33.0
[0.32.0]: https://github.com/wallacegsr/luxframe/compare/v0.31.0...v0.32.0
[0.31.0]: https://github.com/wallacegsr/luxframe/compare/v0.30.0...v0.31.0
[0.30.0]: https://github.com/wallacegsr/luxframe/compare/v0.29.0...v0.30.0
[0.29.0]: https://github.com/wallacegsr/luxframe/compare/v0.28.0...v0.29.0
[0.28.0]: https://github.com/wallacegsr/luxframe/compare/v0.27.0...v0.28.0
[0.27.0]: https://github.com/wallacegsr/luxframe/compare/v0.26.0...v0.27.0
[0.26.0]: https://github.com/wallacegsr/luxframe/compare/v0.25.0...v0.26.0
[0.25.0]: https://github.com/wallacegsr/luxframe/compare/v0.24.0...v0.25.0
[0.24.0]: https://github.com/wallacegsr/luxframe/compare/v0.23.0...v0.24.0
[0.23.0]: https://github.com/wallacegsr/luxframe/compare/v0.22.0...v0.23.0
[0.22.0]: https://github.com/wallacegsr/luxframe/compare/v0.21.1...v0.22.0
[0.21.1]: https://github.com/wallacegsr/luxframe/compare/v0.21.0...v0.21.1
[0.21.0]: https://github.com/wallacegsr/luxframe/compare/v0.20.6...v0.21.0
[0.20.6]: https://github.com/wallacegsr/luxframe/compare/v0.20.5...v0.20.6
[0.20.5]: https://github.com/wallacegsr/luxframe/compare/v0.20.4...v0.20.5
[0.20.4]: https://github.com/wallacegsr/luxframe/compare/v0.20.3...v0.20.4
[0.20.3]: https://github.com/wallacegsr/luxframe/compare/v0.20.2...v0.20.3
[0.20.2]: https://github.com/wallacegsr/luxframe/compare/v0.20.1...v0.20.2
[0.20.1]: https://github.com/wallacegsr/luxframe/compare/v0.20.0...v0.20.1
[0.20.0]: https://github.com/wallacegsr/luxframe/compare/v0.19.0...v0.20.0
[0.19.0]: https://github.com/wallacegsr/luxframe/compare/v0.18.0...v0.19.0
[0.18.0]: https://github.com/wallacegsr/luxframe/compare/v0.17.9...v0.18.0
[0.17.9]: https://github.com/wallacegsr/luxframe/compare/v0.17.8...v0.17.9
[0.17.8]: https://github.com/wallacegsr/luxframe/compare/v0.17.7...v0.17.8
[0.17.7]: https://github.com/wallacegsr/luxframe/compare/v0.17.6...v0.17.7
[0.17.6]: https://github.com/wallacegsr/luxframe/compare/v0.17.5...v0.17.6
[0.17.5]: https://github.com/wallacegsr/luxframe/compare/v0.17.4...v0.17.5
[0.17.4]: https://github.com/wallacegsr/luxframe/compare/v0.17.3...v0.17.4
[0.17.3]: https://github.com/wallacegsr/luxframe/compare/v0.17.2...v0.17.3
[0.17.2]: https://github.com/wallacegsr/luxframe/compare/v0.17.1...v0.17.2
[0.17.1]: https://github.com/wallacegsr/luxframe/compare/v0.17.0...v0.17.1
[0.17.0]: https://github.com/wallacegsr/luxframe/compare/v0.16.3...v0.17.0
[0.16.3]: https://github.com/wallacegsr/luxframe/compare/v0.16.2...v0.16.3
[0.16.2]: https://github.com/wallacegsr/luxframe/compare/v0.16.1...v0.16.2
[0.16.1]: https://github.com/wallacegsr/luxframe/compare/v0.16.0...v0.16.1
[0.16.0]: https://github.com/wallacegsr/luxframe/compare/v0.15.1...v0.16.0
[0.15.1]: https://github.com/wallacegsr/luxframe/compare/v0.15.0...v0.15.1
[0.15.0]: https://github.com/wallacegsr/luxframe/compare/v0.14.3...v0.15.0
[0.14.3]: https://github.com/wallacegsr/luxframe/compare/v0.14.2...v0.14.3
[0.14.2]: https://github.com/wallacegsr/luxframe/compare/v0.14.1...v0.14.2
[0.14.1]: https://github.com/wallacegsr/luxframe/compare/v0.14.0...v0.14.1
[0.14.0]: https://github.com/wallacegsr/luxframe/compare/v0.13.1...v0.14.0
[0.13.1]: https://github.com/wallacegsr/luxframe/compare/v0.13.0...v0.13.1
[0.13.0]: https://github.com/wallacegsr/luxframe/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/wallacegsr/luxframe/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/wallacegsr/luxframe/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/wallacegsr/luxframe/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/wallacegsr/luxframe/compare/v0.8.8...v0.9.0
[0.8.8]: https://github.com/wallacegsr/luxframe/compare/v0.8.7...v0.8.8
[0.8.7]: https://github.com/wallacegsr/luxframe/compare/v0.8.6...v0.8.7
[0.8.6]: https://github.com/wallacegsr/luxframe/compare/v0.8.5...v0.8.6
[0.8.5]: https://github.com/wallacegsr/luxframe/compare/v0.8.4...v0.8.5
[0.8.4]: https://github.com/wallacegsr/luxframe/compare/v0.8.3...v0.8.4
[0.8.3]: https://github.com/wallacegsr/luxframe/compare/v0.8.2...v0.8.3
[0.8.2]: https://github.com/wallacegsr/luxframe/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/wallacegsr/luxframe/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/wallacegsr/luxframe/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/wallacegsr/luxframe/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/wallacegsr/luxframe/compare/v0.5.3...v0.6.0
[0.5.3]: https://github.com/wallacegsr/luxframe/compare/v0.5.2...v0.5.3
[0.5.2]: https://github.com/wallacegsr/luxframe/compare/v0.5.1...v0.5.2
[0.5.1]: https://github.com/wallacegsr/luxframe/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/wallacegsr/luxframe/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/wallacegsr/luxframe/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/wallacegsr/luxframe/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/wallacegsr/luxframe/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/wallacegsr/luxframe/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/wallacegsr/luxframe/releases/tag/v0.1.0
