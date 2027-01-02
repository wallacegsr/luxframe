<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/banner-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/brand/banner-light.svg">
    <img src="docs/brand/banner-light.svg" alt="LuxFrame for Home Assistant" width="560">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/wallacegsr/luxframe/stargazers"><img src="https://img.shields.io/github/stars/wallacegsr/luxframe?style=for-the-badge&label=stars&color=d4a017" alt="Stars"></a>
  <a href="https://github.com/wallacegsr/luxframe/releases"><img src="https://img.shields.io/github/downloads/wallacegsr/luxframe/total?style=for-the-badge&label=downloads&color=e8604c" alt="Downloads"></a>
  <a href="https://github.com/wallacegsr/luxframe/releases/latest"><img src="https://img.shields.io/github/v/release/wallacegsr/luxframe?style=for-the-badge&label=release&color=5f9ea0" alt="Latest release"></a>
  <a href="https://github.com/wallacegsr/luxframe/actions/workflows/validate.yml"><img src="https://img.shields.io/github/actions/workflow/status/wallacegsr/luxframe/validate.yml?branch=main&style=for-the-badge&label=build" alt="Build"></a>
</p>

<p align="center">
  A calm, swipeable glass dashboard for Home Assistant wall tablets.<br>
  One Lovelace card, fully local, MIT licensed.
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#set-up-a-dashboard">Get started</a> ·
  <a href="#features">Features</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

You swipe between full-screen pages: grids of glass tiles, a big clock, one
page per room, your scenes. LuxFrame is built to live on an Android tablet in
Kiosk Satellite, but it runs in any browser that can open a Home Assistant
dashboard.

LuxFrame is a single Lovelace card that fills a panel view. Pages swipe with
native scroll-snap, so it feels right on touch and also works with a trackpad,
the page dots (or a [page bar](#the-page-bar)), or the arrow keys.

![The "At a glance" page: a calendar, what's playing, lights, the sun and a shopping list](docs/screenshots/glance.webp)

## Features

**Pages you swipe between.** Grids of tiles, a big clock with a greeting,
the weather for the next hours and the week, a room's devices, scenes, a
calendar agenda, cameras, a photo frame (a media folder or an Immich album),
a dim night clock, your [xBloom](#xbloom-page) coffee machine, and
[Santa](#santa) on his way round the world. After two
minutes without a touch the frame returns to its start page. See [Pages](#pages).

<table><tr>
<td><img src="docs/screenshots/clock.webp" alt="The clock page"></td>
<td><img src="docs/screenshots/weather.webp" alt="The weather page"></td>
</tr></table>

**Tiles and widgets.** Any entity becomes a glass tile that lights up when
it's on: tap the icon to switch it, anywhere else for its controls. Beside
them sit widgets: what's playing, a clock, the weather, a calendar, a to-do
list, the sun, a room, a camera, and:

- an action button that runs a script or scene;
- a sensor reading over a graph of the last day;
- the weather as it is outside, moving, with the hours to drag through;
- the week ahead, its days side by side with what's on each;
- a door's lock, with a picture of the door;
- an alarm panel, a timer ring and a vacuum;
- who's home;
- number and choice helpers;
- energy flowing between solar, the grid, a battery and the home.

See [Grid pages](#grid-pages).

<table><tr>
<td><img src="docs/screenshots/widgets.webp" alt="Widgets: an action button, sensor graphs, alarm, timer, energy flow, people and a vacuum"></td>
<td><img src="docs/screenshots/corner.webp" alt="Tiles laid out with the icon in the corner"></td>
</tr></table>

**A fuller view for everything.** Tapping a tile opens it at full size with
more to do there:

| Opens | What you can do |
| --- | --- |
| Lights | Brightness, color and white temperature. |
| Speakers | Seek, shuffle and repeat, grouping, and with Music Assistant favorites and the library. |
| Thermostats | Target temperature, mode, fan and preset. |
| Sensors | 6 hours, a day or a week as a graph you can scrub, with low, average and high. |
| Alarms | Arm and disarm with a keypad. |
| Timers | Pause, add a minute, finish or cancel. |
| Energy | The flow in full, with each part's last day. |
| Cameras | Live, with the motion and detection sensors beside it. |
| People | Where they are, since when, and their phone's battery. |
| Lists | Add, tick off and clear items. |

See [Detail pages](#detail-pages).

<table><tr>
<td><img src="docs/screenshots/light.webp" alt="A light's color and brightness"></td>
<td><img src="docs/screenshots/speaker.webp" alt="A speaker with grouping"></td>
</tr><tr>
<td><img src="docs/screenshots/thermostat.webp" alt="A thermostat"></td>
<td><img src="docs/screenshots/sensor.webp" alt="A sensor's history"></td>
</tr><tr>
<td><img src="docs/screenshots/alarm.webp" alt="An alarm keypad"></td>
<td><img src="docs/screenshots/timer.webp" alt="A running timer"></td>
</tr><tr>
<td><img src="docs/screenshots/energy.webp" alt="Energy flow with a graph for each part"></td>
<td><img src="docs/screenshots/camera.webp" alt="A camera with its sensors"></td>
</tr><tr>
<td><img src="docs/screenshots/person.webp" alt="Where someone is"></td>
<td><img src="docs/screenshots/todo.webp" alt="A shopping list"></td>
</tr></table>

**Quick panel and Assist.** Pull down from the top edge for what's playing,
the screen's brightness, pinned tiles, your widgets as tabs, and **Ask Home
Assistant** to type a request. See
[Quick panel and Assist](#quick-panel-and-assist).

![The quick panel: what's playing, brightness, pinned tiles, widget tabs and Ask Home Assistant](docs/screenshots/quick-panel.webp)

**Edit on the tablet.** Hold a tile to move, resize and remove tiles, or add
one from a list of every entity and widget. Customize changes the look and
the pages without touching YAML. See
[Editing on the tablet](#editing-on-the-tablet).

<table><tr>
<td><img src="docs/screenshots/editing.webp" alt="Editing a page"></td>
<td><img src="docs/screenshots/add-tile.webp" alt="Adding a tile: the list of widgets"></td>
</tr></table>

**Your look.** Frosted glass or flat tiles, light, dark or your Home
Assistant theme, any wallpaper with the glass tinted to match (each page
can have its own, and it can change with the time of day or the house), or
tinted by the artwork playing, icons of your own, the corner radius, and
icons centered or in the corner. See [Theming](#theming) and
[Card options](#card-options).

**In your language.** English, German, Spanish, French, Italian and Dutch,
following Home Assistant's setting. See [Languages](#languages).

**At home in a kiosk.** In [Kiosk Satellite](#kiosk-satellite) LuxFrame
follows the app's light and dark setting, fills the screen, returns to the
start page when the screen wakes, and moves the backlight from the quick
panel. It also offers to reload when HACS installs a new version.

## Install

### HACS

LuxFrame is in the HACS default catalog.

1. Open HACS and search for **LuxFrame**.
2. Open it, choose **Download**, and reload the browser.

If it doesn't come up in the search, add it as a custom repository: HACS → ⋮ →
**Custom repositories** → add `https://github.com/wallacegsr/luxframe` as type
**Dashboard**, then download it as above.

A tablet keeps running the version it loaded until its page reloads, which a
kiosk app may never do. LuxFrame checks for a newer version installed through
HACS soon after it loads, every half hour, and when the screen wakes, and then
offers **Reload**. The clock page's corner shows the version running.

### Manual

1. Download `luxframe.js` from the
   [latest release](https://github.com/wallacegsr/luxframe/releases/latest) and
   copy it to `config/www/`. For the [Santa](#santa) page or tile, copy
   `luxframe-santa.js` there too.
2. Settings → Dashboards → ⋮ → **Resources** → add `/local/luxframe.js` as a
   JavaScript module.

## Set up a dashboard

The quick way: on a new dashboard, choose **Add card → LuxFrame**. It starts
with a [home page](#home-page) summing up the house, a page of tiles for each
of your first six rooms, the weather if you have a forecast, and a clock, all
made from Home Assistant's areas. Hold any tile to rearrange it from there.

Or write it yourself: open the dashboard's raw configuration editor and paste
something like this:

```yaml
views:
  - title: Home
    type: panel
    cards:
      - type: custom:luxframe-card
        card_theme: luxframe # luxframe | storybook | nothing | ha
        theme: auto          # auto | light | dark
        home_after: 120      # seconds idle before returning to the start page; 0 = off
        language: auto       # as Home Assistant's, or en, de, es, fr, it or nl
        pages:
          - type: grid
            tiles:
              - type: thermostat
                entity: climate.living_room
              - type: analog-clock
              - light.bedside
              - type: weather
              - lock.front_door
              - scene.arrive_home
              - fan.bedroom
              - cover.bedroom_shades
              - light.porch
          - type: clock
            weather: weather.home
          - type: room
            title: Living room
            sensors: [sensor.living_temperature, sensor.living_humidity]
            entities:
              - light.living_room
              - light.floor_lamp
              - entity: fan.ceiling
                name: Fan
          - type: scenes
            scenes: [scene.morning, scene.movie, scene.goodnight, script.leave_home]
```

### Pages

| Type     | Options                                                                      |
| -------- | ---------------------------------------------------------------------------- |
| `grid`   | `tiles`, `columns` (default 4), `rows` (default 3), `portrait_rows` (default `rows` + 2), `phone_columns` (default 2), `phone_rows` (default 5), `title` |
| `home`   | The [whole home at a glance](#home-page). `title` (default "Home"; empty for none), `areas` (default: every area), `scenes` (default: the first eight; `[]` for none; ids, or objects with `name`, `image` and [`active` and `scene_off`](#scenes-that-stay-on)) |
| `clock`  | `weather` (a `weather.*` entity), `greeting` (default `true`)                |
| `room`   | `title`, `entities` (ids or `{entity, name, icon}`, with [pictures](#pictures-on-tiles) if you like), `sensors` (shown as badges beside the title), and the [picture across the top](#a-room-pages-picture): `area`, `image`, `image_off`, `images`, `banner` |
| `scenes` | `title` (default "Scenes"), `scenes` (scene or script ids, or objects with `name`, `icon`, [pictures](#pictures-on-tiles), [`active` and `scene_off`](#scenes-that-stay-on), and [a hold and double tap](#hold-and-double-tap)) |
| `weather` | `entity` (default: your first weather entity). Now, the next 12 hours and the week. |
| `calendar` | `entities` (default: every calendar; each an id or `{entity, color}`), `days` (default 7), `title`. An agenda by day. |
| `cameras` | `entities` (default: every camera), `title`, `live` (default `false`; `true` [plays them on the page](#live-video)). Stills every 10 s while the page shows; tap one to stream it. |
| `photos` | `folder` (a media folder, default the whole local media folder) or `album` (an [Immich album](#photos-from-immich)), `interval` (seconds, default 30), `clock` (default `true`). Tap the right half for the next photo, the left half to go back. |
| `night`  | `weather` (optional, for the temperature). A dim clock on black that drifts a little each minute. |
| `xbloom` | Your [xBloom](#xbloom-page) coffee machine: LuxFrame's own view for xBloom Studio, or ha-xbloom's panel. `tab` (`home`, `recipes`, `manual` or `settings`). With xBloom Studio: `title` (default "xBloom"; empty for none), `columns` (default 6), `portrait_columns` (2), `rows` (2), `portrait_rows` (rows + 2), `scale` (1), `beans_loaded` (an entity Start brew waits for), `glow` (default `true`), `machine_color` (`white`, `black`, `sage`, `sage-gold`, `twilight` or `blue`, for [Storybook](#storybook)'s drawing of it), and `brew` and `manual`, the cards on those tabs (`card`, `size`, `fit`). With ha-xbloom: `theme` (`auto`, `light`, `dark`), `backdrop` (default `false`). |
| `santa`  | [Santa's flight](#santa) round the world on Christmas Eve, and his village until then. `view` (`follow`, `world` or `village`), `preview` (default `false`). |

Any page can have `hidden: true` to keep it in the config but out of the frame.
The frame opens on the first page, and goes back to it after `home_after`
seconds without a touch (`0` turns that off); `home: true` on another page makes
that one the start page instead.

`show_title: false` on any page hides its title: the heading across its top,
and its name in the [page bar](#the-page-bar). The page keeps the title, so a
room still finds its area by it and the page's icon stays the same. **Customize
→ This page → Title** turns it off and on. A full-screen page, such as the
clock or Santa's, has a title only in the page bar, so the switch is there while
the bar shows names; a page of tiles without a title has **Add a title** in its
place.

```yaml
pages:
  - type: home
    show_title: false
```

#### A page's wallpaper

`background` on a page puts a wallpaper behind that page alone: a picture's
address, as for [pictures on tiles](#pictures-on-tiles), or any CSS
background. It slides in and out with the page, and while the page shows,
the glass takes its color, as it does the card's own `background`. Pages
without one show the card's. **Customize → This page → Wallpaper** has it,
with **Choose from media…**.

```yaml
pages:
  - type: home
    background: /local/walls/living-room.webp
  - type: grid
    title: Kitchen
    background: linear-gradient(160deg, #24485a, #101b24 70%)
    tiles: [light.kitchen]
```

##### Wallpapers that follow the house

`backgrounds`, on a page or on the card, is a list of wallpapers, each with
conditions: one for the night, one for cozy mode, one for Christmas. The
first whose conditions are met shows in place of `background`, and the
glass takes its color. The conditions are those of
[pictures that follow the house](#pictures-that-follow-the-house). A page's
list is checked before the card's, so a page with a wallpaper of its own
keeps it.

```yaml
pages:
  - type: home
    background: /local/walls/living-day.webp
    backgrounds:
      - background: /local/walls/living-cozy.webp
        conditions:
          - condition: state
            entity: input_boolean.cozy_mode
            state: "on"
      - background: linear-gradient(160deg, #1d2540, #07090f 70%)
        conditions:
          - condition: time
            after: "21:00"
            before: "06:00"
```

Each picture is loaded ahead, so the change is instant. **Customize → This
page → Wallpaper**, and **Customize → Look → Background** for the card's,
list them under **Wallpapers that follow the house**, as picture fields do:
**Add a wallpaper…**, then a picture or any CSS background, and when it
shows.

#### The page bar

`navigation: bar` puts a bar along the bottom in place of the page dots:
each page's icon and name, the one showing lit. Tap one to go straight to
that page. On a phone the bar shows the icons alone, and when there are
more pages than fit, it scrolls, keeping the page showing in view.
`navigation: icons` shows the icons alone everywhere; a page's name is
still read out, and shows when you point at it with a mouse.
`navigation: none` shows nothing, neither dots nor a bar, and the pages run
down into the room that leaves; they still change with a swipe or the arrow
keys.

A page's icon is the area's icon from Home Assistant when its title names
an area, else one its title suggests ("Kitchen", "Bedroom", "Garden",
"Energy"…), else its kind's. `icon` on a page gives it another, such as
`mdi:sofa`, or an [icon of your own](#icons-of-your-own).

A page's name in the bar is its title, else the heading it shows: a page of
tiles with no title, or any page with its title turned off, shows its icon
alone, and a full-screen page, such as the clock, its kind's name. `bar_name`
names it in the bar alone, so a page of tiles can be called "Lights" there and
still show no title of its own; its icon follows that name too. `in_bar: false`
leaves a page out of the bar, though it's still a swipe away.

All of it is under Customize: the bar under **Pages**; a page's name, icon
and place in the bar under **This page**. Its Icon field, like the quick
panel's, finds icons as you type part of a name: "cof" or "mdi:cof" lists
mdi:coffee, mdi:coffee-maker and the rest, and "cup" finds them too. It
searches every icon Home Assistant has, with any custom icon sets. Enter
takes the first match, and a name Home Assistant doesn't have is pointed
out under the field.

```yaml
type: custom:luxframe-card
navigation: bar
pages:
  - type: home
  - type: grid
    bar_name: Lights
    tiles: []
  - type: clock
    in_bar: false
  - type: room
    title: Kitchen
    icon: mdi:silverware-fork-knife
  - type: cameras
```

### Home page

`type: home` needs no setting up: it reads Home Assistant's areas and devices.

- **Summaries** along the top: Lights ("4 on"), Climate (the average
  temperature), Security (locks, doors, windows, garage doors and the alarm:
  "All secure", or what's unlocked or open) and Speakers ("1 playing"). A tap
  opens that group as tiles under the row, the ones that are on first; a
  second tap closes it. A group with nothing in it isn't shown.
- **Rooms**: a tile for each area, with its temperature and how many lights
  are on. A tap on the bulb turns the room's lights on or off; a tap on the
  name opens the room.
- **Scenes**: one tap runs one.

![The home page: summaries of lights, climate, security and speakers, then rooms and scenes](docs/screenshots/home.webp)

```yaml
pages:
  - type: home
    areas: [living_room, kitchen, bedroom]   # these, in this order
    scenes: [scene.movie_night, scene.good_night]
```

### xBloom page

`type: xbloom` puts your xBloom coffee machine on a page. It works with either
xBloom integration and picks the right view by itself.

With [xBloom Studio](https://github.com/Alshekhi/xbloom-studio), which has no
panel of its own, the page is LuxFrame's own view of the machine, built from
the integration's entities and services. It has the same four tabs as
ha-xbloom's panel, in LuxFrame's style:

![The xBloom page brewing a recipe](docs/screenshots/xbloom.webp)

- **Brew** shows what the machine is doing: the weight in a ring that fills
  toward the recipe's water, the stages (beans, grind, pour, enjoy), the pour
  it's on and the time, with Pause, Resume and Cancel. On the grinder or
  brewer screen: its settings as sliders. The brew graph draws the weight
  as it pours, filling toward the recipe's water (the dashed line), with each
  pour marked and the flow in grams a second as a second line; touch it to
  read the weight and flow at any moment. After a brew it keeps that brew
  until the next begins. If the machine's Bluetooth connection drops partway,
  the weight is dashed from the last reading to the next, with no flow or
  pours marked there, since nothing was heard. Beside it, the recipe card: a
  banner with the dose, the recipe picker, tiles for dose, ratio, water, grind
  and temperature (tap Dose, Ratio or Grind to change it), and each pour in
  turn with its running total, temperature, flow rate, pattern and wait, then
  any bypass water. Then the bag of coffee, whether to grind the
  beans, and Start brew, which lights up once the machine has the recipe
  ready, and its card's edge glows gold. Point `beans_loaded` at an entity
  that's on once beans are in (an input_boolean you keep, say) and Start
  Brew waits for that too, with a Beans loaded switch above the button; one
  that's missing or unavailable is ignored. Picking a different recipe, or
  saving changes to the picked one, turns the switch off again, so the beans
  are confirmed for each recipe. After a brew, Coffee Lab asks how
  it was.
  A **Today's cup** card is there to add (it isn't on the page until you do:
  hold a card to edit, then +). It shows Coffee Lab's suggestion for the day,
  the bag, recipe and dose, and why. **Use today's cup** picks all three,
  without starting the brew; **Suggest another** moves to the next one; and
  **Hide for today** puts it away until tomorrow, as the day's first coffee
  does. Hiding needs xBloom Studio 5.7 or newer.
- **Recipes** has My recipes, as cards to search and filter by coffee or tea.
  Open one for its numbers and pours, then Brew this, Edit, Duplicate,
  Archive, Delete, or write it to one of the machine's Easy slots (A, B, C).
  New recipe and Edit open an editor for the cup, dose, ratio, grind, grinder
  speed, bypass water and each pour. **Community** searches the recipes others
  shared on xBloom's hub, by most liked, most downloaded or newest; open one
  for its origin, process, roast, flavors and pours, and Import it into My
  recipes.
- **Manual** runs the grinder, the brewer and the scale on their own, as on
  the machine's own screens.
- **Settings** has the connection, mode, water source and units; the three
  Easy slots; refreshing recipes and restoring archived ones; how-tos for
  descaling and calibrating the scale; and the firmware, with Install when
  there's an update.
- Everything over the cards is one row: Brew, Recipes and Manual as one
  control on the left, and on the right the connection and a gear for
  Settings. The connection is one chip: Connected, Connect (in range), or
  Out of range. A tap connects; when it's connected, a tap opens Disconnect,
  so a stray touch doesn't drop the machine.
- A chip in the middle of that row says when the machine needs water or
  beans (tap it for the rest; on a narrow screen it's the mark alone). It
  only tells you: nothing is blocked. The empty-tank warning is left out
  while the water source isn't the tank.

In [Storybook](#storybook) the Brew tab is a coffee bar with the machine on
it: water pours into the carafe as it does in yours, a clock on the wall goes
round once to the recipe's water, each pour is a glass that fills, and the
brew graph is a hill with a flag for every pour. The coffees are bags on a
shelf, and the recipes stand on their tiles in what they're made with.
`machine_color` makes the machine the color of yours, also under **Machine
color** in Customize. In [Nothing](#nothing) the weight is in a ring of dots,
the recipe's pours and the brew are drawn in columns of them, and the grind
and the water are a dial and bars to drag; the brew under way, the recipe it's
set to and the button to press next are red, and anything else that's chosen
is white, or black on light cards. Both lay each card out to its size, and ask
for a second tap on Cancel. A recipe's details, its editor and Settings have
the same parts as in the glass, in the theme's colors.

ha-xbloom's Pods and Store tabs aren't here: xBloom Studio has no pod library
or store to show. `tab` picks the tab to open on with either integration.

The Brew and Manual tabs are cards on a grid, like a grid page's tiles, so you
can fit them to your screen. In edit mode, drag a card to move it, drag its
corner to resize it, or tap it to choose what it does when its contents don't
fit (shrink to fit, the default, or scroll; in Storybook and Nothing they
always fit) and to hide it; + adds a hidden card back. Customize sets the
grid's columns and rows, upright too, the page's size, which scales the whole
view, whether Start brew glows, and whether the title shows; rename the page
under Pages to change it. In YAML:

```yaml
pages:
  - type: xbloom
    title: Coffee bar    # default "xBloom"; '' hides it
    beans_loaded: input_boolean.xbloom_beans_loaded   # Start brew waits for it
    glow: true           # Start brew's card glows when ready; false for none
    machine_color: black # default white; the machine in Storybook
    columns: 6           # default 6; portrait_columns, default 2
    rows: 2              # rows on one screen; portrait_rows, default rows + 2
    scale: 0.9           # the view's size, 0.5 to 2
    brew:                # in the order shown: machine, recipe, graph, brew, today
      - card: machine
        size: 2x2
      - card: graph
        size: 4x1
      - card: recipe
        size: 2x2
        fit: scroll      # shrink (the default) or scroll
      - card: brew
        size: 2x1
    manual:              # grinder, pour, scale
      - card: scale
        size: 2x1
```

Leave out `brew` or `manual` for the default cards; a card left out of the
list is hidden.

With [ha-xbloom](https://github.com/saya6k/ha-xbloom), the page shows that
integration's own panel: Brew, Recipes, Manual and Settings, looking and
working as the sidebar panel does. LuxFrame loads the panel the integration
ships, so it keeps up with the integration's updates. These options apply to
it:

```yaml
pages:
  - type: xbloom
    tab: home          # home | recipes | manual | settings
    theme: auto        # auto follows Home Assistant's dark mode; or light, dark
    backdrop: false    # true shows the frame's background behind the cards
```

The panel scrolls within its page. On a narrow screen its tabs sit along the
bottom of the page, above the page dots. With neither integration, the page
says what it needs.

### Santa

`type: santa`, as a page or a tile, shows where Santa is. Until he takes off on
Christmas Eve it's his village, with a countdown. Then it follows his sleigh and
reindeer over the map, by the route on [Google Santa
Tracker](https://santatracker.google.com): his next stop and when he gets there,
the gifts delivered so far, how far he is from your home, and about when he'll
be near you. That last one goes ten minutes before he's due, so there's time to
be asleep. Once he's back, he's in his sleigh at the North Pole for the rest of
the day, his reindeer pottering about round him. At midnight it's his village
again, counting down to next year. Where he lands after nine in the evening,
that's midnight the day after.

Tap the page, or the button in its corner, for another view, and again to go
back:

- While he flies, the whole world: a dot for every stop, green once he has been,
  and a red pin on your home.
- While he's home, before his flight or after, the North Pole or his village,
  whichever isn't up.

```yaml
pages:
  - type: santa
    view: follow       # while he flies: follow | world | village
    preview: false     # true shows the whole flight in 25 minutes, over and over
```

**Preview** is for seeing it on any other day of the year; turn it off again for
the real thing. Both settings are under **Customize → This page**, or in the
tile's settings. After Christmas, `hidden: true` keeps the page out of the frame
until you want it again.

Your home is Home Assistant's own Home zone, and the distance is in the units
set there. Names of places are in English.

This is the one part of LuxFrame that asks the internet for anything by itself.
While there's a Santa page or tile on the dashboard, the tablet asks Google for
his route, every half hour in December and every six hours otherwise. It sends
nothing about your home: distances are worked out on the tablet. The route is
kept there, so he flies on if the connection drops.

His artwork is in a file of its own, `luxframe-santa.js`, loaded only when
there's a Santa to show. HACS downloads it with the rest.

The sleigh, the village and the markers are from [Google Santa
Tracker](https://github.com/google/santa-tracker-web), Copyright Google LLC,
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The reindeer,
and the ice they stand on at the North Pole, were drawn for LuxFrame after
Google's, under the same license. The page is modeled on [Santa Tracker for Home
Assistant](https://github.com/tinyjettyapps/santa-tracker-home-assistant) by
Shaun Lim, and parts of its code, and Google's, are adapted here under the
[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). The map is
[Natural Earth](https://www.naturalearthdata.com/)'s. See [the
notices](art/santa/NOTICE.md). LuxFrame isn't affiliated with or endorsed by
Google.

### Badges

Pages with a title bar (tile pages, rooms, Calendar, Cameras and Scenes) can
show badges beside the title: small pills with an entity's icon and state,
such as "21°" or "Brewing". A page's `badges` show on that page; `badges` on
the card itself show on every page with a title bar, after the page's own.

```yaml
type: custom:luxframe-card
badges:
  - alarm_control_panel.home          # on every page
pages:
  - type: grid
    title: Coffee
    badges:
      - sensor.kitchen_temperature      # the short form: an entity id
      - entity: light.kitchen
        tap: toggle                     # switch it, instead of opening details
      - entity: sensor.xbloom_studio_brew_status
        visibility:
          - condition: state
            entity_id: sensor.xbloom_studio_brew_status
            state: [brewing, grinding]
      - entity: script.start_brew       # scenes, scripts and buttons run on tap
        name: Start brew
    tiles: []
```

| Option       | What it does |
| ------------ | ------------ |
| `entity`     | The entity whose icon and state show. |
| `name`       | Shown before the state. Badges show only the state by default; one that runs something shows its name. |
| `show_name`  | `true` puts the name over the state, as Home Assistant's badges do; `false` hides it. |
| `show_state` | `false` hides the state, leaving the icon and name. |
| `show_icon`  | `false` hides the icon. |
| `state_content` | What the state part says: `state` (the default), `last_changed`, `last_updated` or an attribute's name, or a list of them. |
| `icon`       | Another icon, such as `mdi:coffee`, or an [icon of your own](#icons-of-your-own). |
| `tap`        | `details` (default) opens the entity's details; `toggle` switches a light, switch, fan and so on. Locks, garage doors and gates still open their details. |
| `action`     | A service to call on tap, such as `script.turn_on`, with `data`. The badge shows its name and flashes Done. |
| `visibility` | Home Assistant's visibility conditions, as on [tiles](#home-assistant-cards). |

Scenes, scripts and buttons run when tapped, then show Done for a moment.
Holding a badge for a second starts editing, as holding a tile does. States are kept short:
"21.4 °C" shows as "21°", and an event's or a timestamp's time as "29 minutes
ago". A badge copied from a Home Assistant dashboard keeps its `show_*` and
`state_content` settings. Badges stay on one line, as on a Home Assistant
dashboard; when there are more than fit, swipe along them to see the rest.
When the tablet stands upright, they move to a line under the title. A room's `sensors` show
as badges first.

#### Count badges

A count badge says how many things need a look: "3 lights on", "1
unlocked", "2 open". It hides while there are none, and a tap lists them as
tiles, with a button to turn them all off, lock them all or pause them all.
One turned off stays in the list until it closes, so it can be turned back
on. Add one under **+ Badge** while editing, or in YAML:

```yaml
badges:
  - count: lights           # the whole home
  - count: unlocked
  - count: open
    area: Downstairs        # one area only, by its name or id
```

| `count`    | Counts |
| ---------- | ------ |
| `lights`   | Lights that are on. Light groups are left out, so a light isn't counted twice. |
| `fans`     | Fans that are on. |
| `switches` | Switches that are on. |
| `unlocked` | Locks that aren't locked, or are jammed. |
| `open`     | Door, window and garage door sensors that are open, and garage doors, gates, doors and windows that are covers. Blinds and shades aren't counted. |
| `playing`  | Media players that are playing. |

Entities Home Assistant hides, and a device's settings and diagnostics, are
left out. `name` puts other words after the number, `icon` another icon, and
`visibility` and `show_icon` work as on other badges. While editing, a count
with nothing to count shows faded, so it can still be found.

`badge_align` places them: `right` (the default), `left`, just after the
title, or `center`, in the middle of the page. `badge_style: plain` drops the
soft cell behind each badge, leaving the icon and text on the page; an active
badge then shows in the accent color. Customize sets both under Look for
every page; a page can set its own, under **This page**, or with the same
options on the page.

```yaml
pages:
  - type: grid
    title: Coffee
    badge_align: center
    badge_style: plain
    badges:
      - entity: event.front_door_camera_motion
        name: Front Door
        show_name: true
```

While editing, **+ Badge** in the title bar adds one, and tapping a badge sets
its name, what it shows (icon, name, state, and what the state says), what a
tap does, whether it shows on this page or every page, and its place. The badge's YAML is there too, for visibility conditions, an
action, or an icon: change it and tap **Apply**.

### Grid pages

A grid page is `rows` × `columns` cells, and every row is the same height, so a
page of tiles fills the screen edge to edge. Tiles past the last row scroll.
Rows are never shorter than 120px, so on a short screen (a phone on its side)
the tiles stay readable and the page scrolls.
When the tablet stands upright, the grid uses `portrait_rows` instead, so
tiles stay close to square. Tiles pack in order and fill gaps where they can.
Until Home Assistant has sent its states, as when the tablet wakes or the
dashboard first opens, each tile shows its shape, softly shimmering, rather
than "Not found"; so does a Home Assistant card while it's built, and a
calendar while its events load. Badges wait until there's something to show.

Each tile takes a `size`:

| Size | Cells          |
| ---- | -------------- |
| `s`  | 1 × 1          |
| `w`  | 2 × 1 (wide)   |
| `m`  | 2 × 2          |
| `l`  | 4 × 2 (large)  |
| `3x2` | Any columns × rows: up to the grid's columns wide and 8 rows tall |

A tile wider than the grid is cut to the grid's width. A tile in a custom size
lays itself out like the nearest preset: one row tall is wide, two or more rows
are medium (large from four columns), and one column is small however tall.

#### On a phone

A phone (a screen under 600px on its shorter side) gets a layout of its own.
Held upright, the grid is `phone_columns` wide (default 2) with `phone_rows`
to a screen (default 5); on its side, it's the page's `columns` and `rows`.
Out of the box the tiles keep the tablet's order and sizes, cut to the
phone's width.

To arrange the phone differently, start editing and pick **Phone** in the bar
at the top, on the phone itself or on the tablet, which shows the phone's
layout at a phone's width. Moving and resizing tiles then changes the phone
alone, and − leaves a tile off the phone (+ puts it back) instead of
removing it. Each tile keeps that under `phone`:

```yaml
tiles:
  - type: weather
    size: s
    phone:
      size: w        # its size on a phone
      order: 1       # its place on a phone; tiles without one keep theirs
  - type: analog-clock
    phone:
      hidden: true   # not on a phone
```

| Tile type      | Options                                   | Default size |
| -------------- | ----------------------------------------- | ------------ |
| `entity`       | `entity`, `name`, `icon`, `icon_off` (see [icons of your own](#icons-of-your-own)), [pictures](#pictures-on-tiles), [`drawing`](#storybook). A bare entity id is shorthand for this. | `s` |
| `switch`       | `entity` (a light, switch, fan or `input_boolean`), `name`, `icon`, `icon_off`, [pictures](#pictures-on-tiles), [`drawing`](#storybook). A light switch: a tap anywhere turns it on or off, a drag up or down dims it, and a dimmed light shows its level as a fill. | `s` |
| `thermostat`   | `entity` (a `climate.*`), `name`. Glass, with what it's doing in the mode's color; medium and large tiles add mode buttons. | `m` |
| `weather`      | `entity` (default: your first weather entity). A tap opens the next hours and the week. | `s` |
| `live-weather` | `entity` (default: your first weather entity), `name`, `temperature`, `feels_like`, `humidity`, `wind` (sensors of your own), `seasonal`. The weather as it is, moving, with the hours to drag through. See [Live weather](#live-weather). | `m` |
| `clock`        |                                           | `s`          |
| `analog-clock` | Drawn on the background, with no glass    | `s`          |
| `calendar`     | `entities` (default: every calendar), `view`: `upcoming`, `week` or `month`; for a week, `days` and `weather`; `footer: false` for no [bar along the bottom](#a-week-side-by-side) in Storybook. A tap opens the calendar page, or the next two weeks in a sheet when there isn't one. See [A week side by side](#a-week-side-by-side). | `m` |
| `now-playing`  | `entity` (default: whichever speaker is playing, Music Assistant first), `image` (a picture for when there's no artwork; default the card's [`media_image`](#card-options)). A tap opens the [speaker's details](#detail-pages). | `w` |
| `camera`       | `entity`, `live` (default `false`; `true` [plays it on the page](#live-video)). A still every 10 seconds; a tap shows it large and live, with what its device senses. | `m` |
| `photo`        | `folder` or `album` (an [Immich album](#photos-from-immich)), `interval` (seconds, default 30). Tap the right half for the next photo, the left half to go back. | `m` |
| `sun`          | `entity` (default `sun.sun`). Next sunrise or sunset; an arc on bigger tiles. A tap opens the day from dawn to dusk. | `s` |
| `todo`         | `entity` (a `todo.*`). Tap a circle to tick an item off; tap the tile to add items and see the done ones. | `m` |
| `room`         | `area` (id or name), `room`, `name`, its devices, `image`, `image_off`, `images`. The room's lights and fan to switch, its temperature, and what's going on in it; a tap opens the page with the room's name, or the room in a sheet when there isn't one. In [Storybook](#storybook) it's a drawing of the room. See [Rooms](#rooms). | `s` |
| `laundry`      | `washer`, `dryer`, and for each its `_time`, `_done` and `_details`; `name`. What each is doing and how long it has left; a load that's done says so until its machine is held. In [Storybook](#storybook) they're drawn, side by side, and in [Nothing](#nothing) each is a drum of dots. See [Washer and dryer](#washer-and-dryer). | `m` |
| `lights`       | `area` (id or name) for every light in it, or `lights`, a list of them; `name`. A switch for each light and one for all of them. In [Storybook](#storybook) each is a lamp along a wall, lit when it's on, and in [Nothing](#nothing) there's a bulb of dots, as full as they're up. See [A few lights in one tile](#a-few-lights-in-one-tile). | `1x2` |
| `button`       | `entity` (a script, scene, button or automation) or `action` (a service, such as `light.turn_off`) with `data`; `name`, `icon`, [`drawing`](#storybook), `confirm` (`true` asks for a second tap). Runs it, and says when it last ran. | `s` |
| `sensor`       | `entity`, `name`, [`drawing`](#storybook), `hours` (default 24). The value over a graph of its recent past. | `s` |
| `alarm`        | `entity` (an `alarm_control_panel.*`), `name`. Armed or not on a shield. | `s` |
| `lock`         | `entity` (a `lock.*`), `name`, [`drawing`](#storybook), `door`, `battery`. Locked or not and since when, over a picture of the door, with **Lock** and **Unlock**. See [A door's lock](#a-doors-lock). | `s` |
| `timer`        | `entity` (a `timer.*`), `name`. A ring counting down, with start and pause. | `s` |
| `people`       | `entities` (default: everyone). Each person's picture, ringed when they're home, and where they are. | `w` |
| `vacuum`       | `entity`, `name`. What it's doing and its battery; the icon starts or pauses it. | `s` |
| `number`       | `entity` (an `input_number` or `number`), `name`, [`drawing`](#storybook). Its value, with a slider from wide up. | `w` |
| `select`       | `entity` (an `input_select` or `select`), `name`. The chosen option, with every option from wide up. | `w` |
| `energy`       | `solar`, `grid`, `battery`, `home` (power sensors; any left out are found by name). Power flowing now; from medium up, drawn between the four. The grid reads positive importing, a battery positive discharging. | `m` |
| `santa`        | `view` (`follow`, `world` or `village`), `preview` (default `false`). [Where Santa is](#santa), or a countdown. A tap opens the Santa page, or the map in a sheet when there isn't one. | `m` |
| `card`         | `card` (any Home Assistant card's config), `glass` (default `true`), `fit` (`stretch`, `cover` or `contain`). See [Home Assistant cards](#home-assistant-cards). | `m` |

When something a tile or page needs isn't there, it says so plainly: "No
weather", "No calendar", "No camera", "No photos in local/holiday".
Picking a calendar, camera, to-do list, speaker or the sun on the tablet gives
it its own tile kind, and so does a sensor, alarm panel, timer, vacuum, person,
number or choice helper, or button. **Add tile → Rooms** adds a room tile: one for
each area, and any other kind of room without one.
Under **Add tile → Widgets**, the ones that show one device (a light switch,
action button, camera, sensor, alarm panel, door lock, timer, vacuum, number or
choice) ask which next; **People**, **Washer and dryer**, **Energy now** and **Live
weather** find theirs, and **Lights** opens its settings to choose an area or the lights.

#### Rooms

A `room` tile has a button for the room's lights and one for its fan, its
temperature, and what's going on: heating, cleaning, the TV on. In
[Storybook](#storybook) it's a drawing that does what the room does: the lamp
glows as bright as the lights are and in their color, the fan turns at its
speed, the TV shows a picture, notes rise while a speaker plays, the vacuum
crosses the floor, the curtains close with the blinds, a flame shows the
heating, and someone's asleep in the bed at night. Its buttons are yellow for on
and brown for off.

```yaml
- type: room
  area: guest_room
  sleep_from: "21:30"
```

Only `area` is needed, or `room` for one that isn't an area. The rest is found
in the area, and can be set in the tile's editor:

| Option | Default |
| ------ | ------- |
| `room` | The one the area's name says, in any of LuxFrame's languages: `living`, `dining`, `kitchen`, `foyer`, `deck`, `kids`, `study`, `guest`, `master` or `washroom`; else `plain`. |
| `name` | The area's name. |
| `lights` | Every light in the area. A list of lights, or switches with a lamp on them. |
| `fan`, `temperature`, `thermostat`, `tv`, `speaker`, `vacuum`, `blinds`, `occupancy` | The first of each in the area. An entity, or `false` for none. |
| `sleep` | `hours`: someone's asleep in a `kids`, `guest` or `master` room from `sleep_from` to `sleep_to`. Or `sensor`, while the `occupancy` sensor is on, or `never`. |
| `sleep_from`, `sleep_to` | `"22:00"` and `"07:00"`, in quotes. |

A [picture](#pictures-on-tiles) of the tile's own shows in place of the drawing;
one from the area's settings in Home Assistant shows only on LuxFrame's glass.
Every kind of room has a drawing of its own, with more in it on a wider card.

#### A few lights in one tile

A `lights` tile has a switch for each of its lights, and one at the top for all of
them: it turns off those that are on, or turns them all on when none is. A tap on
a light's name opens its controls, and a tap anywhere else opens a sheet with a
tile for each, to dim.

```yaml
- type: lights
  area: tv_room
- type: lights
  name: Living Room
  lights:
    - light.iceland
    - light.queen
    - entity: switch.ladder    # a lamp on a smart plug
      name: Ladder Light
```

| Option | Default |
| ------ | ------- |
| `area` | None. An area's id or name, for every light in it. |
| `lights` | The area's. A list of lights, or switches with a lamp on them, in order; each an entity, or an `entity` with a `name`. A light group on its own shows the lights in it. |
| `name` | The area's name, the group's, or that of the area all of the lights are in; else "Lights". |

It's one column wide and two high (`1x2`) unless you give it a `size`. With less
room, the lights are buttons in place of rows, then there's only the switch for all
of them; any that don't fit are behind **3 more**, which opens the sheet. A light
that's named after the tile, or after the room all of them are in, goes without that,
so "TV Room Motion Lights" is "Motion Lights" in TV Room.

In [Storybook](#storybook) each light is a lamp of its own, lit as bright as it is
and in its color. Its name says which: there are ones for a couch, a TV, a buffet, a
desk, a bed, a ladder, motion lights and spots, a pendant, string lights, a porch and
a Christmas tree, and the rest get a different one each. In [Nothing](#nothing) a
bulb of dots fills up as far as the lights are up on average, with how many are on
beside it where there's room.

#### Live weather

A `live-weather` tile shows the weather as it is outside, moving: rain as heavy as
it's raining, clouds as fast as the wind, and the sun or the moon, in its phase,
where it is in the sky. Under it is what's coming ("Rain from 2 AM to 6 AM"), with
room for them the hours ahead, a few readings and the days.

Drag along the hours and the whole tile goes to that time, its sky and all. It goes
back to now by itself a few seconds after you let go. A tap anywhere else opens the
hours and the week.

```yaml
- type: live-weather
  entity: weather.home
  name: Garden
  temperature: sensor.garden_temperature   # from a station of your own
  wind: sensor.garden_wind
```

| Option | Default |
| ------ | ------- |
| `entity` | Your first weather entity. |
| `name` | None. Where it is, shown in place of "Now". |
| `temperature`, `feels_like`, `humidity`, `wind` | What the weather entity says it is now. A sensor of your own for any of them; while it can't be reached, the weather entity's is shown. |
| `seasonal` | `true`: Christmas lights from December 1 to January 6, fireworks on New Year's Eve and bats at the end of October. `false` for none, or `christmas`, `new-year` or `halloween` to see one whatever the date. |

It's drawn for each theme: on LuxFrame's glass the weather goes over the card, in
[Storybook](#storybook) it's over a cottage in the hills, with the hours in a strip
along the bottom of a short, wide tile, and in
[Nothing](#nothing) it plays on a display of dots. With `card_theme: ha` it has a
sky of its own, as white rain wouldn't show on a white card. The hours and days need
a weather integration that forecasts them. Movement stops on devices set to reduce
motion, and while the tile is off the screen.

The idea is from [ha-ani-weather-card](https://github.com/alexsto1an/ha-ani-weather-card)
by alexsto1an. The `weather` tile is still there, smaller and still.

#### A week side by side

A `calendar` tile with `view: week` has the days from today side by side, each with
its date over what's on it: what lasts all day first, then the rest by when it
starts, with where it is when there's room to say so. Something that goes on for
days is on each of them, and what's over today is left out. A day with more than
fits has smaller letters, and if that isn't enough, says how many more. It's
**Week** under Add tile → Widgets.

```yaml
- type: calendar
  view: week
  size: 4x1          # or l, for room for more on each day
  entities:
    - calendar.holidays
    - entity: calendar.family
      color: '#ff453a'
    - calendar.birthdays
```

| Option | Default |
| ------ | ------- |
| `entities` | Every calendar. An id, or `{entity, color}` for a color of your own in place of LuxFrame's; any CSS color. That goes for every `view`, and for the calendar page. |
| `days` | `7`, and up to `14`. |
| `weather` | None. A weather entity, for each day's sky and high beside its date. |
| `footer` | `true`. `false` leaves out the bar [Storybook](#storybook) has along the bottom, with today's date and what's next. On a short tile that's room for more events on each day. It goes for every `view`; the other themes have no such bar. |

The days go by the tile's size: in one row where it's wide enough, in two where it's
high enough, and otherwise as many of them as fit. A tile too narrow for three lists
them one under the other, without the days that have nothing on them.

It's drawn for each theme: on LuxFrame's glass and with `card_theme: ha` there's a
thin line between two days; in [Storybook](#storybook) the days are pages pegged to
a string, with a little picture on a free one; and in [Nothing](#nothing) the dates
are in dots, today's in red. Nothing's cards have no other color, so each calendar
has its own kind of dotted bar there, until you give it a color.

The layout is from the column view of [Calendar Card
Pro](https://github.com/alexpfau/calendar-card-pro) by alexpfau.

#### A door's lock

A `lock` tile says whether a door is locked and since when, with a button for each
way; the one there's nothing to do for is dimmed. **Lock** locks at once, and
**Unlock** wants a second tap within three seconds. A tap anywhere else opens the
lock's controls.

```yaml
- type: lock
  entity: lock.front_door
  drawing: front-door                     # default: by its name
  door: binary_sensor.front_door_contact  # default: the one on its device
```

| Option | Default |
| ------ | ------- |
| `name` | The lock's. |
| `drawing` | By its name, then its area, in any language LuxFrame speaks: `front-door`, `back-door`, `patio-door`, `garage`, `gate`, `shed`, `car`, `safe`, or `lock` for a padlock. A front door when neither says. |
| `door` | A door sensor on the same device, if it has one. Any other, or a garage door's cover; `false` for none. |
| `battery` | A battery sensor on the same device. Another, or `false` for none. |

With a sensor for the door, the picture opens when the door does, and the tile turns
red if it's **locked while open**, as it does when the lock is jammed. The battery is
only mentioned at 20% or less. A lock that wants a code needs its default code set in
Home Assistant, under the lock's settings.

The picture is a scene in [Storybook](#storybook), dots in [Nothing](#nothing) and a
line drawing in the glass.

#### Washer and dryer

A `laundry` tile shows a washer and a dryer side by side, each with what it's
doing, how long it has left and when it will be done. A tap opens the machine's
details. In [Storybook](#storybook) the washing turns behind the door while a
machine runs, and the lamp over them is lit until both have been seen to. In
[Nothing](#nothing) each is a ring of dots, lit for as much of an hour as it has
left.

Once a load is done, its machine says **Done** with a green check until you hold
it, which clears it, or start the next one.

```yaml
- type: laundry
```

Both machines are found by their names, and anything else can be set here or in
the tile's editor:

| Option | Default |
| ------ | ------- |
| `washer`, `dryer` | The one with its name. A sensor or choice helper with its state, a sensor of its power in watts, or anything that's on while it runs; `false` leaves it out. With no time to show, its `cycle` attribute shows if it has one. |
| `washer_time`, `dryer_time` | A sensor of the same name or device with the time left, or when it will be done. `false` for none. |
| `washer_done`, `dryer_done` | A toggle helper that's on while a load waits, with its name and "done" or "unloading", such as `input_boolean.washer_needs_unloading`. `false` for none. |
| `washer_details`, `dryer_details` | What a tap opens: the entity its state comes from. |
| `name` | "Laundry". |

LuxFrame knows the states of LG, Samsung, Bosch and Siemens, Miele and Whirlpool
machines, and plain words for them such as Off, Delayed start, Washing, Paused,
Done and Error, as a template sensor would have. With a power sensor, a machine is
running from 10 W, and done when it's been under that for five minutes.

Without a `_done` helper, LuxFrame works out from the last day's history that a
load is done, and each screen is cleared for itself. With one that your
automation turns on when a load finishes, the tile shows what the helper says,
and holding the machine turns it off, for every screen at once.

#### Tiles without a title

`show_name: false` leaves the title off a tile, and what's under it gets the room:

```yaml
- type: laundry
  show_name: false
- entity: light.porch
  show_name: false
```

It's **Show it on the tile**, under **Name** or **Title**, in the settings of every
tile with a title: a device's name, a room's, a list's, or what the tile is, such
as "Laundry" or "Calendar". What a tile is there to say stays: the weather, a song,
who's home. The name is still read out by a screen reader, and heads what a tap opens.

#### Hold and double tap

A tile can do something of its own when it's held for half a second, or tapped
twice: hold a lamp for its full details, or double-tap a room to say good
night. Set them in a tile's settings under **Hold and double tap**, or in YAML,
in the format Home Assistant's own cards use:

```yaml
- entity: light.living_room
  hold_action:
    action: more-info
  double_tap_action:
    action: perform-action
    perform_action: light.turn_on
    target:
      entity_id: light.living_room
    data:
      brightness_pct: 20
```

| `action`         | What it does |
| ---------------- | ------------ |
| `more-info`      | Opens the tile's [details](#detail-pages) in full, or another `entity`'s. |
| `toggle`         | Turns it on and off. Locks, garage doors and gates open their details instead. |
| `perform-action` | Calls `perform_action`, such as `script.turn_on`, with its `target` and `data`. The older `call-service` works too. |
| `page`           | Goes to a page of this dashboard: `page` is its title, its name in the page bar, its kind (`weather`), or its number, counting from 1. LuxFrame's own. |
| `navigate`       | Goes to `navigation_path`, another dashboard or view in Home Assistant. |
| `url`            | Opens `url_path`. |
| `assist`         | Opens [Ask Home Assistant](#quick-panel-and-assist). |
| `fire-dom-event` | Passes the action on to add-ons that listen for it, such as browser_mod. |
| `none`           | Nothing, so a hold doesn't start editing either. |

`confirmation: true` asks before it goes ahead (**Ask first** in the tile's
settings); `confirmation: { text: Everyone in bed? }` asks in your own words.
A device behind the [PIN](#a-pin) still asks for it. Unlike `toggle`,
`perform-action` will unlock a door or open the garage if that's what it says,
so ask first there.

- They work on every kind of tile on grid, room and scenes pages, on the home
  page's scenes, and on a tile in the quick panel's dock. A `card` tile leaves
  them to its card, which has its own. Badges don't have them.
- With a `double_tap_action`, a single tap waits a quarter of a second, in case
  there's a second. Buttons on a tile, such as a thermostat's ▲ and ▼, don't
  wait, and two taps on one are two taps.
- A tile with a `hold_action` can't be held to start editing. Hold the page's
  title, the space around the tiles, or another tile.

#### Live video

A camera shows a new picture every ten seconds. To have it play on the page
instead, turn on **Live video** in its tile's settings, or for every camera on
a Cameras page under **Customize → This page**:

```yaml
- type: camera
  entity: camera.front_door
  live: true
```

It starts about a second after the page stops moving, and shows its last
picture until the video is there. A red dot by the name says it's live. There's
no sound; tap the camera for that.

Video is hard work for a tablet, for Home Assistant and for the camera, so:

- **Up to four play at once**, from the top of the page. The rest show
  pictures.
- **They play only while they can be seen.** They stop a few seconds after
  their page leaves the screen, and at once when a camera or a device's
  details open over them, while you're editing, when the browser is in the
  background, and in Kiosk Satellite when the screen is off or its screensaver
  is up.
- **One that won't play goes back to pictures**, and is tried again every five
  minutes.

How it plays is up to Home Assistant's own player: WebRTC or HLS, whichever
the camera has. HLS runs several seconds behind. A camera with neither plays
as motion JPEG. The picture fills the tile; before Home Assistant 2025.5, video
shows whole, with bars. The dashboard plays on a phone too, over whatever
connection the phone has.

#### Pictures on tiles

A tile can show a picture of your own: a photo of the room, the lamp lit and
unlit, the curtains open and closed. Over a photo the words turn white and
sit at the bottom, like a caption, and going from one picture to the next
fades rather than flashes.

```yaml
tiles:
  - type: entity
    entity: light.floor_lamp
    size: m
    image: /local/pictures/lamp-on.jpg
    image_off: /local/pictures/lamp-off.jpg
  - type: switch
    entity: light.kitchen
    image: /local/pictures/kitchen.jpg     # dimmed while it's off
  - type: entity
    entity: vacuum.robbie
    image: /local/pictures/robot.jpg
    images:
      cleaning: /local/pictures/robot-cleaning.png
  - type: entity
    entity: climate.heat_pump
    image: /local/pictures/heatpump-on.png
    image_off: /local/pictures/heatpump-off.png
    image_fit: contain                     # a cut-out, in place of the icon
```

| Option      | What it does |
| ----------- | ------------ |
| `image`     | The picture. With no `image_off`, it's dimmed while the device is off: a light off, curtains closed, a lock locked, a speaker idle. |
| `image_off` | The picture while it's off. |
| `images`    | A picture for a state, by the state's name in Home Assistant, such as `cleaning`, `open`, `heat` or `playing`; or a list of [pictures with conditions](#pictures-that-follow-the-house). Either comes first. |
| `image_fit` | `cover` (default) fills the tile, shaded under the words. `contain` shows the whole picture in place of the icon, larger than an icon: for a cut-out on a see-through background, such as a PNG of a car. |

A picture's address is one of these:

- `/local/…` for a file in Home Assistant's `www` folder: `/config/www/rooms/kitchen.jpg`
  is `/local/rooms/kitchen.jpg`. Restart Home Assistant once after making the
  `www` folder, or it isn't served. Anyone who can reach Home Assistant can
  open what's in `www` without signing in, so keep private photos in the
  media folder instead.
- `media-source://media_source/local/…` for a picture in Home Assistant's media
  folder, as **Choose from media…** writes it. LuxFrame asks Home Assistant
  for its address, and asks again before that runs out.
- A web address.

On the tablet, an entity or switch tile's editor has a **Picture** field:
type an address, tap **Choose from media…** to pick one from Home
Assistant's media folders, or **Upload…** one from the device. A preview
shows it, and says so when it doesn't load. Once there's a picture, **When
it's off** and the fit (**Fills the tile** or **In place of the icon**)
appear under it.

##### Uploading pictures

**Upload…**, beside **Choose from media…** in every picture field, puts a
picture from the tablet, phone or computer into Home Assistant's media
folder and uses it. It goes into a `luxframe` folder there, or into the
folder open under **Choose from media…**, and never over a picture already
there: a second `kitchen.jpg` becomes `kitchen-2.jpg`. Find them, or remove
them, under **Media** in Home Assistant's sidebar.

A photo larger than a tablet needs, or over 1.5 MB, is made smaller first:
at most 1920px along its longest side, as WebP (or JPEG, or PNG for a cut-out on a clear
background, where the browser can't write WebP). Drawings (SVG) and GIFs go
up as they are. Home Assistant lets administrators alone upload, so the
button shows only for them. A kiosk app may not be able to open the
device's files; upload from a browser instead.

A room tile, and each room on the [home page](#home-page), shows the picture
set for its area in Home Assistant (**Settings → Areas, labels & zones**, then
the area's settings), dimmed while the room's lights are off. `image` on a
room tile shows another instead, and `image_off` one for when its lights are
off; both are in the room tile's editor too.

On a [room page](#pages), an entity takes the same options. While
[editing](#editing-on-the-tablet), tap it to set them, or write them in YAML:

```yaml
- type: room
  title: Living room
  entities:
    - entity: light.floor_lamp
      image: /local/pictures/lamp-on.jpg
      image_off: /local/pictures/lamp-off.jpg
```

##### Pictures that follow the house

`images` can also be a list of pictures, each with conditions, and the first
whose conditions are met shows: the living room cozy while a helper says
so, at Christmas, in the evening. The conditions are Home Assistant's
[visibility conditions](#home-assistant-cards), as on tiles, and LuxFrame's
own `date`, from one day of the year to another. When none is met, `image`
and `image_off` show as before. Entity and switch tiles, room tiles and room
pages all take a list.

```yaml
- type: room
  area: living_room
  images:
    - image: /local/rooms/living-cozy.webp
      conditions:
        - condition: state
          entity: input_boolean.cozy_mode
          state: "on"
    - image: /local/rooms/living-christmas.webp
      conditions:
        - condition: date
          from: "12-01"   # month-day, both days included
          to: "01-06"     # runs over the new year
    - image: /local/rooms/living-evening.webp
      conditions:
        - condition: time
          after: "18:00"
  image: /local/rooms/living-day.webp
  image_off: /local/rooms/living-night.webp
```

Every picture in the list is loaded ahead, so one fades into the next; keep
them small, such as WebP around 800px wide.

On the tablet, the editors of entity, switch and room tiles, of a room
page's devices and of scenes, and **Customize → This page** for a room page,
list them under **Pictures that follow the house**. **Add a picture…** adds one, and each shows while one
condition is met:

- **A state**: while something is in a state, such as Cozy mode on, the
  vacuum cleaning or the sun below the horizon. Find it by typing part of
  its name or its room; its states are listed.
- **Time of day**: from one time to another, overnight too.
- **Days of the year**: from one day to another, over the new year too.

↑ and ↓ change which is checked first. A picture with more than one
condition, or another kind (a number above a value, weekdays), shows as
**Conditions set in YAML**: its picture can still be changed, and its
conditions stay as they are. A picture for each state (`images:
{cleaning: …}`) shows as **A state** too, and is saved as a list once it's
changed.

##### A room page's picture

A room page shows its room's picture across the top, with the title and
badges over it: the picture set for its area in Home Assistant, when the
page's title names the area, dimmed while the room's lights are all off.
It takes `image`, `image_off` and `images` as a room tile does. `area` names
the area when the title doesn't, and `banner: false` leaves the picture out.
**Customize → This page** has them too.

```yaml
- type: room
  title: Lounge
  area: living_room
  image_off: /local/rooms/living-night.webp
  entities: [light.floor_lamp, light.reading]
```

##### Scenes that stay on

Home Assistant can't tell whether a scene is still on. Pair a scene with a
toggle helper (an `input_boolean`) in `active`, and its button lights while
the helper is on; LuxFrame turns the helper on when the scene runs. With
`scene_off`, a scene or script, a second tap runs that to undo it, and turns
the helper off; without it, a second tap runs the scene again. `active` can
be any entity that's on while the scene is, such as a template binary
sensor, but LuxFrame only switches a helper.

```yaml
- type: scenes
  scenes:
    - entity: scene.cozy
      image: /local/scenes/cozy.webp
      active: input_boolean.cozy_mode
      scene_off: scene.everyday
```

This works for a scene's tile on a page of tiles, on the scenes page, and
on the home page, where a scene's chip shows its `image` as a small round
picture and lights while it's on. Each has it under **Stays on** while
[editing](#editing-on-the-tablet).

#### Icons of your own

Anywhere an icon goes, a file of your own can go instead: a tile's `icon`, a
badge's, a page's in the [page bar](#the-page-bar), a quick panel button's.
Its address is written as a picture's: `/local/…` for Home Assistant's `www`
folder, `media-source://…`, or a web address.

- An SVG takes the colors around it, as Home Assistant's own icons do: on a
  tile, the kind's color, lit while it's on. Draw it in one color; its shape
  is what shows.
- A PNG, or any other picture, is drawn as it is, colors and all.

`icon_off` on an entity, switch or scene tile shows another icon while it's
off, so a pair of PNGs can show a bulb lit and unlit.

```yaml
tiles:
  - entity: light.reading
    icon: /local/icons/lightbulb.svg
  - entity: light.island
    icon: /local/icons/light-on.png
    icon_off: /local/icons/light-off.png
```

The **Icon** fields in the editors take an address as well as an icon's
name, with a preview; an entity or switch tile's editor has **When it's
off** under it once there's an icon. The button at a field's end uploads an
icon from the device, as [**Upload…**](#uploading-pictures) does a picture:
into `luxframe/icons` in the media folder, at most 256px across (an SVG
goes up as it is). It shows for administrators alone. An SVG on another website is drawn
only if that site allows it (CORS); one in `www` always is.

#### Photos from Immich

The photo tile and the photos page can show an album from an
[Immich](https://immich.app) server. LuxFrame reaches Immich through Home
Assistant's own [Immich integration](https://www.home-assistant.io/integrations/immich/):
add it under **Settings → Devices & services** with your server's address and
an API key made in Immich (**Account settings → API keys**). Your albums, and
your favorites, then appear under **Photos from** when you edit a photo tile,
or under **Customize → This page** on the photos page. In YAML, name the album:

```yaml
- type: photos
  album: Summer 2026   # an album's name, any case, or its id; or "Favorites"
```

Going through Home Assistant keeps the API key in Home Assistant rather than in
the dashboard's config, where anyone who can open the dashboard could read it.
It also works with Immich as installed: Immich doesn't let other web pages call
it directly, so a browser couldn't reach it on its own.

### Home Assistant cards

A `card` tile holds any Home Assistant card, built by Home Assistant itself, so
built-in cards and custom cards from HACS both work:

```yaml
- type: card
  size: l
  card:
    type: thermostat
    entity: climate.my_ecobee
    features:
      - type: climate-fan-modes
      - type: climate-hvac-modes
```

The card's background gives way to LuxFrame's glass and its text takes
LuxFrame's colors. Cards that draw their own background, such as a picture,
keep it. `glass: false` leaves the card looking as it does on other
dashboards, glows and shadows included: they reach past the tile's edge into
the gap around it, except with `fit: scroll` or `cover`, which need the edge.

On the tablet, a card tile's settings switch between **Visual editor** and
**YAML**. The visual editor is the card's own, as Home Assistant's card dialog
shows it, so a card's layouts and other options can be changed in place;
custom cards from HACS that have an editor work too. A card with no visual
editor, or settings its editor can't show, opens in YAML.

Visibility conditions work as they do on a dashboard: the tile shows only
while they're all met, and the tiles after it close up. A card copied from a
dashboard keeps its `visibility`, and any tile can have one of its own:

```yaml
- type: card
  size: 4x2
  visibility:
    - condition: state
      entity_id: sensor.xbloom_studio_brew_status
      state: [brewing, grinding]
  card:
    type: custom:plotly-graph
    # …
```

LuxFrame checks `state`, `numeric_state`, `screen`, `user`, `time`, and
`and`/`or`/`not`, and has a `date` of its own: `from` and `to` as month-day,
such as `"12-01"` to `"01-06"`, both days included. While editing, a tile that's hidden right now shows faded,
so it can still be moved or changed.

`fit` decides how a card meets its tile:

| `fit`     | What it does |
| --------- | ------------ |
| `stretch` | The default. The card gets the tile's size, so one that can grow fills it; one still taller than the tile shrinks, as a whole, until it fits. |
| `scroll`  | Fills the tile like `stretch`, but a card taller than the tile keeps its size and scrolls inside it. Good for long lists. |
| `cover`   | Fills the tile. Home Assistant's picture cards (`picture`, `picture-entity`, `picture-glance`, `picture-elements`) crop their picture to the tile's shape, and badges over it stay inside. Any other card scales evenly until it fills the tile, centered, and loses what runs past the edges. |
| `contain` | Shows all of the card, centered, shrunk if it's taller than the tile. |

For a picture card, `cover` hands the card the tile's shape as its
`aspect_ratio`, and follows the tile when it's resized or the tablet turns.
Badges are placed as a share of the card, so they land a little differently
on the cropped picture, but never outside it. A card that sets its own
`aspect_ratio` keeps it and is scaled like any other card. When a card is
scaled, everything moves together, and anything close to the trimmed edges
can be cut off; a tile closer to the card's shape trims less. The tile editor
has the same three choices under **Fit**.

On the tablet, **Add tile → New card** makes a card from scratch. It lists
Home Assistant's own cards and every custom card you've installed, whether
or not a dashboard uses it yet, and starts the one you pick the way Home
Assistant's own Add card does, with entities that suit it. The tile's
settings then open on the card's visual editor.

Under it, the same list has the cards on your
other dashboards, with the dashboard and view each is on. A tap copies the
card into a new tile, sized from its place in a sections view (a card 4 or more
rows tall starts medium, or large at full width). The copy doesn't follow later
changes to the original. Dashboards Home Assistant generates itself, and ones
only admins may open when you aren't one, aren't listed.

**Paste a card's YAML**, beside New card, takes any card. In Home
Assistant, open the card's editor and choose **Show code editor** to copy it.
Layout keys such as `grid_options` can stay; LuxFrame ignores them.

Holding a card still starts editing after a second, unless the card opens a
dialog of its own first.

Entity tiles show the icon, the name and the entity's area. If an entity's
name starts with its area ("Bedroom Bedside Lamp"), the area part is dropped.
A light, shade or fan that's on also shows its level, and a running fan's icon
spins faster the higher its speed.

### Tile gestures

- **Tap the icon** to switch the entity on or off. Scenes and scripts run from
  a tap anywhere on the tile, and so does a light switch tile (`switch`).
  Editing a light's or switch's tile, **A tap → Turns it on and off** makes it
  one.
- **Tap the name**, or anywhere else on the tile, for its controls. A light,
  fan, shade, lock or switch shows its everyday controls in a small popover
  beside the tile, with the page dimmed behind: brightness, speed or position,
  on and off, Open, Stop and Close, Lock or Unlock. A light group lists its
  lights, each with a switch of its own. **More controls** opens its full
  [details](#detail-pages); a tap outside, or Escape, closes it. Anything else,
  and any tile in the quick panel, opens its details straight away.
- **Drag up or down** on a dimmable light, a shade or a fan to set its level.
  A full tile height covers 0–100%. A light dims as you drag, about three
  times a second and never faster than it answers; shades and fans move when
  you let go. If your lights stutter (large Zigbee groups may), turn it off
  under **Customize → Look → Tiles → Lights dim as you drag**.
- **Tap a photo** tile or the photos page on its right half to skip ahead, or
  on its left half to go back through the photos already shown. The interval
  starts over. **Each photo for**, under the tile's settings or **Customize →
  This page**, sets the interval from 10 seconds to an hour; in YAML,
  `interval` takes any number of seconds from 5.
- **Hold** for a second to start [editing](#editing-on-the-tablet) on a grid
  page. On room and scenes pages, holding a tile opens its details; holding the
  page around the tiles starts editing. Two fingers never count as a hold.
- **Hold or double-tap** for [an action of its own](#hold-and-double-tap), on a
  tile that has one.
- Locks, and garage, door and gate covers, never act on one tap. The icon opens
  their details instead.
- On the thermostat, **▼ / ▲** change the target. Several quick taps go to
  Home Assistant as a single change. On medium and large tiles, the row of
  mode buttons switches between off, heat, cool and the rest.

### Detail pages

Details open on a LuxFrame glass page over the frame, from a tile or from
**More controls** in its popover:

- **Light**: a tall brightness slider in the bulb's color, white and color
  swatches, hue and warmth sliders, and Turn on/off.
- **Fan**: speed in the fan's own steps, presets, oscillation, Turn on/off.
- **Shade**: a position slider with Open, Stop and Close. Garage, door and
  gate covers open only after a second tap.
- **Thermostat**: a large target with ▼/▲ (Low and High for a range), its
  modes, and its fan modes, presets and swing where it has them.
- **Lock**: Lock at once; Unlock only after a second tap.
- **Speaker**: big artwork, a bar to drag through the song, shuffle,
  previous / play-pause / next, repeat, and volume with mute. Beside it are
  your speakers: where they can group, tick one to play along, and each one
  playing gets its own volume. Tap a speaker to show it instead. Tapping
  what's playing, on a tile or in the quick panel, opens it.
- **Speaker, with Music Assistant**: a heart adds the song to its favorites,
  the next song shows under the controls, and **Move here** takes the music,
  queue and all, to another speaker. **Library** plays your favorites,
  playlists, albums, artists and radio, and searches Music Assistant.
- **Sensor**: its value, a graph of the last 6 hours, day or week (touch it to
  read any moment), and the low, average and high. A sensor that isn't a
  number, such as a door, lists when it changed and for how long.
- **Alarm panel**: a button for each arm mode it offers, Disarm while armed,
  and a keypad when it wants a code.
- **Timer**: a large ring; idle, choose how long and start; running, pause,
  add a minute, finish now or cancel.
- **Vacuum**: start or pause, return to dock, stop, spot clean, locate, and
  suction, as far as it offers them, with its battery.
- **Person**: where they are and since when, what tracks them and its
  battery, and everyone else to switch to.
- **Number and choice helpers**: a tall slider with a step up and down; every
  option to choose from.
- **Camera**: large and live, with what its device senses (motion, a person,
  the doorbell) and when.
- **Weather**: now, the next twelve hours and the week. **Sun**: the day from
  dawn to dusk and how long it is. **To-do list**: add items, tick them off or
  back, see when each is due, and clear the done ones.
- **Energy now, a room or a calendar without a page**: the flow large with a
  day's graph of each sensor; every device in the room as a tile; the next two
  weeks.
- **Anything else**: its state, when it last changed, and Turn on/off or Run.

Close with ✕, by swiping down, or with Escape. **⋯** opens Home Assistant's own
dialog for history, settings and attributes.

### Editing on the tablet

Hold any tile on a grid page for a second, or the page's title, or the space
around the tiles. The tiles wiggle, and a bar appears at the top. On every other
page (clock, weather, calendar, cameras, photos, night), hold anywhere for a
second; there the bar has Customize, Cancel and Done. On room and scenes pages
and the home page, hold the page around the tiles.

- **Drag** a tile to move it. The others make room.
- **Drag the corner handle** (bottom right) to resize a tile a whole column or
  row at a time. Its size shows in the middle while you drag.
- **Tap** a tile to set its size (Small, Wide, Medium, Large, or any width and
  height), rename it, change what it shows, choose what
  [holding or double-tapping it](#hold-and-double-tap) does, move it earlier or
  later, or remove it.
- **−** on a tile's corner removes it. **+ Add tile**, or the dashed tile at
  the end, adds one: a card from one of your dashboards, a widget such as a
  clock, a room, or any entity, searchable by name or room. Thermostats and
  weather entities get their own tile kinds.
- **On a room page or the scenes page** the tiles wiggle too, in the page's
  own layout. Tap one to rename it, give it an icon or pictures, change
  what it shows, move it earlier or later, or remove it; a scene's has
  **Stays on** too. **−** removes one, and **+ Add tile** (**+ Add scene**),
  or the dashed tile at the end, adds one.
- **On the home page**, tap a scene to do the same, or **+ Scene** to add
  one. Until its scenes are changed, the home page shows the first eight by
  itself; the first change keeps those as its list.
- **Customize** lists its sections down the side, each with a line on how
  it stands ("14 pages", "6 tabs · 3 pinned"), and shows the one you pick
  beside them. On a narrow screen the sections run across the top instead.
  - **This page**: the page on screen: its title, its columns and rows, its badges,
    its wallpaper and [the ones that follow the house](#wallpapers-that-follow-the-house),
    a photo page's folder, a weather or night page's weather entity, whether a
    Cameras page plays [live video](#live-video).
  - **Pages**: drag a page by its handle (≡) to reorder it, type in its row
    to rename it, and tap **⋯** to start on it, hide it or delete it. Under
    the list: add a page, add a page for each room in Home Assistant that
    doesn't have one, and how long before the frame goes back to the start
    page. A page's name is its heading: tile pages, Home, rooms, Calendar,
    Cameras and Scenes have one, while Weather, Clock, Photos and Night fill
    the screen and don't. **Blank** adds an empty page of tiles, turns to it
    and asks for its name; then **+ Add tile** fills it.
  - **Quick panel**, in three parts: **Tabs** (drag to reorder, tap one to
    edit it), **Pinned** tiles, and **Options** (the speaker and the
    brightness slider).
  - **Look**, in three parts: **Theme** (the [theme](#theming), light or dark,
    the accent color and the size everything is drawn at), **Tiles** (their layout and corners, whether
    lights dim as you drag, and the badges' look) and **Background** (the wallpaper, the ones that follow
    the house, and the glass tint: from the wallpaper, from what's playing,
    or a color).
  - **Alerts**: what raises a banner or brings up a camera. See
    [Alerts](#alerts).
  - **Locks**: a [PIN](#a-pin) for editing and for devices you choose, and
    [Lock editing](#locking-editing).

  ![Customize: its sections down the side, the pages beside them](docs/screenshots/customize.webp)

- **Done** saves, **Cancel** drops the changes.

Where Done saves:

- **Signed in as an admin**: into the dashboard's own config, so every tablet
  on that dashboard gets the change. The YAML you wrote is the starting point;
  after a save the dashboard's raw config shows the result. If the dashboard
  changed since LuxFrame loaded it, LuxFrame saves over its own card: the only
  LuxFrame card on the dashboard, or the only one in the view on screen.
- **Otherwise**, or on a dashboard managed in YAML: on this tablet only, and
  LuxFrame says so. When the dashboard's config changes, the tablet goes back
  to it. **Customize → Use the dashboard's layout** does that by hand.

If neither will take the change, because the browser won't store it either,
LuxFrame says so and stays in editing, so nothing is lost.

#### A PIN

Set one under **Customize → Locks**, and the frame asks for it before anyone
edits the dashboard. It can also ask before a device is used, such as the
garage door or the nursery light: add it there, or turn on **Ask for the PIN**
in a tile's settings.

```yaml
pin: "2468"                 # 4 to 8 digits, in quotes
pin_entities:
  - cover.garage
  - lock.front_door
  - scene.goodnight
```

- It goes with the device, not the tile, so it's asked for wherever LuxFrame
  shows it: every page, the quick panel, its details, and a button that turns
  off a whole room it's in. Anyone can still see how the device stands.
- Once it's given, those devices work without it until a minute after one was
  last used, or until the frame goes back to its start page or wakes from the
  screensaver. Editing asks every time.
- After five wrong tries it makes you wait 30 seconds, and longer each time
  after that.
- **Forgotten it?** It's in the dashboard's YAML in Home Assistant, where you
  can read it or change it. If you set it at a tablet whose user isn't an
  administrator, it's only on that tablet; any change to the dashboard in Home
  Assistant puts the tablet back on the dashboard's own layout.

It keeps children and guests from what isn't theirs to change, and no more than
that. Anyone who can open the dashboard's settings can read it, so don't use
your alarm's code. It also doesn't cover:

- **Assist**, which does whatever it's asked. `assist: false` takes it off the
  frame.
- **The buttons on Home Assistant's own cards**. A tap that opens a device's
  dialog does ask.
- **Actions that don't name the device**, such as a script, a group or an
  action button that ends up changing it. Add the script or group to the list
  too.
- **Home Assistant itself**, anywhere outside this dashboard. See
  [SECURITY.md](SECURITY.md).

#### Locking editing

**Customize → Locks → Lock editing** (`lock_editing: true`) stops a hold from
starting editing, so guests and small hands can't rearrange a wall tablet. To
edit a locked dashboard, open it with `?luxframe-edit` at the end of its
address, such as `http://homeassistant.local:8123/lovelace/0?luxframe-edit`;
it stays unlocked until the page reloads without it.

With a [PIN](#a-pin) as well, that address still asks for it.

On its own it only guards against accidents. Someone who can type an address
can get past it, and the tiles work as before. What a tablet can do in Home
Assistant is up to the user it's signed in as: see [SECURITY.md](SECURITY.md).

### Quick panel and Assist

**Pull down** for the quick panel: anywhere on a page that's scrolled to its
top, or from the band above the page title, which works however far the page
is scrolled. A tap on the small handle there opens it too, and a short flick
is enough. A pull on a light's or shade's tile still sets its level, and a
swipe across still turns the page.

The **dock** holds the panel's widgets. With more than one, they share a
card with a tab for each along its top, so the card lines up with the column
beside it. Tap another tab to switch, or the open one to fold the card down
to its tabs. The dock can hold:

- **What's playing** (`media`): artwork, title and artist, previous /
  play-pause / next, and volume. It follows whichever speaker is playing,
  Music Assistant's players first, unless you set `media_player`. Buttons the
  speaker can't use are dimmed, and its tab shows the artwork. Tap the
  artwork or title for the [speaker's details](#detail-pages).
- **A device's controls** (its entity id): the same controls as its details
  page, a little smaller, such as a thermostat's temperature and modes or a
  light's brightness and color. A speaker shows what's playing on it, like
  What's playing does.
- **Any Home Assistant card** (`card`), custom cards too, in LuxFrame's glass
  at its own height. `glass: false` keeps the card's own look.
- **Any LuxFrame tile** (`tile`), such as a camera, the weather or a room.
  `height` sets how tall it is, 300 pixels by default.

Out of the box the dock holds what's playing alone, and with only one item
there are no tabs: it just shows.

Beside them, or under them when the tablet is upright:

- **Screen brightness**: in Kiosk Satellite this moves the tablet's backlight.
  Anywhere else LuxFrame dims itself with a dark veil, remembered per tablet.
  `brightness: false` hides it.
- **Pinned tiles**: up to eight, e.g. a light, a lock and a scene. They work
  like any tile.
- **Ask Home Assistant**.

The panel is as tall as what it shows, and grows or shrinks as you switch.
Taller than the screen, it scrolls.

Swipe up anywhere on the panel or the dimmed strip below it, tap below it, or
press Escape to put it away. A swipe on a slider moves the slider, and when
the panel scrolls, swipe up once you're at the end.

**Hold the top edge** for a second to go straight to **Ask Home Assistant**:
type a request ("turn off the kitchen lights") and read the answer. It uses
Assist (`conversation/process`), so follow-ups like "and the hallway" carry
on the same conversation. Voice stays with Kiosk Satellite or Voice Satellite.

```yaml
quick_panel:
  media_player: media_player.living_room   # optional
  dock:
    - media
    - climate.living_room                  # its controls
    - name: Front door
      tile:
        type: camera
        entity: camera.front_door
      height: 260
    - name: Coffee
      icon: mdi:coffee
      card:
        type: button
        entity: switch.coffee_maker
    - entity: cover.garage
      open: true                           # opens first while it shows
      visibility:
        - condition: state
          entity: cover.garage
          state: open
  pinned:
    - light.porch
    - lock.front_door
    - scene.movie
  brightness: false                        # hides the slider
assist:
  agent_id: conversation.home_assistant   # optional; true/false also work
```

Every dock item can have its own `name` and `icon`. The first one opens when
the panel comes down, unless another has `open: true`. `visibility` takes Home
Assistant's visibility conditions, as on [tiles](#home-assistant-cards): the
icon shows only while they're met. Without its own, a card's or tile's
`visibility` counts.

The dock, the pinned tiles, the brightness slider and the speaker can also be
set on the tablet, under **Customize → Quick panel**. **Add a tab**
offers the same choices as adding a tile, and a tap on a tab's row sets its
name, icon and card, whether it opens first, and its YAML.

### Alerts

An alert is a banner across the top of every page while something needs you:
a door left open, a leak, the alarm going off. A tap opens the thing it's
about; **✕** puts it away until the next time. Add them under **Customize →
Alerts**, or in YAML:

```yaml
alerts:
  - binary_sensor.front_door            # while it's on (open)
  - alarm_control_panel.home            # while it's triggered
  - lock.back_door                      # while it's unlocked or jammed
  - entity: sensor.washer_status        # any state you name
    state: done
    message: The washing is done
```

Left to itself an alert shows while a sensor or switch is `on`, an alarm
panel is `triggered`, a lock is `unlocked` or `jammed`, or a cover is `open`.
`state` names another state, or a list of them; `message` is what the banner
says in place of the entity's name and state.

A doorbell's or camera's `event`, a `button` and an `input_button` have no
state that lasts, so they raise an alert each time they go off, and the banner
stays for 30 seconds. For an `event`, `state` names the types that count, such
as `ring`; left out, all of them do.

#### A camera at the door

Give an alert a camera, and its live picture comes up over whatever page is
showing when the alert goes off:

```yaml
alerts:
  - entity: event.front_doorbell
    camera: camera.front_door
    message: Someone's at the door
  - entity: binary_sensor.driveway_person
    camera: camera.driveway
    seconds: 60
    wake: false
```

| Option    | Default | Notes                                                    |
| --------- | ------- | -------------------------------------------------------- |
| `camera`  | none    | The camera to show.                                      |
| `seconds` | `30`    | How long it stays up; `0` leaves it until it's closed. Without a camera, how long the banner of an `event` or button stays. |
| `wake`    | `true`  | In Kiosk Satellite, turns the screen on and ends the screensaver, and holds it off until the camera goes (with `seconds: 0`, only the first two). |

It goes away by itself. **✕** or a tap outside closes it sooner, and a tap on
the picture opens the camera's own view, which stays until you close it. A
sensor that's still on then shows as a banner, as any alert does, and a tap on
that opens the camera again. Another press while it's up starts the time over.

It shows only for news: something that was already on when the dashboard
loaded, or that happened while the tablet was offline, doesn't bring it up.
Nor does anything while you're editing.

### Card options

| Option       | Default                                    | Notes                                               |
| ------------ | ------------------------------------------ | --------------------------------------------------- |
| `pages`      | (required)                                 | At least one page.                                  |
| `card_theme` | `luxframe`                                 | `luxframe`, `storybook`, `nothing` or `ha`: how cards are drawn. See [Theming](#theming). Also under Customize → Look → Theme. |
| `theme`      | `auto`                                     | `auto`, `light` or `dark`. (`ha`, from before `card_theme`, still means `card_theme: ha`.) Also under Customize → Look → Theme, as **Appearance**. |
| `language`   | `auto`                                     | `auto` follows Home Assistant; `en`, `de`, `es`, `fr`, `it` or `nl` sets one for LuxFrame alone. See [Languages](#languages). Also under Customize → Look → Theme. |
| `background` | a soft gradient; black or white in [Nothing](#nothing) | A picture's address, such as `/local/wall.jpg` or one in the media folder, or any CSS background, e.g. `center / cover url('/local/wall.jpg')`. A page's own [`background`](#a-pages-wallpaper) wins. |
| `backgrounds` | none                                      | [Wallpapers that follow the house](#wallpapers-that-follow-the-house): `background` with `conditions`; the first met shows in place of `background`. A page's own list wins. Also under Customize → Look → Background. |
| `tint`       | the background image's average color       | The color the glass picks up, e.g. `"#e07a2c"`, or `artwork`: the color of the artwork playing on the [quick panel's speaker](#quick-panel-and-assist), and the wallpaper's while nothing plays. Also under Customize → Look → Background. |
| `home_after` | `120`                                      | Seconds without a touch before going back to the start page; `0` stays on the page. Also under Customize → Pages. |
| `lock_editing` | `false`                                  | `true` stops a hold from starting editing. See [Locking editing](#locking-editing). Also under Customize → Locks. |
| `pin`        | none                                       | 4 to 8 digits, in quotes, asked for before editing. See [A PIN](#a-pin). Also under Customize → Locks. |
| `pin_entities` | none                                     | Devices, scenes and scripts that ask for the `pin` before they're used. Also under Customize → Locks. |
| `live_dimming` | `true`                                   | Lights dim as you drag; `false` sends the brightness only when you let go. Also under Customize → Look → Tiles. |
| `accent`     | the theme's (orange)                       | The color of sliders, focus rings and things that are on, e.g. `"#0a84ff"`. Also under Customize → Look. |
| `scale`      | `1`                                        | How big everything is drawn, from `0.7` to `1.5`: larger for a tablet read from across the room, smaller to fit more on a small one. Also under Customize → Look. |
| `alerts`     | none                                       | [Alerts](#alerts): entities that raise a banner on every page, or bring up a camera. |
| `height`     | `calc(100dvh - var(--header-height, 0px))` | Becomes `100dvh` when Kiosk Satellite hides HA's header. |
| `quick_panel` | on: what's playing, nothing pinned        | `dock`, `pinned`, `brightness`, `media_player`; `false` turns the panel off. See [Quick panel](#quick-panel-and-assist). |
| `navigation` | `dots`                                     | `bar` shows a [page bar](#the-page-bar) of every page's icon and name in place of the page dots; `icons` shows the icons alone; `none` shows nothing and gives the room to the pages. Also under Customize → Pages. |
| `badges`     | none                                       | [Badges](#badges) on every page with a title bar.    |
| `badge_align` | `right`                                   | `left`, `center` or `right`: where badges sit in the title bar. A page's own `badge_align` wins. |
| `badge_style` | `pill`                                    | `plain` shows badges with no background. A page's own `badge_style` wins. |
| `assist`     | `true`                                     | `false` hides Ask; `{agent_id}` picks the conversation agent. |
| `style`      | `auto`                                     | `glass`, or `flat` for solid tiles with no blur. `auto` goes flat on a device that can't blur, or blurs below 30 frames a second: checked once for each LuxFrame version, and as pages are swiped. |
| `tile_style` | `center`                                   | `corner` lays tiles out as Apple's Home app does: the icon in a circle at the top left, the name and state at the bottom left. `state` puts the icon in a chip at the top left, where it is (or what it is, on a room page) over its name, and its state in large type at the bottom; something that's on glows in its color, brighter for a brighter light. Not used by [Storybook](#storybook) or [Nothing](#nothing). Also under Customize → Look. |
| `media_style` | `standard`                                 | `cassette` shows what's playing, in the quick panel and a speaker's details, as a tape: the artwork is its label with the title written across the top, and the reels turn while it plays, the tape winding from one to the other as the song goes on. Under it, a readout shows whether it's playing, the time and the speaker; in the details, the counter under that is the bar to seek with. The speakers and library are as before. Also under Customize → Look → Tiles. |
| `media_image` | none: a speaker                           | A picture shown in place of the artwork when a speaker has none, or nothing is playing: on what's-playing tiles, in the quick panel and a speaker's details, and as the cassette's label. A picture's address, as for [pictures on tiles](#pictures-on-tiles). A now-playing tile's own `image` wins. Also under Customize → Look → Tiles, as **When there's no artwork**. |
| `corner_radius` | the theme's                             | Corner radius of tiles, panels and sheets in pixels; `0` is square. Unset, it's 22, with `card_theme: ha` the HA theme's card radius, 6 on Storybook's drawings and 28 on Nothing's cards. Also under Customize → Look. |

### Languages

LuxFrame speaks English, German, Spanish, French, Italian and Dutch, and
follows the language set in your Home Assistant profile. In any other
language it shows in English.

To give a tablet's dashboard its own, choose one in **Customize → Look →
Theme → Language**, or set it in YAML:

```yaml
type: custom:luxframe-card
language: de   # or auto (the default), en, es, fr, it, nl
```

It covers LuxFrame's own words, and how it writes dates and numbers. These
stay as they are:

- **What Home Assistant words itself**, such as a device's state or the names
  in its own cards and dialogs: those are in your profile's language.
- **The names you've given** devices, rooms and pages.
- **12 or 24 hours**, which follows your profile's time format.
- **Assist**, which is asked in your profile's language.
- **YAML**, its options, and the messages about a mistake in it: English.

The translations were written by an AI model, using Home Assistant's own terms
where it has them, and haven't been checked by native speakers. If something
reads oddly, please [open an issue](https://github.com/wallacegsr/luxframe/issues)
with the better wording, or correct it in [`src/languages`](src/languages) and
send a pull request. [Adding a language](#adding-a-language) takes one file.

## Theming

LuxFrame's own look is frosted glass, inspired by visionOS: translucent,
blurred tiles over a soft gradient, white text, and bright tiles for anything
that's on. It looks best over a photo, so try setting `background` to a
wallpaper in `/local/`. The glass then takes on the wallpaper's color
automatically. Set `tint` to choose that color yourself, or to `artwork` to
take it from what's playing.

Icons of things that are on take a color by kind, as in Apple's Home app:
lights yellow, fans light blue, switches green, locks blue, shades and blinds
sky blue, speakers purple, and a thermostat the color of what it's doing.
Scenes, scripts and everything else use the accent.

`card_theme` picks how cards are drawn:

- `card_theme: luxframe`, the default, is the glass.
- `card_theme: storybook` draws them as flat, animated scenes. [More
  below](#storybook).
- `card_theme: nothing` draws them in dot-matrix type on black or off-white, with
  red for what's on, over a plain black or white page. [More below](#nothing).
- `card_theme: ha` drops LuxFrame's colors and borrows the active Home Assistant
  theme instead: `lovelace-background`, `ha-card-background`,
  `ha-card-backdrop-filter`, `ha-card-box-shadow`, `ha-card-border-radius`,
  `primary-text-color`, `secondary-text-color`, `state-icon-active-color` and
  the theme's font. Glass-style HA themes, such as the
  [visionOS theme](https://github.com/Nezz/homeassistant-visionos-theme), carry
  straight over.

In the first three, `theme: auto` picks light or dark from Kiosk Satellite, then
Home Assistant, then the device; `light` and `dark` force one.

Whichever you pick, any Home Assistant theme can fine-tune LuxFrame by setting
`luxframe-*` variables. These win over everything else, and they can differ
between the theme's light and dark modes:

```yaml
# themes/my-theme.yaml
My theme:
  luxframe-accent: "#32d74b"
  luxframe-radius: 28px
  modes:
    dark:
      luxframe-backdrop: "center / cover no-repeat url('/local/night.jpg')"
```

| Variable                     | What it colors                         |
| ---------------------------- | -------------------------------------- |
| `luxframe-backdrop`          | The background behind every page       |
| `luxframe-tint`              | The color mixed into the glass         |
| `luxframe-surface`           | Tiles and pills (replaces the tint mix) |
| `luxframe-surface-active`    | Tiles for things that are on           |
| `luxframe-blur`              | The `backdrop-filter` on tiles         |
| `luxframe-shadow`            | Tile shadow and edge highlight         |
| `luxframe-text`              | Main text                              |
| `luxframe-muted`             | Secondary text and sensor chips        |
| `luxframe-faint`             | Page dots and the version label        |
| `luxframe-text-active`       | Text on an "on" tile                   |
| `luxframe-muted-active`      | State text on an "on" tile             |
| `luxframe-accent`            | Icons of things that are on, when their kind has no color of its own |
| `luxframe-color-light`, `-fan`, `-switch`, `-lock`, `-cover`, `-media` | Icons of lights, fans, switches, locks, shades and speakers that are on |
| `luxframe-danger`, `luxframe-success` | Remove and confirm buttons; a badge that ran |
| `luxframe-control`           | Buttons, chips and fields on glass and sheets |
| `luxframe-radius`            | Tile corner radius (`corner_radius` in the config wins) |
| `luxframe-radius-s`, `luxframe-radius-icon` | Fields and list rows; icon squares such as artwork |
| `luxframe-font`              | Font family                            |

### Storybook

With `card_theme: storybook`, every tile is a small scene that does what the
device does. A lamp glows as bright as it's set and in its color, a fan turns at
its speed, curtains and the garage door stand as far open as they are, a
radiator gives off heat while it's heating, and the weather, sun and energy
tiles are a landscape under the sky as it is now. [Rooms](#rooms) put all of a
room's devices in one picture.

- **The drawing** is chosen by what the device is, what it's called and the room
  it's in: "Bedside Lamp", "Desk Lamp" and "Porch Light" each get their own, and
  a scene called "Good Night" or "Movie Time" does too. Names work in every
  language LuxFrame speaks. A wider tile has more furniture in it. When it
  guesses wrong, [choose another](#choosing-a-drawing).
- **The color** is the room's, so tiles from one area match its room tile. A
  device in no area has its kind's.
- **The button** is yellow for on and brown for off. Taps, holds and drags do what
  they do in the glass, and a tile with no button has nothing to switch.
- **Dark** turns the drawings to night, with dark windows and glowing lamps. Out of
  doors goes by the sun instead.
- **[A picture of your own](#pictures-on-tiles)** replaces the drawing.

The [xBloom page](#xbloom-page) is a coffee bar, with the machine on it in the color
of yours. Cameras and photos hang in a frame, calendars and to-do lists are on paper,
and [Home Assistant cards](#home-assistant-cards) lie on a plain sheet of it. Page
backgrounds, titles, badges, pop-ups and the quick panel stay glass, and Santa
keeps his own scenes. `tile_style` doesn't apply here. Movement stops on devices
set to reduce motion.

#### Choosing a drawing

Tap a tile while editing and pick one under **Drawing**; **All drawings** shows
the rest. Or name it in YAML, on an `entity`, `switch`, `button`, `sensor`,
`number` or `lock` tile, or a device on a room, scenes or home page:

```yaml
- type: switch
  entity: light.back_deck
  drawing: string-lights
```

Any drawing goes with any device, and does what it can with it: a radiator on a
smart plug warms up while the plug's on. They are:

- lights: `floor-lamp`, `bedside-lamp`, `table-lamp`, `desk-lamp`,
  `ceiling-light`, `pendant`, `porch-light`, `string-lights`, `christmas-tree`
- things: `wall-switch`, `coffee`, `fan`, `radiator`, `tv`, `speaker`, `vacuum`,
  `alarm`, `button`, `sideboard`
- openings: `curtains`, `blinds`, `window`, `door`, `doorway`, `garage`, `lock`
- doors with a lock: `front-door`, `back-door`, `patio-door`, `gate`, `shed`, `car`,
  `safe`
- scenes: `candles`, `dinner`, `bedtime`, `sunrise`, `leaving`
- readings: `gauge`, `thermometer`, `water`, `battery`

### Nothing

With `card_theme: nothing`, tiles are near-black or off-white cards with a faint
grain, lettered in dots. Whatever is on is red.

- **Names and figures** are in dot-matrix type, in capitals and without accents. A
  name it has no letters for, such as one in Chinese or Cyrillic, or that's too
  long for its card, is in LuxFrame's usual type, as are states, lists and
  sentences.
- **Lights, fans and covers** show how far they're up on a bar, in steps or as slats
  down the side of the card. Drag up or down anywhere on the card to change it.
- **Controls** are round buttons and pills: the thermostat's modes from medium up,
  and on large tiles an alarm's modes, or **Disarm** while it's armed. A panel that
  wants its code opens to ask for it.
- **The weather** has the hours and days ahead on it from medium up.
- **The [xBloom page](#xbloom-page)** has the brew in a ring of dots, and its pours
  over time.
- **Light or dark** goes by `theme`, as in the glass.

Taps, holds and drags do what they do in the glass, and [a picture of your
own](#pictures-on-tiles) goes behind the card's words. Pages are plain black in the
dark and white in the light, to match the cards, until you choose a `background`.
Titles, badges, pop-ups and the quick panel stay glass, in gray. Red is the cards' only color, so
`accent` changes what stays glass and not them, and `tile_style` doesn't apply; of
the `luxframe-*` variables, they take the radius and the font. Movement stops on
devices set to reduce motion.

The look is that of [nothing-card](https://github.com/messtt/nothing-card) by
messtt, as are most of the letters and pictograms, under the [MIT
license](src/nothing/font.ts). LuxFrame isn't affiliated with or endorsed by
Nothing Technology.

## Kiosk Satellite

[Kiosk Satellite](https://github.com/jxlarrea/kiosk-satellite) handles the
tablet side: wake on motion, screensavers, screen power, voice. When LuxFrame
finds `window.kioskSatellite`, it:

- follows the app's Home Assistant light/dark setting, live;
- goes back to page 1 when the screen turns on or the screensaver ends;
- fills the whole screen when the app hides HA's header;
- moves the tablet's backlight from the quick panel's brightness slider.

Outside Kiosk Satellite none of this runs and the card behaves normally.

## Develop

```bash
npm install
npm run dev        # open /dev/ for the page with a mock Home Assistant
npm run build      # typecheck, then write dist/luxframe.js and dist/luxframe-santa.js
npm test           # the tests in test/, once; npx vitest watches
npm run lint       # oxlint
npm run strings    # bring src/languages in step with the source
```

GitHub runs the lint, tests and build on every push, and the tests and build
again before a release. The build compacts the CSS and HTML inside templates
(`build/compact-templates.ts`), which `npm run dev` leaves as written.

Add `?wall` to the dev URL to put a sample wallpaper behind the pages, `?dark`
to preview dark mode, `?icons` to draw icons where Home Assistant would
(outside it, entity icons fall back to a first letter), `?slow` to hold the
states back four seconds and see tiles load, `?nav=bar` (or `?nav=icons`) to show the page bar, `?theme=ha` to preview against
a stand-in Home Assistant theme, `?card_theme=storybook` (or `nothing`, `luxframe` or `ha`) for that
theme with pages of [rooms](#rooms) and devices first, everything in the rooms on (`&rooms=quiet` leaves it off), `?lang=de` for a Home Assistant in German, `?santa` to put
[Santa](#santa) first (`?santa=preview` flies the whole route in 25 minutes, and
`?santa=world` or `village` shows that), or `?override` to see a `luxframe-*` variable
take effect. The clock page shows the
version and commit in its corner, and the browser console logs them too, so a
stale install on a tablet is easy to spot.

### Adding a language

`npm run strings -- pl` starts `src/languages/pl.json` with every text LuxFrame
has, blank. Fill them in as you go: a blank one shows in English. Restart
`npm run dev`, then `?lang=pl` shows it.

- `{name}` and the like are filled in by LuxFrame. Keep them, anywhere in the
  sentence.
- A word after `|` tells two meanings apart, as in `Open|state` ("it's open")
  and `Open` ("open it"), and isn't shown.
- Texts about a number have a line for each plural the language has.
- Words in backquotes are YAML, and stay as they are.

In the source, English is written where it's shown, inside `t('…')`: `tn` for a
number of something, `rich` for text with markup in it, and `msg` for a table
that's put through `t` later (see `src/i18n.ts`). After changing any of it, run
`npm run strings`, which adds what's new, blank, and takes out what's gone. The
tests check that every language has every text, with the same blanks, and that
no English is written where it can't be translated.

### Releasing

Bump `version` in `package.json` and the changelog together, tag
`vX.Y.Z`, and push the tag. The release workflow builds and attaches
`luxframe.js` and `luxframe-santa.js`, and uses the version's changelog section as the release notes,
which Home Assistant shows with the update. `node scripts/release-notes.mjs
vX.Y.Z` prints them.
