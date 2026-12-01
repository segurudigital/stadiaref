# API

Config, the JavaScript API, events, and the core library.

- [Config](#config)
- [Keys](#keys)
- [JavaScript API](#javascript-api)
- [Events](#events)
- [The core library](#the-core-library)

## Config

Every way of loading StadiaRef takes the same keys. (The WordPress settings page covers labels, start hidden, dock, profile, the class converter and auto-address; set any other key with `window.stadiarefConfig` in your theme.)

| How you loaded it | Where config goes |
|---|---|
| Astro integration | `stadiaref({ … })` in `astro.config.mjs` |
| Vite plugin | `stadiaref({ … })` in `vite.config.js` |
| Dynamic import | `stadiaref.init({ … })` |
| Script tag | `window.stadiarefConfig = { … }` before the tag |
| WordPress | **Settings → StadiaRef** |

| Key | Values | Default | What it does |
|---|---|---|---|
| `profile` | `'generic'`, `'app'`, `'titan'`, or a registered name | `'generic'` | How addresses on the page are sorted into tiers and checked. `record` and `rule` are registered too; they check record addresses and SDS rule ids, and are not page profiles. See [Addressing](addressing.md#profiles) |
| `labels` | `'full'`, `'icons'`, `'off'` | `'full'` | How addresses are drawn |
| `tiers` | Any of `'section'`, `'block'`, `'element'` in an array | all three | Which tiers show. This is the Show control |
| `autoAddress` | `true`, `false` | `false` | Temporary addresses for elements that have none |
| `outline` | `'off'`, `'section'`, `'block'` | `'off'` | Guide outlines |
| `startHidden` | `true`, `false` | `true` | Load hidden until the toggle key is pressed |
| `watch` | `true`, `false` | `true` | Re-survey when the route changes or content mounts |
| `theme` | `'auto'`, `'light'`, `'dark'` | `'auto'`, or the theme last chosen with `setTheme()` in this browser | Toolbar theme |
| `dock` | `'bottom-right'`, `'bottom-left'`, `'top-right'`, `'top-left'`, `'auto'`, `'host'` | `'bottom-right'` | Which corner. `'host'` draws the toolbar inside your own page element (see `mount`) |
| `mount` | A CSS selector | none | With `dock: 'host'`, the element the toolbar is drawn in, inline, with no fixed positioning. If the selector finds nothing the toolbar docks bottom-right; it moves in when the element appears. See [Toolbar in your own chrome](#toolbar-in-your-own-chrome) |
| `dockOffset` | `{ top, right, bottom, left }` in pixels | none | Extra distance from the edges, on top of the device's safe area |
| `keys` | See [Keys](#keys) | See below | Shortcut keys |
| `user` | `{ name, role }` or `null` | `null` | The display-only identity pill. Other fields are discarded (`id` and `email` are still accepted by the types, deprecated, until 4.0) |
| `classConverter` | `true`, `false` | `false` | Turn `dataref-` classes into `data-ref` attributes |
| `pageSlug` | A string | From the URL | The slug auto-address builds on |
| `drill` | `true`, `false` | `true` | Drill-down: **Drill in** on the card narrows the labels to one section or block, with a breadcrumb. `false` takes the button off the card |
| `hint` | `true`, `false` | `true` | With labels off, show the address and tier beside the pointer after it rests for a moment. Never on touch |
| `tree` | `'overlay'`, `'push'` | `'overlay'` | How the Tree opens. `'push'` makes it a full-height column on the right and tells the page its width, so the page can make room. See [Tree push mode](#tree-push-mode) |
| `click` | `'card'`, `'copy'` | `'card'` | What a label click does: open the [address card](#the-address-card), or copy the address as before 3.3. A page still configured through a 2.x object (`seguruDebugConfig`, `sdtConfig`) keeps `'copy'` unless it sets `click` |

The Astro integration and the Vite plugin take one more option, `setup`: the path to a module in your project whose default export receives the API before the first survey. Use it to register a profile or wire up listeners. It is only loaded on the dev server. See [Your own profile](addressing.md#your-own-profile).

Example:

```js
stadiaref.init({
  profile: 'app',
  tiers: ['section', 'block'],
  dock: 'bottom-left',
});
```

When the same key is set in more than one place, the order is: `init()` and the setters, then `window.stadiarefConfig`, then the WordPress settings, then `data-*` attributes on the script tag, then the defaults.

The script tag accepts `data-profile`, `data-labels`, `data-theme`, `data-dock`, `data-mount`, `data-click`, `data-tree` and `data-hotkey`.

## Keys

```js
stadiaref.init({
  keys: {
    toggle: 'D',     // show or hide everything
    labels: 'L',
    section: '1',
    block: '2',
    element: '3',
    pick: 'P',
    find: '/',
    outline: 'O',
    hide: 'Escape',  // leave Pick or Find, otherwise hide everything
  },
});
```

Set a key to `false` to turn it off. Pass only the keys you want to change.

- Keys match the character typed, so they work on any keyboard layout, including ones where a digit or `/` needs Shift.
- Keys are ignored while the user types in an input, a textarea, a select or an editable element, and when Cmd, Ctrl or Alt is held.
- While a modal dialog belonging to your app is open, StadiaRef leaves Esc to the dialog, unless Pick or Find is open. Then Esc closes that first and the dialog stays.

## JavaScript API

The API is the default export of the package and is also on `window.stadiaref`.

```js
import stadiaref from 'stadiaref';
// or, with a script tag:
const stadiaref = window.stadiaref;
```

Setters called before StadiaRef has finished starting are queued and applied when it is ready. To wait for it:

```js
await stadiaref.ready;   // a promise, resolved once StadiaRef has started
```

`stadiaref:ready` also fires on `window`, but a listener added after start misses it. The promise doesn't have that problem.

### Lifecycle

| Method | What it does |
|---|---|
| `version` | The version string |
| `ready` | A promise that resolves when StadiaRef has started |
| `init(config)` | Apply any [config keys](#config), at any time. `init({ startHidden: false })` after start shows the toolbar |
| `show()` / `hide()` / `toggle()` | Show or hide the toolbar and labels |
| `isVisible()` | `true` or `false` |
| `refresh()` | Survey the screen again now. Rarely needed with `watch` on |

### What is drawn

| Method | What it does |
|---|---|
| `setLabels(mode)` / `getLabels()` | `'full'`, `'icons'` or `'off'` |
| `setTiers(tiers)` / `getTiers()` | An array of `'section'`, `'block'`, `'element'` |
| `setAutoAddress(on)` / `getAutoAddress()` | `true` or `false` |
| `setOutline(mode)` / `getOutline()` | `'off'`, `'section'` or `'block'` |
| `setProfile(name)` / `getProfile()` | Switch profile and re-classify |

```js
stadiaref.setTiers(['element']);   // elements only
stadiaref.setTiers(['section', 'block', 'element']);
stadiaref.setTiers([]);            // no labels
```

### Finding

| Method | What it does |
|---|---|
| `pick()` | Start Pick. `pick(false)` stops it |
| `find(query)` | Open Find with `query`. Returns the matching addresses as an array. `find(false)` closes it |
| `toggleTree()` | Open or close the Tree panel |
| `getTreeWidth()` | The width in pixels the Tree takes from the page: its width while open with `tree: 'push'`, otherwise 0 |

#### Tree push mode

With `tree: 'push'` the Tree opens as a full-height column on the right. While it is open StadiaRef sets `--stadiaref-tree-w` on `<html>` to its width (`0px` once shut) and fires `stadiaref:tree`. Reserve the space with one line of CSS:

```css
body { margin-right: var(--stadiaref-tree-w, 0); }
```

Or listen for the event:

```js
window.addEventListener('stadiaref:tree', ({ detail }) => {
  appShell.style.paddingRight = detail.width + 'px';
});
```

The toolbar, when docked on the right, moves left of the column. Nothing is written before StadiaRef is first shown.

### The address card

| Method | What it does |
|---|---|
| `card(address)` | Open the card for an address (the first element that carries it) or an element. Returns `true` if a card opened. `card(false)` closes it. Works with `click: 'copy'` too |
| `getClick()` | `'card'` or `'copy'`. Set it with `init({ click })` |
| `setLookup(fn)` | Add rows to every card. `setLookup(null)` removes them |
| `onAddress(fn, label)` | Add one button, `label` (default `'Send'`), to every card. A click calls `fn(address, context)`. `onAddress(null)` removes it. See [Integrations](integrations.md#5-your-action-on-the-address-card-onaddress) |
| `drill(address)` / `getDrill()` | Narrow the view to an address or element (unless `drill: false`). `drill(false)` leaves. `getDrill()` is the address drilled into, or `null` |

`fn(address, element)` returns an array of rows, or a promise of one. While a promise is pending the card shows *Looking up…*; an answer that arrives after the card has moved on is dropped.

```js
stadiaref.setLookup(async (address, element) => {
  const entry = await myRegistry.get(address);
  return [
    { label: 'Lock', value: entry.locked ? 'Locked' : 'Draft', tone: entry.locked ? 'ok' : 'warn' },
    { label: 'Spec', value: 'Open', href: entry.specUrl },
  ];
});
```

| Row field | What it is |
|---|---|
| `label` | The name on the left |
| `value` | The value. Shown as text, never as HTML |
| `tone` | Optional: `'ok'`, `'warn'`, `'error'` or `'muted'` |
| `href` | Optional: makes the value a link that opens in a new tab. Only `http:`, `https:` and `mailto:` links are kept |

An empty array, `null`, a throw or a rejected promise shows no rows (the last two with a console warning).

### Toolbar

| Method | What it does |
|---|---|
| `setTheme(mode)` / `getTheme()` | Set `'auto'`, `'light'` or `'dark'`. `getTheme()` returns the theme in use |
| `setDock(corner)` / `getDock()` | Move the toolbar. `setDock({ mount: '#selector' })` draws it inside that element; `getDock()` then returns `'host'` |

#### Toolbar in your own chrome

An app with its own top bar or review panel can hold the toolbar itself:

```js
stadiaref.init({ dock: 'host', mount: '#review-bar .tools' });
```

The toolbar is drawn inside that element, in a shadow root of its own, so your CSS doesn't reach it and its CSS doesn't reach your page. It sits inline: no fixed positioning, no corner offsets. The Tree, Find, the card and the toast still open over the page, from the bottom-right corner. While one of your modal dialogs is open the toolbar moves into it, as it does from a corner, and comes back when it closes. When the element is removed (a route change) the toolbar docks in the corner until an element matching `mount` appears again.
| `setKeys(keys)` / `getKeys()` | Change shortcut keys |
| `setUser(user)` / `getUser()` | Set or clear the identity pill |

The identity is deliberately display-only. StadiaRef retains only `name` and
`role`; identifiers, email addresses, tokens and other fields are discarded.
The display fields are also visible to other scripts on the page through
`getUser()` and the `stadiaref:user-change` event, so pass a pseudonym when a
real name is unnecessary.

In TypeScript, `init({ user })` and `setUser()` take `UserInput`, which still
lists `id` and `email` (deprecated: ignored since 3.2.0, removed in 4.0) so code
written for 3.1 compiles. `getUser()` and the event give back `User`, which has
only `name` and `role`.

### Addresses and profiles

| Method | What it does |
|---|---|
| `classify(address)` | `'section'`, `'block'`, `'element'` or `'unclassified'`, using the active profile. With a nesting-based profile it looks at the element on the page that carries the address |
| `validate(address)` | `{ valid, problems }`. The problems are sentences for people. Don't match on their wording |
| `registerProfile(profile)` | Add your own profile. See [Addressing](addressing.md#your-own-profile) |

## Events

StadiaRef fires events on `window`.

```js
window.addEventListener('stadiaref:address-click', (event) => {
  const { address, tier, element, source, copied } = event.detail;
  // file a note, open a panel, send it to your tracker
});
```

| Event | When | `detail` |
|---|---|---|
| `stadiaref:ready` | Started and the API is callable | `{ version }` |
| `stadiaref:show` | Toolbar shown | `{}` |
| `stadiaref:hide` | Toolbar hidden | `{}` |
| `stadiaref:address-click` | Someone picked an address to copy | `{ address, tier, element, source, copied }` |
| `stadiaref:address-hover` | The pointer entered a label | `{ address, tier, element }` |
| `stadiaref:address-leave` | The pointer left a label | `{ address, tier, element }` |
| `stadiaref:card` | The address card opened or closed | `{ open, address, tier, element }` |
| `stadiaref:drill` | Drill-down entered, moved or left | `{ address, tier, element }`, all `null` when left |
| `stadiaref:tree` | The Tree opened or closed, or its pushed width changed | `{ open, width }`. `width` is 0 with `tree: 'overlay'` |
| `stadiaref:labels-change` | Label mode changed | `{ labels }` |
| `stadiaref:tiers-change` | The Show control changed | `{ tiers }` |
| `stadiaref:auto-address-change` | Auto-address switched | `{ autoAddress }` |
| `stadiaref:outline-change` | Outline mode changed | `{ outline }` |
| `stadiaref:theme-change` | The theme in use changed | `{ theme, mode }` |
| `stadiaref:user-change` | `setUser()` was called | `{ user }` |

- `address` is the Stadia Address.
- `tier` is `'section'`, `'block'`, `'element'` or `'unclassified'`.
- `element` is the page element that carries the address.
- `source` says where the click came from: `'label'` (a label, a +N row or the address chain, with `click: 'copy'`), `'card'` (the card's Copy), `'brief'` (the card's Copy for a brief; the clipboard holds the brief line, `address` is still the address), `'pick'`, `'find'` or `'tree'` (a row's copy button).
- With the card on, a label click opens the card and fires `stadiaref:card`, not `stadiaref:address-click`. A copy from the card fires `stadiaref:address-click`.
- `copied` is `true` if the address reached the clipboard. Browsers block the clipboard on pages that aren't served securely, such as a dev server opened from a phone by IP address, so check it if you rely on the copy.

StadiaRef tries the copy and shows its toast before the event fires. It keeps no record of addresses and sends nothing anywhere. The only thing it stores is your theme choice, in the browser's local storage. What happens with an address after that is up to your listener. [Integrations](integrations.md) has worked examples.

## The core library

`stadiaref/core` is the grammar on its own: no DOM, no toolbar. It runs in Node, so a test or a CI check can use the same rules the toolbar does.

```js
import { classify, validate, parse, registerProfile } from 'stadiaref/core';

classify('home-hero-card-01', { profile: 'titan' });
// 'block'

validate('Home_Hero');
// { valid: false, problems: ['uppercase letters', 'underscore'] }

parse('ops-app-jobs-card-02', { profile: 'app' });
// { address: 'ops-app-jobs-card-02', profile: 'app',
//   parts: { product: 'ops', surface: 'app', path: 'jobs-card-02' } }

validate('m4c-job-1042', { profile: 'record' });
// { valid: true, problems: [] }

parse('rh-fb-260909-k3m7q', { profile: 'record' });
// parts: { tenant: 'rh', type: 'fb', number: '260909-k3m7q' }

validate('sds-g-04', { profile: 'rule' });
// { valid: true, problems: [] }

parse('sds-g-04', { profile: 'rule' });
// parts: { id: 'g-04' }
```

| Function | Returns |
|---|---|
| `validate(address, { profile })` | `{ valid, problems }`. Checks the core rules, then the profile's |
| `classify(address, { profile, context })` | A tier, or `'unclassified'` |
| `parse(address, { profile })` | The address split into the parts the profile defines. For `app`, where the screen ends and the part begins can't be told from the text alone, so the rest comes back as one `path` |
| `registerProfile(profile)` | Adds a profile. The toolbar shares this registry, so a profile registered here is available to it |
| `profiles` | The names of the registered profiles |

`profile` defaults to `'generic'`.

A profile's own `classify()` returns a tier or `null`, and its `validate()` returns a list of problems. These functions wrap that: `null` becomes `'unclassified'`, and the list becomes `{ valid, problems }`.

The `generic` and `app` profiles work tiers out from nesting, so `classify()` needs a `context` for them: `{ depth, hasAddressedChildren }`. Without one it returns `'unclassified'`. The `titan` profile reads the tier from the address and needs no context.

`record` and `rule` are built in the same way. Pass `{ profile: 'record' }` or `{ profile: 'rule' }` here. A record address is `<tenant>-<type>-<number>` (`m4c-job-1042`): the tenant is the client, the type is one of `job`, `enq`, `quo`, `prp`, `ord`, `dlv`, `fb`, `apv`, `rq`, `set`, `inv`, `ap`, and the number is digits or a HUB tracking number (`260909-k3m7q`). `hub`, `vulcan`, `sync` and `print` never start one. A rule id is `sds-<id>` (`sds-g-04`). Neither address is a `data-ref`, and neither has a page tier, so `classify` returns `'unclassified'` when `validate` says it is valid. `RECORD_TYPES` and `RESERVED_PREFIXES` are the closed lists. The display form (`M4C·JOB-1042`) belongs to SDS; this package checks the lower-case form only.

The toolbar's `validate(address)` uses the active profile and takes no profile argument. To check a record address without relabelling the page, call `stadiaref/core` as above. `init({ profile: 'record' })` does switch the page.

A check that every address in a built page is well-formed and unique:

```js
import { readFileSync } from 'node:fs';
import { validate } from 'stadiaref/core';

const html = readFileSync('dist/index.html', 'utf8');
const addresses = [...html.matchAll(/data-ref="([^"]+)"/g)].map((m) => m[1]);

const seen = new Set();
for (const address of addresses) {
  const { valid, problems } = validate(address, { profile: 'titan' });
  if (!valid) throw new Error(`${address}: ${problems.join(', ')}`);
  if (seen.has(address)) throw new Error(`${address} appears twice`);
  seen.add(address);
}
```

## Names from 2.x

The old global, config keys, methods and events still work through 3.x. [Migrating from 2.x](migrating-from-2.x.md) maps each one to its new name.
