Multifun - Sketch Sprint, Bluff Battle and Auction Arena
Double-click Play.cmd and leave the server window open. Open http://127.0.0.1:4176/
Select a card on the home page or open /sketch, /bluff or /auction directly.
Join room accepts a six-character room code, an auction code or a full invitation.
Links in the original /#CODE format still open the current game for that room.
Home returns to the hub. Use Leave to exit a room or pause an auction for a break.
For Sketch Sprint choose Create private room and share the lobby link with friends on the same private Wi-Fi. Guests open the link, enter a nickname and click Join room. For testing on one laptop use a fresh tab for each player.
One player picks a word and draws for 75 seconds. Everyone else guesses from the first stroke. No need to submit a drawing. Correct answers are hidden until the reveal. Fast guesses earn up to 200 points. Each correct guess earns the artist 50. Each player draws twice.
Choose Play with bots or use the Bots selector in the lobby. The host can set 0 to 5 bots, up to 12 total players, and choose Easy, Normal or Hard for the room. Each bot uses a distinct drawing style and guess schedule. Bot rooms use 33 drawing templates, while human rooms use the full deck.
Use Pencil, Eraser or Bucket, or pick an outline or solid shape under Shapes. Drag from the center for a circle. Shapes preview locally until release. Choose a swatch or custom color and brush size. On narrow screens swipe the palette for more colors. Bucket fills connected regions. White space touching the page edge is protected against accidental flooding.
Players joining Sketch Sprint during a match watch until the next game. Refreshing an existing tab restores its current drawing and player session.
Bluff Battle needs three people, or select Practice with 2 bots. Practice.html is a standalone Bluff Battle demo. Rebuild it with node build-practice.js after game changes. It embeds its own local deck and is never served by the multiplayer server.
The host chooses topics, difficulty and optional powers before a five-round match. Questions do not repeat in a match. A single topic at a single difficulty has five prompts, so rematches can reuse them. Sources are recorded in questions.js.
Write for 45 seconds, then vote for 25 seconds. A correct vote earns 500 points. Each person fooled earns 250, plus a flat 250 bonus for fooling at least three. Each power can be used once per match. Arm Double Trouble before submitting to double your next successful bluff including the bonus. Hint and Eliminate only affect your own ballot.
Late arrivals watch until the rematch. Reopen the same tab within 60 seconds to reconnect. Submitted cards and votes survive a departure for that round. With fewer than two active players, the room returns to the lobby.
Windows Firewall or Wi-Fi isolation may prevent other devices joining. Use a trusted network. Bluff Battle and Sketch Sprint rooms are held in memory until the server stops or the room expires.
Use Node.js 20+ and npm ci. Run npm start to start without a browser. Run npm test for the seven existing suites and the auction data check.

Auction Arena
Open /auction to create a franchise. Share the invitation link with friends.
Keep the Recovery key private. It grants full control of the team, including
host rights when applicable. A returning player can enter the key on the room
page in a different browser. The saved room list is local to each browser.
Read auction/README.md for the database, rules and recovery tests.

Render deployment
Use a single Node web service from the repository root on main. Set the build
command to npm ci && npm test and the start command to npm start.
Configure DATABASE_URL and run npm run auction:migrate before using Auction Arena.
Render supplies PORT and RENDER_EXTERNAL_URL. Sketch Sprint uses the public
URL for room links on Render and retains local Wi-Fi links on a laptop.
Use the same service for the frontend and backend. Only Auction Arena uses
PostgreSQL and can recover rooms after a service restart.
