# Changelog

## [11.3.1](https://github.com/910-software-solutions/lathe/compare/v11.3.0...v11.3.1) (2026-12-16)


### Bug Fixes

* **app:** backToActions' focus watch can be cancelled, and each test cancels any left running ([a504bf5](https://github.com/910-software-solutions/lathe/commit/a504bf580d3858c91e4be181a9ffa5fc4229a751))
* **store:** a data file changed within the timestamp tick of the last scan is reloaded (git's racily-clean rule) ([85b8766](https://github.com/910-software-solutions/lathe/commit/85b8766ab9cc8dc073c038bfd73a66770b06453b))

## [11.3.0](https://github.com/910-software-solutions/lathe/compare/v11.2.2...v11.3.0) (2026-12-14)


### Features

* Lathe multi-arch CI image (arm64 Node 26.13.1) with seeded npm cache; DuckDB/AVX2 checks stay amd64-only ([e7d0ed0](https://github.com/910-software-solutions/lathe/commit/e7d0ed0b27cda17b0160b71ca54bb2cf55dedbaa))

## [11.2.2](https://github.com/910-software-solutions/lathe/compare/v11.2.1...v11.2.2) (2026-12-13)


### Bug Fixes

* **lathe:** vendor the DuckDB baseline tarball in the repo, so a plain npm ci on npm 12 installs it ([5396393](https://github.com/910-software-solutions/lathe/commit/53963934588eea46fbcfcf221f073c6f9ca06017))

## [11.2.1](https://github.com/910-software-solutions/lathe/compare/v11.2.0...v11.2.1) (2026-12-13)


### Bug Fixes

* **lathe:** pin lathe-duckdb-linux-x64-baseline 2.0.0-r.1, so Lathe runs on Linux x64 CPUs without AVX2 ([808247d](https://github.com/910-software-solutions/lathe/commit/808247d4a4fac9aabe92d063c95114af995ad8fb))

## [11.2.0](https://github.com/910-software-solutions/lathe/compare/v11.1.0...v11.2.0) (2026-12-12)


### Features

* spec(standards): LA-STD-TRACEABILITY-R01-T01 runs the local checks once, at send, with the batch run as the gate ([ae13947](https://github.com/910-software-solutions/lathe/commit/ae139477d4946dcee65762f84ce81f4c973c123b))


### Bug Fixes

* **lathe:** run on CPUs without AVX2: a baseline build of DuckDB 2 for Linux x64 ([5504c94](https://github.com/910-software-solutions/lathe/commit/5504c94168f35c3f8ffd666e6c49c19601cc2d77))


### Documentation

* **contributing:** run the local checks once, before review ([4a2eb66](https://github.com/910-software-solutions/lathe/commit/4a2eb66e7aee7b9b9d4a2a99d02825a78ac8f93f))

## [11.1.0](https://github.com/910-software-solutions/lathe/compare/v11.0.0...v11.1.0) (2026-12-05)


### Features

* **app:** a product opens on its Dashboard ([#29](https://github.com/910-software-solutions/lathe/issues/29)) ([5accc66](https://github.com/910-software-solutions/lathe/commit/5accc6654d2c6ff06339505ad670530296f45e35))

## [11.0.0](https://github.com/Jared4Robertson/lathe/compare/v10.0.0...v11.0.0) (2026-11-25)


### ⚠ BREAKING CHANGES

* **domain-modeling:** generated components and libraries make guarantees for their consumers, and a pattern names its maker ([#26](https://github.com/Jared4Robertson/lathe/issues/26))

### Features

* **domain-modeling:** generated components and libraries make guarantees for their consumers, and a pattern names its maker ([#26](https://github.com/Jared4Robertson/lathe/issues/26)) ([6b744aa](https://github.com/Jared4Robertson/lathe/commit/6b744aa8da4f611fb992d15d11a86637704d7b4a))
* **traceability:** a product's own test kind under an obligation kind proves its parent ([#25](https://github.com/Jared4Robertson/lathe/issues/25)) ([edeb04e](https://github.com/Jared4Robertson/lathe/commit/edeb04ee50acc157c53563406bb16e93a3ffcb02))

## [10.0.0](https://github.com/Jared4Robertson/lathe/compare/v9.0.0...v10.0.0) (2026-11-25)


### ⚠ BREAKING CHANGES

* Platform is plumbing described by Guarantees, and Workbench becomes its own domain ([#24](https://github.com/Jared4Robertson/lathe/issues/24))
* **desktop:** remove the desktop app's Claude chat, its voice, sign-in, app tools and turn undo ([#22](https://github.com/Jared4Robertson/lathe/issues/22))
* **app:** the nav drops the product's overview row, and with one product its head names the product ([#20](https://github.com/Jared4Robertson/lathe/issues/20))
* **app:** the nav lists Discovery and Platform in their own sections, and a domain may be marked platform ([#19](https://github.com/Jared4Robertson/lathe/issues/19))
* **app:** the nav reads Health, Domains and Shared, under headings that never fold ([#17](https://github.com/Jared4Robertson/lathe/issues/17))

### Features

* **app:** the nav drops the product's overview row, and with one product its head names the product ([#20](https://github.com/Jared4Robertson/lathe/issues/20)) ([b1e09c1](https://github.com/Jared4Robertson/lathe/commit/b1e09c19f1f2294a328ed20e4f57d9d6acb3bc27))
* **app:** the nav lists Discovery and Platform in their own sections, and a domain may be marked platform ([#19](https://github.com/Jared4Robertson/lathe/issues/19)) ([ff8b7c3](https://github.com/Jared4Robertson/lathe/commit/ff8b7c37346b794e7e35119bc0a3fc438af677b1))
* **app:** the nav reads Health, Domains and Shared, under headings that never fold ([#17](https://github.com/Jared4Robertson/lathe/issues/17)) ([0a5177d](https://github.com/Jared4Robertson/lathe/commit/0a5177de4dd3aad54afa615da50961eba463cf20))
* **desktop:** remove the desktop app's Claude chat, its voice, sign-in, app tools and turn undo ([#22](https://github.com/Jared4Robertson/lathe/issues/22)) ([1aba403](https://github.com/Jared4Robertson/lathe/commit/1aba40324da02faadb909ea0e7982517aedafa30))
* Platform is plumbing described by Guarantees, and Workbench becomes its own domain ([#24](https://github.com/Jared4Robertson/lathe/issues/24)) ([a407246](https://github.com/Jared4Robertson/lathe/commit/a407246a3df0bf20e634eb9647d98a4d9013399c))

## [9.0.0](https://github.com/Jared4Robertson/lathe/compare/v8.0.0...v9.0.0) (2026-11-14)


### ⚠ BREAKING CHANGES

* **use-cases:** a use case sits with its result's aggregate or read model, and capabilities are gone ([#15](https://github.com/Jared4Robertson/lathe/issues/15))
* **use-cases:** a use case is one role's command or query, its result ([#14](https://github.com/Jared4Robertson/lathe/issues/14))

### Features

* **app:** a label naming a Lathe concept uses that concept's name ([3d6af38](https://github.com/Jared4Robertson/lathe/commit/3d6af38e3c2f9c7e49f94a3f2fda20ed143c1c9c))
* **app:** clear Lathe's own check warnings, with Move actions and the chat as a panel ([3a3bcd1](https://github.com/Jared4Robertson/lathe/commit/3a3bcd176d7e079a19eb9e31aaa48dea92b6fa3e))
* **app:** key metrics on the pages where they answer a question ([20db6c0](https://github.com/Jared4Robertson/lathe/commit/20db6c03b244d9564d17a4a8b1631fb836352eac))
* **check:** a product may make its check strict, so any warning fails it ([82b15d3](https://github.com/Jared4Robertson/lathe/commit/82b15d381c7c8a54514efb143b028d63d6572741))
* **checking:** a lower-level use case test may support its requirement ([#16](https://github.com/Jared4Robertson/lathe/issues/16)) ([4f40135](https://github.com/Jared4Robertson/lathe/commit/4f401351a5b26af05f18a952d01e8c6c00d8292a))
* **checking:** a strict product's check fails on any gap ([b38f17a](https://github.com/Jared4Robertson/lathe/commit/b38f17a7d5d9943e0ecb0436d190a42b4d9b900b))
* **checking:** a use case test below service level may support its requirement ([4f40135](https://github.com/Jared4Robertson/lathe/commit/4f401351a5b26af05f18a952d01e8c6c00d8292a))
* close every coverage gap, and a refused mic says why ([04790dc](https://github.com/Jared4Robertson/lathe/commit/04790dc05fecd5797fe408485e9cc9256455b023))
* **dashboard:** add the Dashboard, one product's health over the stage ([1f39921](https://github.com/Jared4Robertson/lathe/commit/1f39921e4013432460d5024237c918b900356d41))
* **dashboard:** the six tiles come first, above the header and Status ([ed809bf](https://github.com/Jared4Robertson/lathe/commit/ed809bf97c973c76fd36b5c5976aa7efbcd0ba11))
* **traceability:** a slot may say its fills vary by design, and pattern-candidate skips it ([75c54c6](https://github.com/Jared4Robertson/lathe/commit/75c54c6b48e43a23610d0fd0400ea09b49dd5eca))
* **use-cases:** a use case is one role's command or query, its result ([#14](https://github.com/Jared4Robertson/lathe/issues/14)) ([8ce672d](https://github.com/Jared4Robertson/lathe/commit/8ce672d883398ed150ae437e76db1fb8000945ee))
* **use-cases:** a use case sits with its result's aggregate or read model, and capabilities are gone ([#15](https://github.com/Jared4Robertson/lathe/issues/15)) ([ad68983](https://github.com/Jared4Robertson/lathe/commit/ad68983e04f6f0aecc17d431ae6d98f4fc260d66))


### Bug Fixes

* **app:** a flick on a sheet, handle or canvas no longer swallows the next tap ([edf3970](https://github.com/Jared4Robertson/lathe/commit/edf39704e0fe947e6c8386952d94dcf4d5eeddab))
* **app:** frosted panels blur in the built app, so the Dashboard hides what is under it ([f1ab3dc](https://github.com/Jared4Robertson/lathe/commit/f1ab3dc73d95d10261144662c8c107c3909fd551))
* **app:** tables scroll by keyboard, a layout switch keeps focus, and browser tests hold on Linux ([cf4e714](https://github.com/Jared4Robertson/lathe/commit/cf4e714a87ba9c2087994ec100e70c4143c9e6ee))
* **app:** the breadcrumb's menu keeps what it covers inert while open, a stage drawn later too ([0a9b82b](https://github.com/Jared4Robertson/lathe/commit/0a9b82b8fc2dea05efa67ce3b065c2cd5c943175))
* **app:** the Changes count follows every announced change, and a failed baseline read is not kept ([3f0616e](https://github.com/Jared4Robertson/lathe/commit/3f0616e55e9c71445f0131e7d4682fbb1ec85cf6))
* **app:** the wiki card's changes and history wait for the page above them ([46b42a7](https://github.com/Jared4Robertson/lathe/commit/46b42a75d78b9dde571bc98a2fa74a00c1988050))
* **dashboard:** unique gap keys, one count format, and Dashboard markup that passes axe ([e7aa5ee](https://github.com/Jared4Robertson/lathe/commit/e7aa5ee038499ba5271012550a16e425f48f553a))


### Performance

* **app:** first load, ERD and reload back under budget; frames judged by clock time ([98859b8](https://github.com/Jared4Robertson/lathe/commit/98859b81f0aae3eb8fc2012b4240437914ddb88a))
* **app:** the space's index built in a worker; reloads read and check only what changed ([daa9880](https://github.com/Jared4Robertson/lathe/commit/daa9880bb9c91e82b33ba7836f5cedafea90eeb7))


### Specification

* **tool-library:** clear the serves-no-outcome and unaccounted-for warnings ([0ee7c23](https://github.com/Jared4Robertson/lathe/commit/0ee7c237c15f8535998e201547b818cb8cfa53a9))


### Documentation

* **reference:** a use case has one flow, the same through every interface ([0333833](https://github.com/Jared4Robertson/lathe/commit/033383340b989e8a7516e56d7d8640aadaf86b38))

## [8.0.0](https://github.com/Jared4Robertson/lathe/compare/v7.0.0...v8.0.0) (2026-11-04)


### ⚠ BREAKING CHANGES

* **meta-model:** product data moves to schema 7; run lathe upgrade.

### Features

* **desktop:** sign the chat's Claude Code in and out from inside the app ([89a03a7](https://github.com/Jared4Robertson/lathe/commit/89a03a756739b41536a6daefc906b38b70ba7a9e))
* **interface-design:** an integration may perform a use case ([18d9fd0](https://github.com/Jared4Robertson/lathe/commit/18d9fd00c253c531b75214de62b39562a81275a1))
* one function may be the rule of two invariants ([21dd36e](https://github.com/Jared4Robertson/lathe/commit/21dd36e7e5c0a5d27b5458407b2200e5bae8663f))
* **trace:** a technical record names its helper files ([3afff90](https://github.com/Jared4Robertson/lathe/commit/3afff903e671bd142c57c0715013f3e1909a98b1))
* **traceability:** count more ways a fill serves an essential record ([36c352b](https://github.com/Jared4Robertson/lathe/commit/36c352be681bb081a55604e9f311719602def692))
* **traceability:** records that meet a rule account for its standard ([eb4e4e3](https://github.com/Jared4Robertson/lathe/commit/eb4e4e3e52f81b21c957fc03af947002ce1007cb))
* **voice:** dictation recognized by NVIDIA's Parakeet model on the Mac ([#2](https://github.com/Jared4Robertson/lathe/issues/2)) ([5933f1a](https://github.com/Jared4Robertson/lathe/commit/5933f1a43bb9be6894f0dba86a1bd8e69eda12d6))


### Bug Fixes

* **ci:** free leaked databases, clear app timers, allow slow tests ([5b0b844](https://github.com/Jared4Robertson/lathe/commit/5b0b8446cbee5cd7375e695684a6c97538239ab1))
* **graph:** the Tree frames its focus whole with its children's level, however many children it has ([201cd4a](https://github.com/Jared4Robertson/lathe/commit/201cd4a651d344af1949d25f4db5710777ee8927))
* **plugin:** the plugin asks for Lathe 7, the major the 7.0.0 release set ([1cb713c](https://github.com/Jared4Robertson/lathe/commit/1cb713c877e07a56598fab0b0876c8d391fe2288))
* **plugin:** the release sets the plugin's Lathe version, so the plugin never asks for an old major ([ecbd7a0](https://github.com/Jared4Robertson/lathe/commit/ecbd7a07de7484814a85b1e293e092e629a4d45f))
* **release:** the public-tree check accepts a manifest's author however release-please lays it out ([ced51fd](https://github.com/Jared4Robertson/lathe/commit/ced51fdb3cd61d91e7243149631992276fd5dcfd))
* **stability:** the graph suites find the Minimap switch by name, now that Change reach sits beside it ([ef49e19](https://github.com/Jared4Robertson/lathe/commit/ef49e1966dfe6431174cc50dacc6a6a30547e73c))


### Specification

* **coverage:** close the storage, tracing and proof gaps lathe check reports ([ffe3e51](https://github.com/Jared4Robertson/lathe/commit/ffe3e5151caf65baf900ed337e1b1194c6769276))
* **traceability:** See what a change would touch has one interface-neutral flow ([0a5cea0](https://github.com/Jared4Robertson/lathe/commit/0a5cea05d7705d7dc366dc8658da7e30243ecc37))
* **use-cases:** every flow stays interface neutral, and step-repeated-per-interface keeps it so ([bc006c0](https://github.com/Jared4Robertson/lathe/commit/bc006c09df463c5ebb0cd995b0d8e284b6f8baf8))


### Refactoring

* **meta-model:** flows belong to use cases, and interaction design is interface design ([07a7e3c](https://github.com/Jared4Robertson/lathe/commit/07a7e3cf0a2e243f7abf1addc161f96f706f551a))

## [7.0.0](https://github.com/Jared4Robertson/lathe/commits/v7.0.0) (2026-11-03)


### ⚠ BREAKING CHANGES

* **graph:** one tap on a node opens it; the app_focus tool no longer returns a selection, and touch has no select-then-open step

### Features

* a product's interaction-design record presents commands and queries; a write is refused for the fields it changes ([348344f](https://github.com/Jared4Robertson/lathe/commit/348344f376f325e24bdb6c8d30c89fe5c9644f8b))
* **app:** on a phone a record reads in a full-height sheet, the top bar stays usable, Checks and Changes sit in the nav ([e2435e4](https://github.com/Jared4Robertson/lathe/commit/e2435e407746ce873c72cf30bd2cf02aa356c254))
* **graph:** a focused node's direct children are drawn whole with a readable label ([d3b683a](https://github.com/Jared4Robertson/lathe/commit/d3b683a7fb17ac0c4c9c9d2a8008a592aaf18866))
* **graph:** node text has three levels from one scale on every stage ([73bcffb](https://github.com/Jared4Robertson/lathe/commit/73bcffbbdc1885393bc4eca08bc7d29e185d4e3c))
* **graph:** on a phone the walk bar puts Previous and Next outside, Out and In in the middle ([71e251b](https://github.com/Jared4Robertson/lathe/commit/71e251bd9ad91bf32c0da55319a65ec9a70e6778))
* **graph:** on a phone, Out, Previous, Next and In are a bar of one-tap buttons ([1fc7c6a](https://github.com/Jared4Robertson/lathe/commit/1fc7c6afb6b92c2f4c633feb29c5302f3a6b31a4))
* **graph:** one tap on a node opens it, as a click does ([43d5b03](https://github.com/Jared4Robertson/lathe/commit/43d5b0363ce46afb9f73a57782c7e500a042d9ef))
* **plugin:** goals end in the value to the actor, outcome notes name the headline; a 20 s budget for the full check ([18052bd](https://github.com/Jared4Robertson/lathe/commit/18052bd36367f8d2948476d92a7c991809e5a89a))
* **server:** lathe serve --network lets other devices on the Wi-Fi read the spec; only this machine writes ([18b4144](https://github.com/Jared4Robertson/lathe/commit/18b41447d854713a75db6e1bcb96ad2b862a693d))
* **trace:** on a phone the Trace is the canvas, walked by the bar ([fa8d9f8](https://github.com/Jared4Robertson/lathe/commit/fa8d9f833c55914afbb3576d5195eac809fa4fa5))
* **trace:** see what a change would touch before it is made ([fd87d3d](https://github.com/Jared4Robertson/lathe/commit/fd87d3d7c281d89e6b4658f6a2cc64ed239c5f6e))


### Bug Fixes

* **app:** a read-only device no longer shows a "Read only on this device" note ([045a252](https://github.com/Jared4Robertson/lathe/commit/045a252a894d464c09cb4946294375d992e5f050))
* **ci:** release notes count commits anywhere in the repo, not only lathe/ ([9ee2d20](https://github.com/Jared4Robertson/lathe/commit/9ee2d2026af44908dff1bc159d5f1000c4948b42))
* **mobile:** 44 px phone targets, readable crumbs, wrapping IDs, a modal nav drawer; the phone suite joins the browser batch ([5c124c7](https://github.com/Jared4Robertson/lathe/commit/5c124c7ac066ab203f5ab6a4483815053f480bad))
* **mobile:** layouts read as words and the walk bar never touches at 320 px ([a7a5592](https://github.com/Jared4Robertson/lathe/commit/a7a559235999bdb1e0ee08e3fef44f14a3ef8ecc))
* **mobile:** the phone trail's parent gives way before the kind badge, which is never overlapped ([7b27378](https://github.com/Jared4Robertson/lathe/commit/7b2737800a9376a4468cbd96e665d0a1d25b61ff))
* **stability:** the suite passes after the phone wave; Trace list links read ID and title apart ([197f452](https://github.com/Jared4Robertson/lathe/commit/197f4523123e3f25101e94dbe6a7a28c5592401f))
* **trace:** journeys slide beside the focused row, as outcomes do ([0ab10ba](https://github.com/Jared4Robertson/lathe/commit/0ab10baa8a9572f2c0ae03c0f023f267dddd9059))


### Specification

* **journeys:** LA-BO10 times reading on a phone, and LA-JR05 finds what's behind a requirement ([4ae616b](https://github.com/Jared4Robertson/lathe/commit/4ae616b0383ba0586a9996816408afb997f162b6))
* **product:** Lathe's value top down: product statement, headline outcome, journeys as moments of insight ([397e64c](https://github.com/Jared4Robertson/lathe/commit/397e64ca2d83ba88acbd779124639f2c941faeed))
