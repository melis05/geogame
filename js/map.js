// =============================================================
// map.js – the Leaflet map: provinces, cat, fish, dogs, goal
// =============================================================

const COLORS = {
    base: "#fbf6ea", border: "#1d4fa8", reach: "#8fd9cf", reachHover: "#2bb3a3",
    goal: "#f6d27a", wet: "#d6e3f5", wetReach: "#9cc7e8", visited: "#f3e2c4", hint: "#b5341f",
    snow: "#ffffff", closed: "#dcdce4"
};

function mapIcon(src, size, dx, dy) {
    return L.divIcon({
        className: "",
        html: '<img class="map-icon" src="' + src + '" style="width:' + size + 'px;height:' + size + 'px">',
        iconSize: [size, size],
        iconAnchor: [size / 2 + (dx || 0), size / 2 + (dy || 0)]
    });
}

// CLOSURE: all Leaflet objects and the drawing state are private.
function createCatMap(elementId, provincesGeojson, centers, onProvinceClick) {
    const map = L.map(elementId, { zoomSnap: 0.25, minZoom: 5, maxZoom: 9 });
    map.attributionControl.addAttribution("Weather: Open-Meteo · Borders: tr-geojson");

    let catAt = null, goal = null;
    let reachable = [], wet = new Set(), snow = new Set(), closed = new Set(), visited = new Set(), hintName = null;
    let showNames = true, highlight = true;
    const layersByName = {};

    function styleFor(name) {
        const canGo = highlight && reachable.includes(name) && !closed.has(name);
        let fill = COLORS.base;
        if (visited.has(name)) fill = COLORS.visited;
        if (wet.has(name)) fill = COLORS.wet;
        if (snow.has(name)) fill = COLORS.snow;
        if (closed.has(name)) fill = COLORS.closed;
        if (canGo) fill = wet.has(name) ? COLORS.wetReach : COLORS.reach;
        if (name === goal) fill = COLORS.goal;
        if (name === hintName) fill = COLORS.hint;
        return {
            color: closed.has(name) ? "#8a8a96" : COLORS.border,
            opacity: 0.55,
            weight: canGo ? 2 : 1,
            dashArray: closed.has(name) ? "4 4" : null,
            fillColor: fill, fillOpacity: 1
        };
    }

    const provinces = L.geoJSON(provincesGeojson, {
        style: function (f) { return styleFor(f.properties.name); },
        onEachFeature: function (feature, layer) {
            const name = feature.properties.name;
            layersByName[name] = layer;
            layer.bindTooltip(name, { sticky: true, direction: "top" });
            // event handlers: hover highlight for reachable provinces, click to jump
            layer.on("mouseover", function () {
                if (highlight && reachable.includes(name) && !closed.has(name)) layer.setStyle({ fillColor: COLORS.reachHover });
            });
            layer.on("mouseout", function () { layer.setStyle(styleFor(name)); });
            layer.on("click", function () { onProvinceClick(name); });
        }
    }).addTo(map);

    const bounds = provinces.getBounds();
    map.fitBounds(bounds, { padding: [8, 8] });
    map.setMaxBounds(bounds.pad(0.4));

    const rainLayer = L.layerGroup().addTo(map);
    const itemLayer = L.layerGroup().addTo(map);
    const pathLayer = L.layerGroup().addTo(map);
    const items = {};                  // province -> marker
    let catMarker = null, goalMarker = null, pathLine = null;

    function restyleAll() {
        Object.keys(layersByName).forEach(function (n) { layersByName[n].setStyle(styleFor(n)); });
    }

    function setWeather(wetNames, snowNames, mountainNames) {
        wet = new Set(wetNames);
        snow = new Set(snowNames || []);
        rainLayer.clearLayers();
        (mountainNames || []).forEach(function (n) {
            L.marker(centers[n], { icon: mapIcon("assets/img/mountain.svg", 24, 16, -10), interactive: false }).addTo(rainLayer);
        });
        wetNames.forEach(function (n) {
            const icon = snow.has(n) ? "assets/img/snow.svg" : "assets/img/rain.svg";
            L.marker(centers[n], { icon: mapIcon(icon, 26), interactive: false }).addTo(rainLayer);
        });
        restyleAll();
    }

    // which helps are on in this round
    function setRules(rules, closedNames) {
        highlight = rules.highlight;
        closed = new Set(closedNames || []);
        if (rules.showNames !== showNames) {
            showNames = rules.showNames;
            Object.keys(layersByName).forEach(function (n) {
                const layer = layersByName[n];
                if (showNames) layer.bindTooltip(n, { sticky: true, direction: "top" });
                else layer.unbindTooltip();
            });
        }
        restyleAll();
    }

    function moveItem(from, to) {
        if (!items[from]) return;
        items[to] = items[from];
        delete items[from];
        items[to].setLatLng(centers[to]);
    }

    function startRound(round) {
        catAt = round.start;
        goal = round.goal;
        hintName = null;
        visited = new Set([catAt]);
        itemLayer.clearLayers();
        pathLayer.clearLayers();
        Object.keys(items).forEach(function (k) { delete items[k]; });

        round.fish.forEach(function (n) {
            items[n] = L.marker(centers[n], { icon: mapIcon("assets/img/fish.svg", 30), interactive: false }).addTo(itemLayer);
        });
        round.dogs.forEach(function (n) {
            items[n] = L.marker(centers[n], { icon: mapIcon("assets/img/dog.svg", 32), interactive: false }).addTo(itemLayer);
        });
        if (round.goldFish) {
            items[round.goldFish] = L.marker(centers[round.goldFish], { icon: mapIcon("assets/img/goldfish.svg", 36), interactive: false }).addTo(itemLayer);
        }
        (round.roadworks || []).forEach(function (n) {
            L.marker(centers[n], { icon: mapIcon("assets/img/roadwork.svg", 30), interactive: false }).addTo(itemLayer);
        });
        goalMarker = L.marker(centers[goal], { icon: mapIcon("assets/img/goal.svg", 40), interactive: false }).addTo(itemLayer);

        pathLine = L.polyline([centers[catAt]], { color: "#b5341f", weight: 4, dashArray: "2 9", lineCap: "round" }).addTo(pathLayer);

        if (!catMarker) {
            catMarker = L.marker(centers[catAt], { icon: mapIcon("assets/img/cat-sit.png", 58), zIndexOffset: 1000, interactive: false }).addTo(map);
        } else {
            catMarker.setLatLng(centers[catAt]);
        }
        setCatSprite("sit");

        const view = L.latLngBounds([centers[catAt], centers[goal]]).pad(0.6);
        map.flyToBounds(view, { duration: 0.8, maxZoom: 7 });
    }

    function setReachable(list) {
        reachable = list;
        restyleAll();
    }

    function setCatSprite(kind, land) {
        if (!catMarker) return;
        catMarker.setIcon(mapIcon("assets/img/cat-" + kind + ".png", 58));
        if (land) {
            const el = catMarker.getElement() && catMarker.getElement().querySelector("img");
            if (el) el.classList.add("land");
        }
    }

    // jump animation (a small arc between the two province centres)
    function moveCat(to, landingSprite, done) {
        const from = catMarker.getLatLng();
        const target = L.latLng(centers[to]);
        const startTime = performance.now();
        const duration = 380;
        setCatSprite("jump");
        function frame(now) {
            const t = Math.min(1, (now - startTime) / duration);
            const lat = from.lat + (target.lat - from.lat) * t + Math.sin(Math.PI * t) * 0.25;
            const lng = from.lng + (target.lng - from.lng) * t;
            catMarker.setLatLng([lat, lng]);
            if (t < 1) { requestAnimationFrame(frame); return; }
            catAt = to;
            visited.add(to);
            hintName = null;
            pathLine.addLatLng(target);
            setCatSprite(landingSprite, true);
            restyleAll();
            if (done) done();
        }
        requestAnimationFrame(frame);
    }

    function removeItem(name) {
        if (items[name]) { itemLayer.removeLayer(items[name]); delete items[name]; }
    }

    function showHint(name) {
        hintName = name;
        restyleAll();
    }

    function shake() {
        const el = document.getElementById(elementId);
        el.classList.remove("shake");
        void el.offsetWidth;          // restart the CSS animation
        el.classList.add("shake");
    }

    // end of game: every round's route
    function drawSummary(rounds) {
        itemLayer.clearLayers();
        pathLayer.clearLayers();
        rainLayer.clearLayers();
        reachable = []; visited = new Set(); closed = new Set(); snow = new Set(); wet = new Set(); goal = null; hintName = null;
        restyleAll();
        if (catMarker) { map.removeLayer(catMarker); catMarker = null; }
        const all = [];
        rounds.forEach(function (r, i) {
            const mine = r.path.map(function (n) { return centers[n]; });
            const best = r.optimal.map(function (n) { return centers[n]; });
            L.polyline(best, { color: "#1d4fa8", weight: 2, dashArray: "6 6" }).addTo(pathLayer);
            L.polyline(mine, { color: "#b5341f", weight: 4, opacity: 0.85 }).addTo(pathLayer);
            L.marker(centers[r.goal], {
                icon: L.divIcon({ className: "", html: '<div class="round-num">' + (i + 1) + "</div>", iconSize: [24, 24], iconAnchor: [12, 12] })
            }).addTo(pathLayer);
            all.push.apply(all, mine);
        });
        if (all.length) map.fitBounds(L.latLngBounds(all).pad(0.15));
    }

    function refresh() { map.invalidateSize(); }

    return { setWeather, setRules, moveItem, startRound, setReachable, setCatSprite, moveCat, removeItem, showHint, shake, drawSummary, refresh };
}
