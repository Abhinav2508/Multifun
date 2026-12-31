# Auction Arena

## Folder guide

- `client/` contains the auction screen, controls, hall and audio.
- `server/` contains HTTP handlers, bidding, teams, snapshots and PostgreSQL storage.
- `shared/` contains the 338-player catalogue, statistics, photo credits, rules and modules used by browser and Node tests.
- `db/` contains the schema, migration runner and [338-player seed](db/seed-338.sql).
- `portraits/` holds the credited local player photos.
- `prototype/` contains the production 3D venue assets and the [standalone preview](prototype/README.md).
- `tests/` contains unit, rendering and PostgreSQL integration tests.

Use the project root for all commands. Browser URLs still use `/auction/` and the original asset names.


## Set up

1. Run `npm ci` in the repository root on Node 20 or newer.
2. Supply a PostgreSQL connection string in the server environment as `DATABASE_URL`. Keep it out of Git. Use a dedicated database, a restricted database user and backups. There is no automatic .env loader.
3. Run `npm run auction:migrate` once before starting auctions. This creates eight aa_ tables and indexes in the default schema and inserts missing player IDs. It does not replace existing profiles or delete rooms. Use new IDs for a new season. Repeating the command is safe. No schema changes happen at server startup.
4. Run `npm start`. Open /auction on the same origin. Other games work without a database. Use HTTPS outside local testing.

On Render use one Node web service and a persistent PostgreSQL database in the same account and region. Set DATABASE_URL to its internal connection string. Build with `npm ci && npm test`. Run the migration as a pre-deploy command where available, or once from a trusted environment with database access before launch. Start with `npm start`. Use an always-on service if auctions must keep moving while nobody is connected. Check /auction with two accounts on staging before publishing.

## Upgrading existing rooms

Run the same migration before switching the server to this version. It adds default-empty chat and watchlists, assigns round 1 to existing lots and changes uniqueness to one appearance per player per round. Existing rooms keep their original lot positions, purchases, deadlines and settings. Set progress derives from those positions and settled results. Reload open tabs after upgrading.

## Playing

- Choose 2–10 teams. All seats must be ready. Every team has a number and a colour. The default purse is ₹100 crore. Prices are integer lakhs in storage. The default countdown is 60 seconds (5-180 configurable). The host can keep shortlist order or use grouped sets.
- Grouped rooms feature up to ten selected capped players by reserve price, with shortlist position breaking ties. This marquee group is a game rule. The remaining sets use the catalogue capped status and role codes BA, AL, WK, FA and SP. Empty groups are skipped. Each set gets a brief summary. The optional second chance lets the host append unsold lots once after completion and keeps first-round outcomes in the ledger.
- PASS applies to the current lot only and cannot be reversed. A leading bid stays binding. If no eligible challenger remains, the leader wins immediately or the player goes unsold without a bid. A possible market crash counts when determining affordability.
- Wide shows every team. Focus on the stage or follow the high bidder, zoom, or reset to wide. Reduced motion skips paddle animation. The team list and 2D mode work without WebGL. Select a team to inspect its squad. Watchlists and objectives are private.
- Room chat is shared by all members on the invitation, including those joining later. Keep keys private. PostgreSQL retains the last 50 messages, up to 240 characters each. Sending messages does not change bid versions or deadlines.
- Raise the paddle by tapping BID or pressing Space outside form controls. Accepted bids are binding. The high bidder cannot bid again until outbid. Under the room row lock, the server checks the version, lot, price, purse and deadline. A unique request ID protects against retries. The purchase and purse debit commit in one transaction.
- A lot stays on screen for four seconds after settlement. Market crash halves the step for one lot, rounded up to whole lakhs. Mystery mode hides every fifth presentation for four seconds. An ordered pool can still be inferred from the public shortlist.
- Pause before a break. By default the server auto-pauses after 30 seconds without host contact. An earlier deadline still settles. The host can transfer control in the lobby or while paused to a connected team. End settles an open lot and finishes immediately. Unpresented players remain unauctioned.
- The same room URL opens the saved auction. Save your recovery key separately. Only its hash is stored on the server. Browser storage contains team credentials and titles, never authoritative game state. Without a valid key or the original browser there is no automatic identity recovery.
- Live clients receive version notifications over a streaming POST and fetch their private snapshot, with a six-second fallback heartbeat. Ledger updates append newly settled lots. PostgreSQL stores settings, position, deadline, participants, teams, objectives, lots, bids, events and purchases. Squads and objective progress derive from purchases. Only a team's owner sees its objective. Objectives are challenges without bonus points.
- Legacy strength is a game estimate. Each player earns 5 points plus one per 20 recorded appearances up to 5 extra, with fractional credit. Missing appearances add no credit. The strongest 4 batters, 4 bowlers, 2 all-rounders and 1 wicketkeeper contribute up to 90 total after scaling. Each represented role adds 2.5. Purse breaks strength ties.

## Squad upgrade

Run the idempotent migration before switching servers. The new aa_members.plan JSONB column defaults to an empty object and stores only the owner's XI and role targets. Counts come from purchases joined to the saved lot and player profile. Queue positions come from aa_lots. Future mystery identities stay masked until revealed.

Rooms created with this release use 18 as the completion target, 25 as the maximum and 8 as the overseas limit. Older rooms keep their original purchase rules, including outstanding bids. Their displayed IPL targets are advisory. A short pool may leave a team incomplete. If enabled, the host can start one replay of unsold lots after the full pool ends. Ending early skips unpresented lots.

The optional private XI requires 11 owned players including a named captain and a listed wicketkeeper, with at most four overseas. Suggestions maximize summed recorded appearances under those constraints. Role targets and per-slot spending are advisory. Country flags use system emoji with text labels and a regional WI marker.

## Data provenance

The original 256 entries of the custom 2027 pool include 251 distinct supplied players and five unsold additions. No franchise assignments are included. Base prices are gameplay estimates based on prominence and IPL appearances. The game uses the IPL 2027 auction list for matched entries. Other roles are curated and capped status uses recorded international appearances, without applying special eligibility exemptions.

Additional match counts are derived from [Cricsheet](https://cricsheet.org/downloads/) under [ODC Attribution 1.0](https://opendatacommons.org/licenses/by/1-0/) through 16 December 2026. These counts reflect available scorecards and may be incomplete. Unavailable fields are null.

Seed the new IDs with the existing auction installer before creating rooms. Keep previous IDs in PostgreSQL for saved lots.

## Tests

Run `npm test` for regressions and data validation. For `npm run test:auction`, set AUCTION_TEST_URL to a dedicated disposable PostgreSQL database on localhost. Leave port 46218 available. Do not run another scheduler against the test database. The tests install tables and fixtures, kill and restart Node processes, simulate an hour of absence, accelerate deadlines through 338 lots, and delete their own rooms and fixture IDs. The 338 player profiles remain. These tests do not simulate six hours of continuous traffic.


## Adding a team after the auction starts

The host chooses **Add team** and confirms the pause. Select the full purse, the average remaining purse (rounded down to a lakh), or a custom purse from one lakh up to the original budget. Copy the one-use team invitation. The guest opens it in a separate browser profile or device, chooses a name and colour, and waits for approval. The host can approve or decline. Resume manually after the new participant connects.

One invitation can be active at a time, up to ten total teams. Cancel the invitation before resuming without the guest. Ending the auction or transferring host invalidates an outstanding invitation. Pending requests survive refresh and restart. The new team can participate in the current open lot and future lots, including a host-started second chance. Previous results stay final. A short pool may leave the team incomplete.

The existing room settings JSON stores the pending invitation and per-team initial purses. Only the host receives the invitation details. No schema update is required.

## IPL profile snapshot

The performance records in `records.mjs` use the current catalogue ID plus a name and country check. There is no database migration. Older catalogues and mystery lots retain their existing presentation. Legacy scoring still reads the original catalogue.

The new batting and bowling figures are derived from the [Cricsheet IPL JSON download](https://cricsheet.org/downloads/ipl_json.zip) under [ODC Attribution 1.0](https://opendatacommons.org/licenses/by/1-0/). The snapshot covers 1,243 matches through 31 May 2026. Each mapped row stores its Cricsheet person ID. Match counts use team sheets, so they can differ from the existing catalogue. Super overs are excluded. Runs are off the bat, balls faced exclude wides, and batting averages use dismissals. Bowling totals include wides and no-balls in runs conceded but exclude them from legal deliveries. Only wickets credited to the bowler are counted. Best figures rank wickets first and fewer runs second.

For nine players without IPL figures, the separate `t20i` field uses Cricsheet men’s international T20 matches through 21 December 2026. These figures are labelled separately and never enter game ratings.

The local WebP photos in `portraits/` come from Wikimedia Commons. Each file uses the matching record's author, Commons file title, attribution and licence link. Resized versions retain the stated source licence. No endorsement is implied. Keep the credit text, licence links and source links with the photos. Missing photos use the existing text presentation. No API key or external request is needed during play.

Run `node auction/tests/profiles.test.mjs` to validate the snapshot and image files.

## Version 2 rooms

Rooms with no mode keep classic scoring. New modes store settings and final results in the existing room JSON and private plans in member JSON. No additional schema migration is needed for a current installation. Deploy the server and browser modules together.

Mega, Mini, Solo and Mystery require 18 players for ranking. Quick requires 11 and Custom allows one. Mini charges base prices for its initial allocations. Strict reserve estimates the cheapest eligible remaining purchases at base prices. Rival bids can still make completion impossible.

Final scores use the last saved XI or an automatic selection. The 100 points cover XI quality (40), role balance (20), recent form (15), bench (10), value (10) and budget (5). Incomplete teams cannot win. These are game estimates. The 2024–26 splits in form.mjs derive from the Cricsheet IPL source and licence above, excluding super overs. Batting position estimates reflect observed entry order.

Spectator access is optional. Anyone with the link can read the public scoreboard when enabled. Push-to-talk uses a secure browser context or localhost. Voice packets are relayed to joined participants in the same server process, without recording. Multiple server replicas would require a shared relay.

Run npm test, node auction/tests/profiles.test.mjs and node auction/tests/upgrade.test.mjs. For database tests set AUCTION_TEST_URL to a disposable PostgreSQL database on 127.0.0.1 with phases_ in its name. Stop other schedulers on that database before running npm run test:auction and node auction/tests/upgrade.integration.test.js. Tests create rooms and advance deadlines.

## Hall controls and media

Hosts can fill unused lobby seats with CPU franchises. During an auction, choose Add team, pause and choose a starting purse before adding a bot. Close pending human invitations first. Late teams receive no past purchases. The ten-team cap still applies.

Broadcast uses the current camera and a single scene render. Settings lets each visitor choose a preferred graphics level. Adaptive graphics may lower that level during sustained slow animation and restore it after sustained fast frames. Disable it for fixed quality. Reduced motion skips franchise introductions.

Chat includes a four-second private microphone level test. This check does not transmit samples. Join voice and hold the talk button to transmit. Microphones require localhost or HTTPS.

The additional resized JPEG of Dasun Shanaka is by 04 ATM 04, from Wikimedia Commons (File:Dasun Shanaka in 2022.jpg), distributed under https://creativecommons.org/licenses/by-sa/4.0/.

### Expanded auction pool

The 82 additional players (ipl27-257 through ipl27-338) use [2025 unsold results](https://www.business-standard.com/cricket/ipl/warner-to-bairstow-full-list-of-unsold-players-in-ipl-2025-mega-auction-124112501356_1.html) and [2026 auction coverage](https://www.indiatoday.in/sports/cricket/story/ipl-auction-2026-full-list-sold-unsold-retained-players-base-price-csk-pbks-srh-dc-rr-gt-lsg-rcb-mi-kkr-2836741-2025-12-16). Unsold includes shortlisted players listed as unsold, even if subsequently signed. The primary activity filter is inclusion on the December 2026 IPL shortlist. Additional overseas selections use franchise activity. This is a curated snapshot, not a live availability feed. Shortlist stats are historical, and Cricsheet aggregates are separate. Missing information stays null. The two 2025-only profiles use game set assignments by role.

Run the insert-only seed `auction/db/seed-338.sql` before releasing the client. It requires the existing 256 profiles, rejects conflicts and can be repeated. No schema changes required. New rooms save catalogueSize. Older rooms keep their original directory and queue. Version 2 uses the performance and eligibility rules in rules.mjs. New rooms with succession enabled and automatic pause disabled can transfer the host during play after 90 seconds without resetting the clock.

### Additional portrait credits

The expanded catalogue adds 20 local JPEG crops, including David Warner by NAPARAZZI via [Flickr](https://www.flickr.com/photos/28990363@N05/6319536369) under [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/). The other 19 are from Wikimedia Commons. Each crop keeps the original licence, including ShareAlike where applicable. The player profile links to the author credit, original and licence from records.mjs. Public domain marks identify source status. Photos are historical and may show players in previous kits. No external photo feed or database change is needed.
