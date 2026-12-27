import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Line, OrbitControls } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import worldTopology from "world-atlas/countries-50m.json";
import { feature, mesh } from "topojson-client";
import DemoStage, { useDemoActive } from "../components/DemoStage.jsx";

const GLOBE_RADIUS = 2.82;
const worldLand = feature(worldTopology, worldTopology.objects.countries);

const continents = [
  {
    id: "north-america",
    name: "North America",
    description: "A connected region spanning major financial, technology, and logistics centers.",
    hubs: ["New York", "Los Angeles", "Toronto", "Chicago", "San Francisco", "Mexico City"],
    polygons: [
      [[-168, 70], [-150, 70], [-140, 61], [-130, 55], [-127, 49], [-124, 42], [-117, 33], [-111, 28], [-105, 23], [-97, 18], [-91, 15], [-85, 10], [-80, 8], [-78, 17], [-75, 25], [-81, 31], [-80, 34], [-74, 40], [-67, 45], [-60, 51], [-58, 56], [-70, 60], [-82, 65], [-97, 73], [-118, 74], [-139, 72]],
      [[-52, 83], [-34, 82], [-20, 75], [-24, 62], [-44, 59], [-57, 68]],
    ],
  },
  {
    id: "south-america",
    name: "South America",
    description: "A long Pacific-to-Atlantic corridor linking the continent's largest urban economies.",
    hubs: ["Sao Paulo", "Buenos Aires", "Santiago", "Bogota", "Lima"],
    polygons: [
      [[-81, 12], [-72, 10], [-63, 8], [-52, 3], [-45, -3], [-36, -9], [-39, -19], [-48, -27], [-52, -37], [-57, -47], [-68, -55], [-75, -48], [-72, -34], [-76, -19], [-81, -5]],
    ],
  },
  {
    id: "europe",
    name: "Europe",
    description: "A dense network of neighboring capitals and cross-border business centers.",
    hubs: ["London", "Paris", "Frankfurt", "Madrid", "Stockholm"],
    polygons: [
      [[-10, 36], [-10, 44], [-7, 50], [-1, 54], [4, 58], [12, 62], [22, 70], [35, 68], [39, 57], [30, 51], [28, 45], [40, 40], [33, 35], [22, 36], [14, 40], [4, 36]],
      [[-24, 65], [-18, 67], [-14, 64], [-18, 62]],
    ],
  },
  {
    id: "africa",
    name: "Africa",
    description: "A growing network connecting North, West, East, and Southern African hubs.",
    hubs: ["Lagos", "Cairo", "Nairobi", "Johannesburg"],
    polygons: [
      [[-18, 35], [-6, 37], [9, 37], [22, 33], [34, 30], [43, 13], [50, 11], [42, -2], [38, -15], [31, -29], [19, -35], [11, -25], [5, -12], [-3, -1], [-12, 11], [-17, 23]],
      [[44, -13], [50, -16], [49, -25], [45, -24]],
    ],
  },
  {
    id: "asia",
    name: "Asia",
    description: "A broad east-west network linking major commercial and technology centers.",
    hubs: ["Tokyo", "Singapore", "Seoul", "Mumbai", "Dubai", "Hong Kong", "Beijing"],
    polygons: [
      [[27, 36], [38, 47], [42, 57], [53, 66], [69, 72], [88, 76], [106, 72], [123, 65], [138, 58], [155, 60], [174, 53], [164, 43], [149, 39], [139, 34], [130, 31], [123, 21], [117, 8], [107, 1], [99, 7], [91, 21], [79, 26], [67, 25], [57, 33], [48, 39], [39, 35]],
      [[128, 33], [133, 35], [139, 41], [145, 44], [143, 35], [137, 31]],
      [[95, 6], [104, 7], [111, 1], [108, -7], [101, -5]],
      [[45, -13], [50, -13], [51, -25], [47, -26]],
    ],
  },
  {
    id: "oceania",
    name: "Oceania",
    description: "A Pacific region anchored by Australia and the connected cities of New Zealand.",
    hubs: ["Sydney", "Melbourne", "Auckland"],
    polygons: [
      [[113, -11], [123, -10], [132, -12], [142, -11], [153, -18], [151, -29], [145, -39], [133, -43], [121, -35], [115, -26]],
      [[166, -34], [173, -35], [178, -41], [172, -46], [168, -42]],
    ],
  },
  {
    id: "antarctica",
    name: "Antarctica",
    description: "The southern polar continent, surrounded by the circumpolar Southern Ocean.",
    hubs: [],
    polygons: [
      [[-180, -72], [-145, -70], [-105, -73], [-60, -70], [-20, -74], [20, -70], [65, -73], [105, -70], [145, -73], [180, -70], [180, -90], [-180, -90]],
    ],
  },
];

const cityNodes = [
  { id: "new-york", name: "New York", regionId: "north-america", latitude: 40.71, longitude: -74.01, detail: "A major North American financial and communications hub." },
  { id: "los-angeles", name: "Los Angeles", regionId: "north-america", latitude: 34.05, longitude: -118.24, detail: "A Pacific gateway for media, trade, and technology routes." },
  { id: "toronto", name: "Toronto", regionId: "north-america", latitude: 43.65, longitude: -79.38, detail: "Canada's largest metropolitan and business center." },
  { id: "chicago", name: "Chicago", regionId: "north-america", latitude: 41.88, longitude: -87.63, detail: "A central North American logistics and commerce hub." },
  { id: "san-francisco", name: "San Francisco", regionId: "north-america", latitude: 37.77, longitude: -122.42, detail: "A West Coast technology center with Pacific connections." },
  { id: "seattle", name: "Seattle", regionId: "north-america", latitude: 47.61, longitude: -122.33, detail: "A Pacific Northwest technology hub with transpacific routes." },
  { id: "mexico-city", name: "Mexico City", regionId: "north-america", latitude: 19.43, longitude: -99.13, detail: "A major Latin American center for business and regional exchange." },
  { id: "sao-paulo", name: "Sao Paulo", regionId: "south-america", latitude: -23.55, longitude: -46.63, detail: "South America's largest business and technology center." },
  { id: "buenos-aires", name: "Buenos Aires", regionId: "south-america", latitude: -34.6, longitude: -58.38, detail: "A major Southern Cone hub with Atlantic routes." },
  { id: "santiago", name: "Santiago", regionId: "south-america", latitude: -33.45, longitude: -70.67, detail: "A Pacific-facing center for commerce and regional connectivity." },
  { id: "bogota", name: "Bogota", regionId: "south-america", latitude: 4.71, longitude: -74.07, detail: "A northern South American hub linking Andean markets." },
  { id: "lima", name: "Lima", regionId: "south-america", latitude: -12.05, longitude: -77.04, detail: "A key Pacific gateway for the Andean region." },
  { id: "london", name: "London", regionId: "europe", latitude: 51.51, longitude: -0.13, detail: "A global financial center connecting Europe with Atlantic routes." },
  { id: "paris", name: "Paris", regionId: "europe", latitude: 48.86, longitude: 2.35, detail: "A major European center for business, culture, and transport." },
  { id: "frankfurt", name: "Frankfurt", regionId: "europe", latitude: 50.11, longitude: 8.68, detail: "A leading European financial and air-transport hub." },
  { id: "madrid", name: "Madrid", regionId: "europe", latitude: 40.42, longitude: -3.7, detail: "A southern European gateway with close links to Latin America." },
  { id: "stockholm", name: "Stockholm", regionId: "europe", latitude: 59.33, longitude: 18.07, detail: "A Nordic technology and innovation center." },
  { id: "lagos", name: "Lagos", regionId: "africa", latitude: 6.52, longitude: 3.38, detail: "A major West African center for business and culture." },
  { id: "cairo", name: "Cairo", regionId: "africa", latitude: 30.04, longitude: 31.24, detail: "A North African crossroads between the Mediterranean and Red Sea." },
  { id: "nairobi", name: "Nairobi", regionId: "africa", latitude: -1.29, longitude: 36.82, detail: "An East African technology and regional services hub." },
  { id: "johannesburg", name: "Johannesburg", regionId: "africa", latitude: -26.2, longitude: 28.04, detail: "A leading Southern African center for finance and commerce." },
  { id: "tokyo", name: "Tokyo", regionId: "asia", latitude: 35.68, longitude: 139.69, detail: "A major East Asian center for technology, finance, and culture." },
  { id: "singapore", name: "Singapore", regionId: "asia", latitude: 1.35, longitude: 103.82, detail: "A strategic Southeast Asian port and global business hub." },
  { id: "seoul", name: "Seoul", regionId: "asia", latitude: 37.57, longitude: 126.98, detail: "A connected technology center on the Korean Peninsula." },
  { id: "mumbai", name: "Mumbai", regionId: "asia", latitude: 19.08, longitude: 72.88, detail: "A major Indian financial center with Indian Ocean links." },
  { id: "dubai", name: "Dubai", regionId: "asia", latitude: 25.2, longitude: 55.27, detail: "A commercial crossroads between Europe, Africa, and Asia." },
  { id: "hong-kong", name: "Hong Kong", regionId: "asia", latitude: 22.32, longitude: 114.17, detail: "A major East Asian port and international financial center." },
  { id: "beijing", name: "Beijing", regionId: "asia", latitude: 39.9, longitude: 116.41, detail: "A central hub for China's government, research, and business." },
  { id: "sydney", name: "Sydney", regionId: "oceania", latitude: -33.87, longitude: 151.21, detail: "A leading Australian business center with Pacific routes." },
  { id: "melbourne", name: "Melbourne", regionId: "oceania", latitude: -37.81, longitude: 144.96, detail: "A major Australian center for culture, education, and commerce." },
  { id: "auckland", name: "Auckland", regionId: "oceania", latitude: -36.85, longitude: 174.76, detail: "New Zealand's largest city and a Pacific gateway." },
];

const routeDefinitions = [
  ["new-york", "london", "Atlantic Ocean"],
  ["toronto", "london", "Atlantic Ocean"],
  ["new-york", "chicago", "Atlantic Ocean"],
  ["los-angeles", "tokyo", "Pacific Ocean"],
  ["san-francisco", "tokyo", "Pacific Ocean"],
  ["los-angeles", "new-york", "Pacific Ocean"],
  ["mexico-city", "bogota", "Pacific Ocean"],
  ["bogota", "lima", "Pacific Ocean"],
  ["sao-paulo", "buenos-aires", "Atlantic Ocean"],
  ["sao-paulo", "london", "Atlantic Ocean"],
  ["london", "paris", "Atlantic Ocean"],
  ["london", "frankfurt", "Atlantic Ocean"],
  ["london", "lagos", "Atlantic Ocean"],
  ["madrid", "paris", "Atlantic Ocean"],
  ["cairo", "mumbai", "Indian Ocean"],
  ["johannesburg", "singapore", "Indian Ocean"],
  ["dubai", "singapore", "Indian Ocean"],
  ["mumbai", "singapore", "Indian Ocean"],
  ["tokyo", "seoul", "Pacific Ocean"],
  ["tokyo", "sydney", "Pacific Ocean"],
  ["singapore", "hong-kong", "Pacific Ocean"],
  ["sydney", "auckland", "Pacific Ocean"],
  ["hong-kong", "seoul", "Pacific Ocean"],
  ["beijing", "tokyo", "Pacific Ocean"],
  ["new-york", "sao-paulo", "Atlantic Ocean"],
  ["singapore", "nairobi", "Indian Ocean"],
  ["seattle", "tokyo", "Pacific Ocean"],
  ["buenos-aires", "london", "Atlantic Ocean"],
].filter(([from, to]) => cityNodes.some((city) => city.id === from) && cityNodes.some((city) => city.id === to));

const citiesById = new Map(cityNodes.map((city) => [city.id, city]));
const cityCountryIds = {
  "new-york": "840",
  "los-angeles": "840",
  toronto: "124",
  chicago: "840",
  "san-francisco": "840",
  seattle: "840",
  "mexico-city": "484",
  "sao-paulo": "076",
  "buenos-aires": "032",
  santiago: "152",
  bogota: "170",
  lima: "604",
  london: "826",
  paris: "250",
  frankfurt: "276",
  madrid: "724",
  stockholm: "752",
  lagos: "566",
  cairo: "818",
  nairobi: "404",
  johannesburg: "710",
  tokyo: "392",
  singapore: "702",
  seoul: "410",
  mumbai: "356",
  dubai: "784",
  "hong-kong": "344",
  beijing: "156",
  sydney: "036",
  melbourne: "036",
  auckland: "554",
};

function pointOnGlobe(latitude, longitude, radius = GLOBE_RADIUS) {
  const lat = THREE.MathUtils.degToRad(latitude);
  const lon = THREE.MathUtils.degToRad(longitude);
  const horizontal = Math.cos(lat) * radius;
  return new THREE.Vector3(
    horizontal * Math.cos(lon),
    Math.sin(lat) * radius,
    horizontal * Math.sin(lon),
  );
}

function getCountryBounds(geometry) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  const bounds = { minLongitude: 180, maxLongitude: -180, minLatitude: 90, maxLatitude: -90 };
  polygons.forEach((polygon) => polygon.forEach((ring) => ring.forEach(([longitude, latitude]) => {
    bounds.minLongitude = Math.min(bounds.minLongitude, longitude);
    bounds.maxLongitude = Math.max(bounds.maxLongitude, longitude);
    bounds.minLatitude = Math.min(bounds.minLatitude, latitude);
    bounds.maxLatitude = Math.max(bounds.maxLatitude, latitude);
  })));
  return bounds;
}

function isPointInCountryRing(longitude, latitude, ring) {
  let inside = false;
  const nearestLongitude = (value) => value + 360 * Math.round((longitude - value) / 360);
  const last = ring[ring.length - 1];
  let previousLongitude = nearestLongitude(last[0]);
  let previousLatitude = last[1];
  for (let index = 0; index < ring.length; index += 1) {
    const currentLongitude = nearestLongitude(ring[index][0]);
    const currentLatitude = ring[index][1];
    const crosses = (currentLatitude > latitude) !== (previousLatitude > latitude)
      && longitude < ((previousLongitude - currentLongitude) * (latitude - currentLatitude))
        / (previousLatitude - currentLatitude) + currentLongitude;
    if (crosses) inside = !inside;
    previousLongitude = currentLongitude;
    previousLatitude = currentLatitude;
  }
  return inside;
}

function countryContainsPoint(country, longitude, latitude) {
  const polygons = country.geometry.type === "Polygon"
    ? [country.geometry.coordinates]
    : country.geometry.coordinates;
  return polygons.some((rings) => (
    isPointInCountryRing(longitude, latitude, rings[0])
    && !rings.slice(1).some((ring) => isPointInCountryRing(longitude, latitude, ring))
  ));
}

const countryBounds = worldLand.features.map((country) => ({
  country,
  bounds: getCountryBounds(country.geometry),
}));
const countriesById = new Map(worldLand.features.map((country) => [String(country.id), country]));

function findCountryAt(longitude, latitude) {
  const countryEntry = countryBounds.find(({ country, bounds }) => (
    longitude >= bounds.minLongitude
    && longitude <= bounds.maxLongitude
    && latitude >= bounds.minLatitude
    && latitude <= bounds.maxLatitude
    && countryContainsPoint(country, longitude, latitude)
  ));
  return countryEntry?.country ?? null;
}

function createCountryBorderGeometry(countryFeature = null) {
  let lineStrings;
  if (countryFeature) {
    const polygons = countryFeature.geometry.type === "Polygon"
      ? [countryFeature.geometry.coordinates]
      : countryFeature.geometry.coordinates;
    lineStrings = polygons.flatMap((polygon) => polygon);
  } else {
    const countries = worldTopology.objects.countries;
    const internalBorders = mesh(worldTopology, countries, (first, second) => first !== second);
    const coastlines = mesh(worldTopology, countries);
    lineStrings = [...internalBorders.coordinates, ...coastlines.coordinates];
  }
  const positions = [];

  lineStrings.forEach((line) => {
    for (let index = 1; index < line.length; index += 1) {
      const start = pointOnGlobe(line[index - 1][1], line[index - 1][0], 1).normalize();
      const end = pointOnGlobe(line[index][1], line[index][0], 1).normalize();
      const steps = Math.max(1, Math.ceil(start.angleTo(end) / 0.025));
      let previous = start;
      for (let step = 1; step <= steps; step += 1) {
        const interpolation = start.clone().lerp(end, step / steps).normalize();
        const next = interpolation.multiplyScalar(GLOBE_RADIUS + 0.004);
        const groundedPrevious = previous.clone().multiplyScalar(GLOBE_RADIUS + 0.004);
        positions.push(
          groundedPrevious.x, groundedPrevious.y, groundedPrevious.z,
          next.x, next.y, next.z,
        );
        previous = interpolation.clone();
      }
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

const countryBorderGeometry = createCountryBorderGeometry();

function buildArcs() {
  return routeDefinitions.map(([from, to, ocean], index) => {
    const source = pointOnGlobe(citiesById.get(from).latitude, citiesById.get(from).longitude, GLOBE_RADIUS + 0.035);
    const target = pointOnGlobe(citiesById.get(to).latitude, citiesById.get(to).longitude, GLOBE_RADIUS + 0.035);
    const midpoint = source.clone().add(target).multiplyScalar(0.5).normalize()
      .multiplyScalar(GLOBE_RADIUS + 0.38 + (index % 3) * 0.08);
    const curve = new THREE.QuadraticBezierCurve3(source, midpoint, target);
    return {
      key: `${from}-${to}`,
      from,
      to,
      ocean,
      points: curve.getPoints(32),
      color: index % 2 === 0 ? "#10b981" : "#3b82f6",
    };
  });
}

const dataArcs = buildArcs();
const latitudeBands = [-0.76, -0.48, -0.18, 0.18, 0.48, 0.76].map((latitude) => ({
  y: latitude * GLOBE_RADIUS,
  radius: Math.sqrt(1 - latitude * latitude) * GLOBE_RADIUS,
}));

function createEarthTexture(highlightRegionId) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the procedural globe map.");

  const oceanGradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  oceanGradient.addColorStop(0, "#061626");
  oceanGradient.addColorStop(0.48, "#0a2638");
  oceanGradient.addColorStop(1, "#041321");
  context.fillStyle = oceanGradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "rgba(26, 107, 137, .13)";
  context.fillRect(0, 0, 124, canvas.height);
  context.fillRect(860, 0, 164, canvas.height);
  context.fillStyle = "rgba(13, 72, 103, .12)";
  context.fillRect(300, 0, 280, canvas.height);
  context.fillRect(575, 0, 280, canvas.height);

  context.strokeStyle = "rgba(101, 199, 212, .12)";
  context.lineWidth = 1;
  for (let latitude = -60; latitude <= 60; latitude += 30) {
    const y = ((90 - latitude) / 180) * canvas.height;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(canvas.width, y);
    context.stroke();
  }
  for (let longitude = -150; longitude <= 180; longitude += 30) {
    const x = ((180 - longitude) / 360) * canvas.width;
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, canvas.height);
    context.stroke();
  }

  const landGradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  landGradient.addColorStop(0, "#70A28A");
  landGradient.addColorStop(0.5, "#3F7D6A");
  landGradient.addColorStop(1, "#255E58");

  const drawRing = (ring) => {
    context.beginPath();
    let previousLongitude = null;
    ring.forEach(([longitude, latitude], index) => {
      let x = ((180 - longitude) / 360) * canvas.width;
      const y = ((90 - latitude) / 180) * canvas.height;
      if (previousLongitude !== null && Math.abs(longitude - previousLongitude) > 180) {
        x += longitude < previousLongitude ? -canvas.width : canvas.width;
      }
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
      previousLongitude = longitude;
    });
    context.closePath();
  };

  const drawGeometry = (geometry) => {
    if (!geometry) return;
    if (geometry.type === "Polygon") {
      geometry.coordinates.forEach((ring, ringIndex) => {
        drawRing(ring);
        if (ringIndex === 0) {
          context.fillStyle = landGradient;
          context.fill();
        } else {
          context.fillStyle = "#061626";
          context.fill();
        }
        context.strokeStyle = "#9DCDB5";
        context.lineWidth = highlightRegionId ? 1.35 : 1.1;
        context.stroke();
      });
    } else if (geometry.type === "MultiPolygon") {
      geometry.coordinates.forEach((polygon) => {
        polygon.forEach((ring, ringIndex) => {
          drawRing(ring);
          context.fillStyle = ringIndex === 0 ? landGradient : "#061626";
          context.fill();
          context.strokeStyle = "#9DCDB5";
          context.lineWidth = highlightRegionId ? 1.35 : 1.1;
          context.stroke();
        });
      });
    }
  };

  worldLand.features.forEach((country) => drawGeometry(country.geometry));

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function pointInPolygon(longitude, latitude, polygon) {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const [currentLongitude, currentLatitude] = polygon[index];
    const [previousLongitude, previousLatitude] = polygon[previous];
    const crosses = (currentLatitude > latitude) !== (previousLatitude > latitude)
      && longitude < ((previousLongitude - currentLongitude) * (latitude - currentLatitude))
        / (previousLatitude - currentLatitude) + currentLongitude;
    if (crosses) inside = !inside;
  }
  return inside;
}

function classifySurface(longitude, latitude) {
  const continent = continents.find((region) => region.polygons
    .some((polygon) => pointInPolygon(longitude, latitude, polygon)));
  if (continent) return { type: "continent", ...continent };
  const ocean = latitude > 65
    ? "Arctic Ocean"
    : latitude < -55
      ? "Southern Ocean"
      : longitude >= -70 && longitude <= 20
        ? "Atlantic Ocean"
        : longitude > 20 && longitude < 120
          ? "Indian Ocean"
          : "Pacific Ocean";
  const descriptions = {
    "Arctic Ocean": "A polar waterway connecting the northern edges of Europe, Asia, and North America.",
    "Atlantic Ocean": "A major corridor linking the Americas with Europe and Africa.",
    "Indian Ocean": "A central maritime region connecting East Africa, the Middle East, South Asia, and Southeast Asia.",
    "Pacific Ocean": "The broadest ocean region, connecting the Americas with East Asia and Oceania.",
    "Southern Ocean": "The circumpolar waters surrounding Antarctica.",
  };
  return { type: "ocean", id: ocean, name: ocean, description: descriptions[ocean] };
}

const curatedCountryFacts = {
  "840": [
    "Yellowstone became the world's first national park in 1872.",
    "Alaska has more coastline than all other U.S. states combined.",
  ],
  "124": [
    "Canada has more lakes than any other country.",
    "It has the longest coastline of any nation.",
  ],
  "484": [
    "Mexico City stands on the site of the former Aztec island capital, Tenochtitlan.",
    "Chocolate, maize, and chili peppers have deep roots in the region.",
  ],
  "076": [
    "Brazil contains roughly 60% of the Amazon rainforest.",
    "It borders every South American country except Chile and Ecuador.",
  ],
  "032": [
    "Aconcagua, the highest peak outside Asia, rises in the Andes of Argentina.",
    "Tango developed in the port neighborhoods of Buenos Aires.",
  ],
  "826": [
    "The London Underground opened in 1863 as the world's first underground railway.",
    "Greenwich in London gives its name to the Prime Meridian and Greenwich Mean Time.",
  ],
  "250": [
    "France spans more time zones than any other country because of its overseas regions.",
    "The metric system was first adopted in France during the French Revolution.",
  ],
  "276": [
    "Johannes Gutenberg developed his movable-type printing press in Mainz around 1450.",
    "Germany is home to more than 1,500 varieties of beer.",
  ],
  "380": [
    "Italy surrounds two independent states: Vatican City and San Marino.",
    "Rome's Pantheon has had a continuously open dome for nearly two millennia.",
  ],
  "818": [
    "The Great Pyramid of Giza remained the tallest human-made structure for about 3,800 years.",
    "The Nile flows north through Egypt into the Mediterranean Sea.",
  ],
  "710": [
    "South Africa has three capitals: Pretoria, Cape Town, and Bloemfontein.",
    "Table Mountain is estimated to be around 600 million years old.",
  ],
  "404": [
    "The Great Rift Valley runs through Kenya from north to south.",
    "The Maasai Mara is part of the annual wildebeest migration route.",
  ],
  "356": [
    "Chess, yoga, and the concept of zero have roots in ancient India.",
    "Mawsynram in Meghalaya is among the wettest places on Earth.",
  ],
  "156": [
    "China spans several geographic time zones but officially uses one standard time.",
    "Paper, the compass, and gunpowder are among China's major historical inventions.",
  ],
  "392": [
    "Japan is an archipelago of more than 14,000 islands.",
    "Kongō Gumi, founded in 578, is widely regarded as the world's oldest continuously operating company.",
  ],
  "036": [
    "Australia is the only country that covers an entire continent.",
    "The Australian Alps receive more annual snowfall than the Swiss Alps.",
  ],
  "554": [
    "New Zealand was the first self-governing country to grant women the vote, in 1893.",
    "There are no native land snakes in New Zealand.",
  ],
  "352": [
    "Iceland generates nearly all of its electricity from renewable sources.",
    "Iceland has no native mosquito population.",
  ],
};

function ringCentroid(ring) {
  if (ring.length < 3) return null;
  const coordinates = [];
  let previousLongitude = ring[0][0];
  ring.forEach(([longitude, latitude], index) => {
    if (index > 0) {
      previousLongitude = longitude + 360 * Math.round((previousLongitude - longitude) / 360);
    }
    coordinates.push([previousLongitude, Math.sin(THREE.MathUtils.degToRad(latitude))]);
  });
  let doubleArea = 0;
  let longitudeSum = 0;
  let sineLatitudeSum = 0;
  for (let index = 0; index < coordinates.length - 1; index += 1) {
    const [longitude, sineLatitude] = coordinates[index];
    const [nextLongitude, nextSineLatitude] = coordinates[index + 1];
    const cross = longitude * nextSineLatitude - nextLongitude * sineLatitude;
    doubleArea += cross;
    longitudeSum += (longitude + nextLongitude) * cross;
    sineLatitudeSum += (sineLatitude + nextSineLatitude) * cross;
  }
  if (Math.abs(doubleArea) < 1e-10) {
    const [longitude, sineLatitude] = coordinates[0];
    return { longitude, latitude: THREE.MathUtils.radToDeg(Math.asin(sineLatitude)), area: 0 };
  }
  return {
    longitude: longitudeSum / (3 * doubleArea),
    latitude: THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(
      sineLatitudeSum / (3 * doubleArea),
      -1,
      1,
    ))),
    area: Math.abs(doubleArea / 2),
  };
}

function getCountryCenter(country) {
  const polygons = country.geometry.type === "Polygon"
    ? [country.geometry.coordinates]
    : country.geometry.coordinates;
  let totalArea = 0;
  let longitudeSum = 0;
  let sineLatitudeSum = 0;

  polygons.forEach((polygon) => {
    const center = ringCentroid(polygon[0]);
    if (!center) return;
    const holes = polygon.slice(1).reduce((area, ring) => area + (ringCentroid(ring)?.area ?? 0), 0);
    const area = Math.max(center.area - holes, center.area * 0.01);
    const referenceLongitude = polygon[0][0][0];
    const longitude = center.longitude + 360 * Math.round((referenceLongitude - center.longitude) / 360);
    totalArea += area;
    longitudeSum += longitude * area;
    sineLatitudeSum += Math.sin(THREE.MathUtils.degToRad(center.latitude)) * area;
  });

  if (!totalArea) return { latitude: 0, longitude: 0 };
  const longitude = longitudeSum / totalArea;
  return {
    latitude: THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(
      sineLatitudeSum / totalArea,
      -1,
      1,
    ))),
    longitude: ((longitude + 540) % 360) - 180,
  };
}

function countryRegion(latitude, longitude) {
  const region = classifySurface(longitude, latitude);
  if (region.type === "continent") return region.name;
  if (latitude < -10 && longitude > 110) return "Oceania";
  if (latitude < 15 && longitude >= -85 && longitude < -30) return "South America";
  if (latitude < 37 && longitude >= -20 && longitude < 55) return "Africa";
  if (latitude >= 35 && longitude >= -25 && longitude < 45) return "Europe";
  if (longitude >= -170 && longitude < -30) return "North America";
  if (longitude >= 35 && longitude <= 180) return "Asia";
  return "Global";
}

function getCountryInfo(country) {
  const center = getCountryCenter(country);
  const bounds = getCountryBounds(country.geometry);
  const region = countryRegion(center.latitude, center.longitude);
  const facts = curatedCountryFacts[String(country.id)] ?? [
    `Its mapped territory spans about ${Math.round(bounds.maxLatitude - bounds.minLatitude)} degrees of latitude.`,
    `Its mapped center lies in ${region}, in the ${center.latitude >= 0 ? "Northern" : "Southern"} Hemisphere.`,
  ];
  return {
    id: String(country.id),
    name: country.properties.name || "Unnamed territory",
    latitude: center.latitude,
    longitude: center.longitude,
    region,
    facts,
  };
}

const countryData = worldLand.features.map(getCountryInfo);
const countryDataById = new Map(countryData.map((country) => [country.id, country]));

function countrySelection(country) {
  return {
    type: "country",
    id: country.id,
    name: country.name,
    latitude: country.latitude,
    longitude: country.longitude,
    region: country.region,
    facts: country.facts,
    description: `${country.region} · mapped geographic center`,
  };
}

function routeMatchesSelection(route, selection) {
  if (!selection) return false;
  if (selection.type === "city") return route.from === selection.id || route.to === selection.id;
  if (selection.type === "country") {
    return cityCountryIds[route.from] === selection.id || cityCountryIds[route.to] === selection.id;
  }
  if (selection.type === "continent") {
    return citiesById.get(route.from).regionId === selection.id
      || citiesById.get(route.to).regionId === selection.id;
  }
  return route.ocean === selection.name;
}

function getRelatedCityIds(selection) {
  if (!selection) return new Set();
  if (selection.type === "city") {
    return new Set([selection.id, ...dataArcs
      .filter((route) => route.from === selection.id || route.to === selection.id)
      .flatMap((route) => [route.from, route.to])]);
  }
  if (selection.type === "country") {
    return new Set(cityNodes
      .filter((city) => cityCountryIds[city.id] === selection.id)
      .map((city) => city.id));
  }
  if (selection.type === "continent") {
    return new Set(cityNodes.filter((city) => city.regionId === selection.id).map((city) => city.id));
  }
  return new Set(dataArcs
    .filter((route) => route.ocean === selection.name)
    .flatMap((route) => [route.from, route.to]));
}

function CityNodes({ globe, selection, onSelect }) {
  const mesh = useRef(null);
  const marker = useMemo(() => new THREE.Object3D(), []);
  const jade = useMemo(() => new THREE.Color("#45D6A0"), []);
  const blue = useMemo(() => new THREE.Color("#48A5E8"), []);
  const gold = useMemo(() => new THREE.Color("#FFE08A"), []);
  const highlightedCities = useMemo(() => getRelatedCityIds(selection), [selection]);

  useEffect(() => {
    if (!mesh.current) return;
    cityNodes.forEach((city, index) => {
      marker.position.copy(pointOnGlobe(city.latitude, city.longitude, GLOBE_RADIUS + 0.055));
      const isSelected = selection?.type === "city" && selection.id === city.id;
      marker.scale.setScalar(isSelected ? 1.8 : highlightedCities.has(city.id) ? 1.32 : 1);
      marker.updateMatrix();
      mesh.current.setMatrixAt(index, marker.matrix);
      mesh.current.setColorAt(
        index,
        isSelected ? gold : highlightedCities.has(city.id) ? jade : index % 2 ? blue : jade,
      );
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [blue, gold, highlightedCities, jade, marker, selection]);

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, cityNodes.length]}
      onClick={(event) => {
        event.stopPropagation();
        const city = cityNodes[event.instanceId];
        if (!city) return;
        const point = globe.current.worldToLocal(event.point.clone()).normalize()
          .multiplyScalar(GLOBE_RADIUS + 0.045);
        onSelect({ type: "city", id: city.id, name: city.name, regionId: city.regionId, description: city.detail }, point);
      }}
      onPointerOver={(event) => { event.nativeEvent.currentTarget.style.cursor = "pointer"; }}
      onPointerOut={(event) => { event.nativeEvent.currentTarget.style.cursor = "auto"; }}
    >
      <sphereGeometry args={[0.043, 10, 10]} />
      <meshStandardMaterial emissive="#0b332d" emissiveIntensity={1.3} metalness={0.3} roughness={0.38} />
    </instancedMesh>
  );
}

function CountryPins({ globe, selection, hoveredCountryId, onSelect, onHoverCountry }) {
  const mesh = useRef(null);
  const marker = useMemo(() => new THREE.Object3D(), []);
  const gold = useMemo(() => new THREE.Color("#FFE08A"), []);
  const jade = useMemo(() => new THREE.Color("#45D6A0"), []);
  const blue = useMemo(() => new THREE.Color("#48A5E8"), []);

  useEffect(() => {
    if (!mesh.current) return;
    countryData.forEach((country, index) => {
      marker.position.copy(pointOnGlobe(country.latitude, country.longitude, GLOBE_RADIUS + 0.025));
      const selected = selection?.type === "country" && selection.id === country.id;
      const hovered = hoveredCountryId === country.id;
      marker.scale.setScalar(selected ? 2.1 : hovered ? 1.7 : 1);
      marker.updateMatrix();
      mesh.current.setMatrixAt(index, marker.matrix);
      mesh.current.setColorAt(index, selected || hovered ? gold : index % 2 ? blue : jade);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [blue, gold, hoveredCountryId, jade, marker, selection]);

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, countryData.length]}
      onClick={(event) => {
        event.stopPropagation();
        const country = countryData[event.instanceId];
        if (!country) return;
        const point = globe.current.worldToLocal(event.point.clone()).normalize()
          .multiplyScalar(GLOBE_RADIUS + 0.045);
        onSelect(countrySelection(country), point);
      }}
      onPointerMove={(event) => {
        const country = countryData[event.instanceId];
        if (country) onHoverCountry(country.id);
      }}
      onPointerOver={(event) => { event.nativeEvent.currentTarget.style.cursor = "pointer"; }}
      onPointerOut={(event) => {
        event.nativeEvent.currentTarget.style.cursor = "auto";
        onHoverCountry(null);
      }}
    >
      <sphereGeometry args={[0.026, 8, 8]} />
      <meshStandardMaterial emissive="#103b35" emissiveIntensity={1.1} roughness={0.4} />
    </instancedMesh>
  );
}

function RadarPing({ ping }) {
  const group = useRef(null);
  const materials = useRef([]);
  const age = useRef(2);
  const normal = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    age.current = 0;
    if (group.current && ping) {
      group.current.position.copy(ping);
      normal.copy(ping).normalize();
      group.current.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    }
  }, [normal, ping]);

  useFrame((_, delta) => {
    if (!group.current || !ping) return;
    age.current += delta;
    const phase = Math.min(age.current / 1.25, 1);
    group.current.scale.setScalar(0.08 + phase * 1.7);
    materials.current.forEach((material, index) => {
      if (material) material.opacity = Math.max(0, 0.8 - phase - index * 0.16);
    });
  });

  if (!ping) return null;

  return (
    <group ref={group}>
      {[0, 1, 2].map((ring) => (
        <mesh key={ring} scale={1 + ring * 0.36}>
          <torusGeometry args={[0.85, 0.012, 8, 56]} />
          <meshBasicMaterial
            ref={(material) => { materials.current[ring] = material; }}
            color={ring === 1 ? "#3b82f6" : "#10b981"}
            transparent
            opacity={0.8}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function GlobeStructure({
  onSelect,
  onHoverCountry,
  hoveredCountryId,
  ping,
  rotationSpeed,
  mouseTilt,
  arcDensity,
  selection,
}) {
  const globe = useRef(null);
  const pointer = useMemo(() => new THREE.Vector2(), []);
  const highlightedCities = useMemo(() => getRelatedCityIds(selection), [selection]);
  const highlightedContinentId = selection?.type === "continent" ? selection.id : null;
  const highlightedCountryId = selection?.type === "country" ? selection.id : hoveredCountryId;
  const highlightedCountry = countriesById.get(highlightedCountryId) ?? null;
  const countryHighlightGeometry = useMemo(
    () => highlightedCountry ? createCountryBorderGeometry(highlightedCountry) : null,
    [highlightedCountry],
  );
  const earthTexture = useMemo(() => createEarthTexture(highlightedContinentId), [highlightedContinentId]);
  const visibleArcs = useMemo(() => {
    const visible = dataArcs.slice(0, arcDensity);
    const active = dataArcs.filter((route) => routeMatchesSelection(route, selection));
    return [...new Map([...visible, ...active].map((route) => [route.key, route])).values()];
  }, [arcDensity, selection]);

  useEffect(() => () => earthTexture.dispose(), [earthTexture]);
  useEffect(() => () => countryHighlightGeometry?.dispose(), [countryHighlightGeometry]);

  useFrame((state, delta) => {
    if (!globe.current) return;
    pointer.set(state.pointer.x, state.pointer.y);
    const targetX = mouseTilt ? -pointer.y * 0.2 : 0;
    const targetY = mouseTilt ? pointer.x * 0.32 : 0;
    globe.current.rotation.x = THREE.MathUtils.damp(globe.current.rotation.x, targetX, 2.2, delta);
    globe.current.rotation.y += delta * rotationSpeed;
    globe.current.rotation.z = THREE.MathUtils.damp(
      globe.current.rotation.z,
      mouseTilt ? -pointer.x * 0.08 : 0,
      2,
      delta,
    );
  });

  function selectSurface(event) {
    event.stopPropagation();
    const localPoint = event.object.worldToLocal(event.point.clone());
    const latitude = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(localPoint.y / GLOBE_RADIUS, -1, 1)));
    const longitude = THREE.MathUtils.radToDeg(Math.atan2(localPoint.z, localPoint.x));
    const region = classifySurface(longitude, latitude);
    const country = findCountryAt(longitude, latitude);
    const countryInfo = country ? countryDataById.get(String(country.id)) : null;
    const surface = country
      ? countrySelection(countryInfo ?? getCountryInfo(country))
      : region;
    onSelect(surface, localPoint.normalize().multiplyScalar(GLOBE_RADIUS + 0.045));
  }

  function hoverSurface(event) {
    const localPoint = event.object.worldToLocal(event.point.clone());
    const latitude = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(localPoint.y / GLOBE_RADIUS, -1, 1)));
    const longitude = THREE.MathUtils.radToDeg(Math.atan2(localPoint.z, localPoint.x));
    const country = findCountryAt(longitude, latitude);
    onHoverCountry(country ? String(country.id) : null);
  }

  return (
    <group ref={globe}>
      <mesh
        onClick={selectSurface}
        onPointerMove={hoverSurface}
        onPointerOver={(event) => { event.nativeEvent.currentTarget.style.cursor = "pointer"; }}
        onPointerOut={(event) => {
          event.nativeEvent.currentTarget.style.cursor = "auto";
          onHoverCountry(null);
        }}
      >
        <sphereGeometry args={[GLOBE_RADIUS, 96, 64]} />
        <meshStandardMaterial map={earthTexture} roughness={0.76} metalness={0.14} />
      </mesh>
      <lineSegments geometry={countryBorderGeometry} raycast={() => null} renderOrder={2}>
        <lineBasicMaterial
          color="#80F0D1"
          transparent
          opacity={0.82}
          depthWrite={false}
          toneMapped={false}
        />
      </lineSegments>
      {countryHighlightGeometry && (
        <lineSegments geometry={countryHighlightGeometry} raycast={() => null} renderOrder={3}>
          <lineBasicMaterial
            color={selection?.type === "country" ? "#FFE08A" : "#FFFFFF"}
            transparent
            opacity={0.98}
            depthWrite={false}
            toneMapped={false}
          />
        </lineSegments>
      )}
      <mesh scale={1.025}>
        <sphereGeometry args={[GLOBE_RADIUS, 48, 32]} />
        <meshBasicMaterial color="#26B7D3" transparent opacity={0.045} side={THREE.BackSide} />
      </mesh>
      {latitudeBands.map((band) => (
        <mesh key={band.y} position={[0, band.y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[band.radius, 0.006, 6, 120]} />
          <meshBasicMaterial color="#72C9D0" transparent opacity={0.24} />
        </mesh>
      ))}
      {[0, Math.PI / 3, (Math.PI * 2) / 3].map((rotation) => (
        <mesh key={rotation} rotation={[0, rotation, 0]}>
          <torusGeometry args={[GLOBE_RADIUS, 0.006, 6, 120]} />
          <meshBasicMaterial color="#72C9D0" transparent opacity={0.2} />
        </mesh>
      ))}
      {visibleArcs.map((arc) => {
        const highlighted = routeMatchesSelection(arc, selection);
        return (
          <Line
            key={arc.key}
            points={arc.points}
            color={highlighted ? "#FFE08A" : arc.color}
            lineWidth={highlighted ? 1.6 : 0.8}
            transparent
            opacity={highlighted ? 0.98 : 0.34}
          />
        );
      })}
      <CityNodes globe={globe} selection={selection} onSelect={onSelect} />
      <CountryPins
        globe={globe}
        selection={selection}
        hoveredCountryId={hoveredCountryId}
        onSelect={onSelect}
        onHoverCountry={onHoverCountry}
      />
      <RadarPing ping={ping} />
    </group>
  );
}

function GlobeScene({
  onSelect,
  onHoverCountry,
  hoveredCountryId,
  ping,
  rotationSpeed,
  mouseTilt,
  arcDensity,
  selection,
}) {
  const isActive = useDemoActive();

  return (
    <Canvas
      frameloop={isActive ? "always" : "never"}
      camera={{ position: [0, 0, 9.5], fov: 40 }}
      dpr={1}
      gl={{ antialias: false, alpha: false, powerPreference: "default" }}
      onCreated={({ gl }) => gl.setClearColor("#030712", 1)}
    >
      <ambientLight intensity={0.8} />
      <pointLight position={[4, 5, 6]} intensity={28} color="#c7f9ff" />
      <pointLight position={[-5, 0, -2]} intensity={22} color="#10b981" />
      <pointLight position={[4, -4, 3]} intensity={16} color="#3b82f6" />
      <Suspense fallback={null}>
        <Environment preset="city" />
      </Suspense>
      <GlobeStructure
        onSelect={onSelect}
        onHoverCountry={onHoverCountry}
        hoveredCountryId={hoveredCountryId}
        ping={ping}
        rotationSpeed={rotationSpeed}
        mouseTilt={mouseTilt}
        arcDensity={arcDensity}
        selection={selection}
      />
      <OrbitControls
        enabled={!mouseTilt}
        enablePan={false}
        enableDamping
        dampingFactor={0.075}
        minDistance={6.6}
        maxDistance={12}
      />
    </Canvas>
  );
}

function selectionDetails(selection) {
  if (!selection) return null;
  const relatedRoutes = dataArcs.filter((route) => routeMatchesSelection(route, selection));
  const relatedIds = getRelatedCityIds(selection);
  const hubs = cityNodes.filter((city) => relatedIds.has(city.id)).map((city) => city.name);
  return {
    selection,
    relatedRoutes,
    hubs: hubs.slice(0, 6),
    totalHubs: hubs.length,
  };
}

export default function CyberGlobeSite() {
  const [ping, setPing] = useState(null);
  const [selection, setSelection] = useState(null);
  const [hoveredCountryId, setHoveredCountryId] = useState(null);
  const [rotationSpeed, setRotationSpeed] = useState(0.035);
  const [arcDensity, setArcDensity] = useState(20);
  const [mouseTilt, setMouseTilt] = useState(true);
  const details = useMemo(() => selectionDetails(selection), [selection]);

  function selectLocation(nextSelection, point) {
    setSelection(nextSelection);
    setPing(point);
  }

  return (
    <DemoStage
      className="globe-demo"
      title="Cyber Globe"
      description="Explore accurate country borders and select a city or country to reveal its connections."
      controls={(
        <>
          <label className="demo-range-control">
            <span>Rotation speed <output>{rotationSpeed.toFixed(3)}</output></span>
            <input
              type="range"
              min="0"
              max="0.12"
              step="0.005"
              value={rotationSpeed}
              onChange={(event) => setRotationSpeed(Number(event.target.value))}
              aria-label="Rotation speed"
            />
          </label>
          <label className="demo-range-control">
            <span>Arc density <output>{arcDensity}</output></span>
            <input
              type="range"
              min="0"
              max={dataArcs.length}
              step="1"
              value={arcDensity}
              onChange={(event) => setArcDensity(Number(event.target.value))}
              aria-label="Arc density"
            />
          </label>
          <div className="demo-segmented-control" role="group" aria-label="Globe interaction">
            <button type="button" className={mouseTilt ? "is-selected" : ""} aria-pressed={mouseTilt} onClick={() => setMouseTilt(true)}>
              Mouse tilt
            </button>
            <button type="button" className={!mouseTilt ? "is-selected" : ""} aria-pressed={!mouseTilt} onClick={() => setMouseTilt(false)}>
              Free orbit
            </button>
          </div>
          <p className="demo-control-note">Click a city marker, continent, or ocean to inspect its routes.</p>
        </>
      )}
    >
      <>
        <GlobeScene
          onSelect={selectLocation}
          onHoverCountry={(countryId) => {
            setHoveredCountryId((current) => current === countryId ? current : countryId);
          }}
          hoveredCountryId={hoveredCountryId}
          ping={ping}
          rotationSpeed={rotationSpeed}
          mouseTilt={mouseTilt}
          arcDensity={arcDensity}
          selection={selection}
        />
        {details && (
          <aside className="globe-info-card" aria-live="polite" aria-label="Selected geographic region">
            <div className="globe-info-heading">
              <span>
                {details.selection.type === "city"
                  ? "City hub"
                  : details.selection.type === "country"
                    ? "Country"
                    : details.selection.type}
              </span>
              <button type="button" aria-label="Clear map selection" onClick={() => { setSelection(null); setPing(null); }}>×</button>
            </div>
            <h2>{details.selection.name}</h2>
            <p>{details.selection.description}</p>
            {details.selection.type === "country" && (
              <>
                <div className="globe-country-coordinates">
                  {details.selection.latitude.toFixed(2)}°, {details.selection.longitude.toFixed(2)}°
                </div>
                <span className="globe-hub-label">Two geographic facts</span>
                <ol className="globe-country-facts">
                  {details.selection.facts.map((fact) => <li key={fact}>{fact}</li>)}
                </ol>
              </>
            )}
            <div className="globe-route-summary">
              <span>Connected routes</span>
              <strong>{details.relatedRoutes.length}</strong>
            </div>
            <span className="globe-hub-label">
              {details.selection.type === "city" || details.selection.type === "country" ? "Connected hubs" : "Major hubs"}
            </span>
            <p className="globe-hub-list">
              {details.hubs.length ? details.hubs.join(" · ") : "No city hubs in this selection"}
              {details.totalHubs > details.hubs.length ? " · and more" : ""}
            </p>
          </aside>
        )}
      </>
    </DemoStage>
  );
}
