# Fieldwork Studio — Interactive Portfolio

The portfolio home at `/` is a scroll-driven, auto-rotating 3D carousel. Hover a
card to pause the ring, then select it to open the experience. Reduced-motion
preferences disable the automatic rotation.

## Experiences

- `/demos/ecommerce` — editorial apparel shop with filters and a working cart preview.
- `/demos/local-service` — Phoenix home-services lead-generation concept.
- `/demos/copperline` — a scroll-scrubbed glass-house fly-through with interactive material finishes, architectural metrics, a showreel, and a curtain-reveal footer.
- `/demos/prism` — full-screen glass prism with refraction, particle-spread, and shockwave controls.
- `/demos/audio` — full-screen fluid simulation that responds to an internal pulse or opt-in local microphone input.
- `/demos/globe` — full-screen network globe with adjustable routes, rotation, and orbit behavior.
- `/demos/nocturne` — Miami city drive with procedural asphalt, keyboard/touch controls, a chase camera, and a compact control drawer.

Every experience has an `EXPLORE ALL WEBSITES` menu and a link back to the
portfolio. Three.js scenes use a capped device pixel ratio of 1 to keep rendering
work modest on integrated graphics.

The previous `/storefront`, `/phoenix`, and `/showcase` paths redirect to their
corresponding demo routes. `/portfolio` redirects to `/`.

## Publish with Netlify

Import the repository into Netlify and select the directory containing this
`package.json` if prompted. The included `netlify.toml` sets `npm run build` as
the build command, `dist` as the publish directory, and redirects client-side
routes to the app entry point so direct links such as `/demos/prism` work after
deployment.

The Nocturne scene uses the CC0 concept car at `public/models/nocturne-concept-car.glb`.
The city uses `public/models/city-pack-3.glb`, City Pack 3 by Pasha
([Sketchfab source](https://sketchfab.com/3d-models/city-pack-3-f4c5a825a88b487c99877e803ba5c786),
Sketchfab Standard license). It is centered and scaled for free-roam driving,
and the car follows the city mesh surface. The earlier
`public/models/futuristic-city.glb` is preserved but not loaded.

The Nocturne car can be steered with WASD or the arrow keys. On narrow screens,
touch controls provide steering, forward, reverse, and drift inputs. Press the
reset control to return the car to its starting street position.

## Run locally

```sh
npm install
npm run dev
```

Create a production build with `npm run build`. The estimate form and checkout
are preview interactions and do not send or process personal or payment data.
Live microphone access is opt-in and audio is analyzed locally in the browser;
it is not recorded or uploaded.
