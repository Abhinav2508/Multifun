# Auction Arena single-table review

Run `node auction/prototype/serve.cjs` from the project root and visit http://127.0.0.1:46932/ in a browser with WebGL 2 and DecompressionStream. Drag horizontally to orbit. The buttons simulate the local reaction poses. No database, network assets, auction credentials or live game events are used. The server reuses the opening section of ../hall.js through the LED stage. Check the stage boundary if the hall source changes.

## Asset provenance

The three gzip files contain fitted, clothed meshes, UVs, triangle indices, a reduced skeleton and four skin influences per vertex. The WebP files are resized material maps, with unused skin regions masked. Derived from MakeHuman community CC0 data:

- https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data (hm08 base, default skeleton and weights, young and old macrodetail targets)
- https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip (male_elegantsuit01, male_casualsuit01, female_casualsuit01, shoes04, short01, short04, braid01, eyebrow002/005, low-poly eyes with brown irises, middleage_asian_male, young_asian_female and young_caucasian_male2 materials)
- https://creativecommons.org/publicdomain/zero/1.0/

Credit to the MakeHuman community, Data Collection AB, Joel Palmius and Jonas Hauquier. No MakeHuman application code is bundled. The demo crest, desk, chairs, props and poses are original preview elements. Three.js and RoundedBoxGeometry come from the project's installed Three.js package.

## Live hall

The production hall uses venue.js and delegate.js with Three.js imported through the Auction Arena import map. The standalone preview remains a separate composition study. The static asset allowlist in ../http.js excludes the local preview server, preview page and test files. No player or session data is bundled. Run node auction/hall.test.mjs from the project root to test all desk modes and the rigged assets.
