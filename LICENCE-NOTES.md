# Small Magic: licence notes

The game's own code is under the Patch licence (`LICENSE`); versions up to 2.2.1 were published under MIT. What is by
others keeps its own licence, as the table says. The world is drawn by code in `src/`: there are no models or textures in the repo, and one
font, the wizard's hand in his book of spells (all other text uses the fonts already on the player's PC).

| What | Where | Source and licence |
| --- | --- | --- |
| The game | `src/`, `index.html`, `tools/` | Patch, the Patch licence |
| three.js 0.186.1 | npm | MIT; its notice is written into each build as `THIRD-PARTY-NOTICES.md` |
| Hand casting's tracker | npm (`@mediapipe/tasks-vision` 0.10.14); its program is copied into each build as `hands/wasm/` | Google, Apache-2.0; its notice is written into each build as `THIRD-PARTY-NOTICES.md` |
| The tracker's two models | `public/hands/hand_landmarker.task`, `public/hands/blaze_face_short_range.tflite` | Google's MediaPipe hand landmarker and short-range face detector, Apache-2.0; the files as Google publishes them, unchanged |
| Hand casting's drawings of each move, and the picture of a hand its tracker is first run on | `public/hands/move-*.webp`, `public/hands/warm.webp` | Made for this game with an image model (Nano Banana 2.1, through fal.ai), from three of the book's drawings and Patch's direction in words; no other source. Nobody's hand |
| three-avbd | `vendor/three-avbd` | Steven Bobyn, MIT, at the commit named in its `VENDOR.md`, one kernel changed; third parties in its `THIRD_PARTY_NOTICES.md` |
| How things are built to break | `src/physics/` | Patch's destruction block, MIT |
| Five footsteps on grass | `public/sfx/step1.ogg` to `step5.ogg` | Kenney's Impact Sounds, CC0 1.0 (`public/LICENSES/CC0-1.0.txt`) |
| Seven spell medallions | `public/ui/1.webp` to `4.webp`, `6.webp` to `8.webp` | Made for this game with an image model (Nano Banana 2.1), from Patch's direction and the game's cover; no other source |
| The fifth (painted again), ninth, tenth and eleventh medallions | `public/ui/5.webp`, `9.webp`, `10.webp`, `11.webp` | Made for this game with an image model (GPT Image 2.6), from three of the first eight and Patch's direction; no other source |
| Zeus's Spear's medallion | `public/ui/smite.webp` | Made for this game with an image model (Nano Banana Pro, through fal.ai), from three of the others and a description of a bolt of lightning, its red then turned blue; no other source |
| Constellation's and Vermilion's medallions | `public/ui/constellation.webp`, `public/ui/vermilion.webp` | Made for this game with an image model (GPT Image 2.6, through fal.ai), from three of the others and a description of rings of light joined as a constellation, and of three small red lights; no other source |
| The Gaze's medallion | `public/ui/gaze.webp` | Made for this game with an image model (Nano Banana Pro, through fal.ai), from three of the others and a description of the Gaze's eyes; no other source |
| Nadir's medallion | `public/ui/nadir.webp` | Made for this game with an image model (Nano Banana 2.1), from two of the others and Patch's direction; no other source |
| Nadir's music | `public/music/nadir.ogg` | Made for this game with a music model (ElevenLabs Music), from Patch's direction |
| The book of spells: the book, his drawing of each spell, his doodles | `public/book/book.webp`, `study-*.webp`, `doodle-*.webp` | Made for this game with an image model (Nano Banana 2.1), from Patch's direction in words alone; no other source |
| The wizard's hand in the book | `public/book/DrSugiyama-Regular.ttf` | "Dr Sugiyama" by Alejandro Paul (Sudtipos), SIL Open Font License 1.1 (`public/book/DrSugiyama-OFL.txt`); the file as Google Fonts publishes it, unchanged |
| Gather's music | `public/music/agnus-dei-x.ogg` | "Agnus Dei X" by Kevin MacLeod, CC BY 4.0 (credit in `public/CREDITS.md`) |
| The Gaze's beats | `public/music/gaze-brr-0..3.ogg` | Four blasts cut from a piece generated for this game with ElevenLabs Music v2.5 through fal.ai (a music model's output, not a recording). Made from: "huge growling analog synthesizers playing endless falling glissandos ... enormous reverberant metallic impacts on every beat ... no vocals, no choir". |
| The boss's body | `public/boss/titan.glb` | Hyperion: made for this game with a 3D model (Meshy v7.1, image to 3D, rigged) from a picture Patch made of him; no other source. Changed by Patch: its normal and roughness pictures dropped and its colour picture stored as WebP. His skin as it is drawn is Patch's own shader |
| The boss cards | `public/ui/boss-sun.webp`, `public/ui/boss-sealed.webp` | Made for this game with an image model (gpt-image, through fal.ai), from frames of the game's own boss and the goldwork of the frame of a life; no other source |
| The boss's music | `public/music/sun.ogg` | "The Last Warder": generated for this game by blendi with Suno (a music model's output, not a recording), from Patch's written direction (a wordless soprano over slow heavy guitars and drums; prompts in `shots/work/boss-music/suno-prompts.md`). Changed by Patch: converted from WAV to Ogg Vorbis. Made on a paid Suno plan, whose terms give commercial use (blendi, 4 December 2026). |
| Zenith's music | `public/music/fate-and-fortune.ogg` | 'Fate and Fortune' by Scott Buckley, CC BY 4.0, its closing passage (credit in `public/CREDITS.md`) |
| Sound made in code | `src/sound.js` | Patch, the Patch licence |
| The look of the cracks cut into the boss | `src/titan.js` (`makeWounds`, and where his skin reads them) | Written for this game after the molten fissures of Geometry painter (patch.gg/patch/geometry-painter, MIT), whose painting is GeometryPainterThreeJS by mohamedachrefelouafi (MIT, © 2026 mohamedachrefelouafi): its heat ramp, pulse and needle-and-branch shapes, worked again as a picture in his skin. No file of theirs is in the repo |
| Recordings laid over it in the published game | not in the repo | Sonniss GDC Game Audio Bundles, their own licence; see `MISSING_ASSETS.md` |

Nothing here has no stated source.
