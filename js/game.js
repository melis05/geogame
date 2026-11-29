// =============================================================
// game.js – rules and state of Pati Rotası
// =============================================================

const TOTAL_ROUNDS = 6;
const START_LIVES = 9;            // a cat has 9 lives!
const FISH_BONUS = 5;             // seconds
const RAIN_PENALTY = 5;           // seconds
const HINT_COST = 8;              // seconds
const TIMEOUT_LIVES = 2;          // lives lost when the time runs out
const WRONG_CLICK_PENALTY = 4;    // seconds, only in the hardest rounds
const COLD_PENALTY = 2;           // seconds, province colder than 0 °C (frozen paws)
const MOUNTAIN_PENALTY = 3;       // seconds, province higher than MOUNTAIN_HEIGHT
const MOUNTAIN_HEIGHT = 1500;     // metres
const MAX_JUMP_PENALTY = 7;
const GOLD_FISH_BONUS = 15;       // seconds
const GOLD_FISH_POINTS = 30;
const GOLD_FISH_CHANCE = 0.4;     // chance of a golden fish in a round
// streak: perfect routes in a row multiply the points
function streakMultiplier(streak) {
    if (streak >= 4) return 2;
    if (streak === 3) return 1.5;
    if (streak === 2) return 1.2;
    return 1;
}       // rain + cold + mountain together cost at most 7 s per jump

// difficulty: goal distance, dogs / fish, time and which helps are switched off
//   rounds 1-2: names, neighbour highlight and shortest-route length shown (but short time)
//   rounds 3-4: names hidden, shortest-route length hidden, snowy provinces closed, dogs walk
//   rounds 5-6: + no neighbour highlight, wrong clicks cost time, dogs CHASE the cat
function roundSettings(round) {
    if (round <= 2) return { minJumps: 3, maxJumps: 4, dogs: 3, fish: 3,
        secondsPerJump: round === 1 ? 6 : 4.5, extra: round === 1 ? 8 : 6, factor: round === 1 ? 1.0 : 0.9,
        showNames: true, showJumpCount: true, highlight: true, snowBlocks: false, wrongPenalty: false, dogsMove: false, dogsChase: false,
        roadworks: round === 2 ? 2 : 0, chaseChance: 0 };
    if (round <= 4) return { minJumps: 5, maxJumps: 7, dogs: 5, fish: 3, secondsPerJump: 4, extra: 6, factor: round === 3 ? 0.85 : 0.8,
        showNames: false, showJumpCount: false, highlight: true, snowBlocks: true, wrongPenalty: false, dogsMove: true, dogsChase: false,
        roadworks: 3, chaseChance: 0 };
    return { minJumps: 7, maxJumps: 10, dogs: 6, fish: 2, secondsPerJump: 3.5, extra: 6, factor: round === 5 ? 0.8 : 0.75,
        showNames: false, showJumpCount: false, highlight: false, snowBlocks: true, wrongPenalty: true, dogsMove: true, dogsChase: true,
        roadworks: 3, chaseChance: round >= 6 ? 1 : 0.6 };
}

// CLOSURE: the whole game state is private
function createGame(graph) {
    let state;

    function reset(playerName) {
        state = {
            player: playerName || "Player",
            round: 0,
            score: 0,
            lives: START_LIVES,
            catAt: "Ankara",
            current: null,       // the running round
            history: [],         // finished rounds
            streak: 0,           // perfect routes in a row
            visited: ["Ankara"], // every province the cat touched in this game
            highVisited: []      // provinces higher than MOUNTAIN_HEIGHT
        };
    }

    function getState() { return JSON.parse(JSON.stringify(state)); }

    function pickRandom(list, n) {
        const copy = list.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy.slice(0, n);
    }

    // snowy: names of provinces where it snows now (closed from round 3)
    function newRound(snowy) {
        state.round += 1;
        const s = roundSettings(state.round);
        const blocked = new Set(s.snowBlocks ? snowy : []);
        blocked.delete(state.catAt);
        const fromStart = graph.jumpsFrom(state.catAt, blocked);
        let candidates = graph.names.filter(function (n) {
            return fromStart[n] >= s.minJumps && fromStart[n] <= s.maxJumps && !blocked.has(n);
        });
        if (candidates.length === 0) {            // e.g. starting in a corner: take the farthest ones
            const maxD = Math.max.apply(null, Object.values(fromStart));
            candidates = graph.names.filter(function (n) { return fromStart[n] === maxD; });
        }
        // prefer goals in geographic regions the cat has not visited yet
        // (so the tour also goes to the east and south-east of Turkey)
        const seen = new Set(state.visited.map(regionOf));
        const newRegion = candidates.filter(function (n) { return !seen.has(regionOf(n)); });
        const pool = (newRegion.length && Math.random() < 0.8) ? newRegion : candidates;
        const goal = pickRandom(pool, 1)[0];

        // road works 🚧: a few random provinces near the route are closed too
        // (only if the goal can still be reached)
        const roadworks = [];
        const firstPath = graph.shortestPath(state.catAt, goal, blocked) || [];
        const nearRoute = pickRandom(graph.names.filter(function (n) {
            return n !== state.catAt && n !== goal && !blocked.has(n) &&
                firstPath.some(function (p) { return p === n || graph.areNeighbours(p, n); });
        }), 20);
        for (const n of nearRoute) {
            if (roadworks.length >= s.roadworks) break;
            blocked.add(n);
            if (graph.shortestPath(state.catAt, goal, blocked)) roadworks.push(n);
            else blocked.delete(n);
        }

        const optimal = graph.shortestPath(state.catAt, goal, blocked);
        const best = optimal.length - 1;

        // fish and dogs near the useful corridor between start and goal
        const fromGoal = graph.jumpsFrom(goal, blocked);
        const corridor = graph.names.filter(function (n) {
            return n !== state.catAt && n !== goal && !blocked.has(n) &&
                (n in fromStart) && (n in fromGoal) && fromStart[n] + fromGoal[n] <= best + 2;
        });
        const picked = pickRandom(corridor, s.dogs + s.fish + 1);
        const dogs = picked.slice(0, s.dogs);
        const fish = picked.slice(s.dogs, s.dogs + s.fish);
        const goldFish = (Math.random() < GOLD_FISH_CHANCE && picked.length > s.dogs + s.fish) ? picked[s.dogs + s.fish] : null;

        state.current = {
            number: state.round,
            start: state.catAt,
            goal: goal,
            optimal: optimal,
            path: [state.catAt],
            dogs: dogs,
            fish: fish,
            goldFish: goldFish,
            goldEaten: false,
            roadworks: roadworks,
            fishEaten: 0,
            dogHits: 0,
            rainHits: 0,
            coldHits: 0,
            mountainHits: 0,
            hints: 0,
            wrongClicks: 0,
            blocked: Array.from(blocked),
            rules: s,
            timeLimit: Math.round((best * s.secondsPerJump + s.extra) * s.factor)
        };
        return getState().current;
    }

    // try to jump; returns what happened
    // cond = { wet, cold, high } : the live conditions of the target province
    function jump(to, cond) {
        cond = cond || {};
        const isWet = cond.wet;
        const r = state.current;
        if (r.blocked.includes(to)) return { ok: false, blocked: true };
        if (!graph.areNeighbours(state.catAt, to)) {
            r.wrongClicks += 1;
            return { ok: false, penalty: r.rules.wrongPenalty ? WRONG_CLICK_PENALTY : 0 };
        }
        state.catAt = to;
        r.path.push(to);
        const result = { ok: true, timeChange: 0, lostLife: false, fish: false, dog: false, rain: false, arrived: to === r.goal };
        if (r.fish.includes(to)) {
            r.fish = r.fish.filter(function (n) { return n !== to; });
            r.fishEaten += 1; result.fish = true; result.timeChange += FISH_BONUS;
        }
        if (r.goldFish === to) {
            r.goldFish = null; r.goldEaten = true; result.gold = true; result.timeChange += GOLD_FISH_BONUS;
        }
        if (r.dogs.includes(to)) {
            r.dogs = r.dogs.filter(function (n) { return n !== to; });
            r.dogHits += 1; state.lives -= 1; result.dog = true; result.lostLife = true;
        }
        if (isWet) { r.rainHits += 1; result.rain = true; result.timeChange -= RAIN_PENALTY; }
        if (cond.cold) { r.coldHits += 1; result.cold = true; result.timeChange -= COLD_PENALTY; }
        if (cond.high) {
            r.mountainHits += 1; result.high = true; result.timeChange -= MOUNTAIN_PENALTY;
            if (!state.highVisited.includes(to)) state.highVisited.push(to);
        }
        result.timeChange = Math.max(result.timeChange, (result.fish ? FISH_BONUS : 0) + (result.gold ? GOLD_FISH_BONUS : 0) - MAX_JUMP_PENALTY);
        if (!state.visited.includes(to)) state.visited.push(to);
        result.gameOver = state.lives <= 0;
        return result;
    }

    // hardest rounds: after every jump each dog walks to a random neighbouring province
    function moveDogs() {
        const r = state.current;
        const moves = [];
        let caught = false;
        r.dogs = r.dogs.map(function (dog) {
            const options = graph.neighbours(dog).filter(function (n) {
                return n !== r.goal && !r.dogs.includes(n) && !r.fish.includes(n) && n !== r.goldFish && !r.blocked.includes(n) &&
                    !moves.some(function (m) { return m.to === n; });
            });
            if (options.length === 0) return dog;
            let to = options[Math.floor(Math.random() * options.length)];
            if (r.rules.dogsChase && Math.random() < r.rules.chaseChance) {
                // chase: step to the neighbour that is closest (in jumps) to the cat
                const toCat = graph.jumpsFrom(state.catAt, new Set(r.blocked));
                options.sort(function (a, b) { return (toCat[a] ?? 99) - (toCat[b] ?? 99); });
                to = options[0];
            }
            moves.push({ from: dog, to: to });
            return to;
        });
        if (r.dogs.includes(state.catAt)) {
            caught = true;
            r.dogs = r.dogs.filter(function (n) { return n !== state.catAt; });
            r.dogHits += 1;
            state.lives -= 1;
        }
        return { moves: moves, caught: caught, gameOver: state.lives <= 0 };
    }

    function hint() {
        const path = graph.shortestPath(state.catAt, state.current.goal, new Set(state.current.blocked));
        state.current.hints += 1;
        return path && path.length > 1 ? path[1] : null;
    }

    // success: points for a short route + points for the time that is left
    function finishRound(success, secondsLeft, timeoutPenalty) {
        const r = state.current;
        const jumps = r.path.length - 1;
        const best = r.optimal.length - 1;
        let routePoints = 0, timePoints = 0, goldPoints = 0, multiplier = 1;
        if (success) {
            routePoints = Math.round(100 * best / Math.max(jumps, best));
            timePoints = 2 * secondsLeft;
            goldPoints = r.goldEaten ? GOLD_FISH_POINTS : 0;
            state.streak = jumps === best ? state.streak + 1 : 0;
            multiplier = streakMultiplier(state.streak);
        } else {
            state.streak = 0;
            if (timeoutPenalty !== false) state.lives -= TIMEOUT_LIVES;
        }
        const points = Math.round((routePoints + timePoints + goldPoints) * multiplier);
        state.score += points;
        const record = {
            number: r.number, start: r.start, goal: r.goal, path: r.path, optimal: r.optimal,
            jumps: jumps, best: best, success: success, routePoints: routePoints, timePoints: timePoints,
            goldPoints: goldPoints, streak: state.streak, multiplier: multiplier,
            points: points, fishEaten: r.fishEaten, dogHits: r.dogHits, rainHits: r.rainHits, hints: r.hints, wrongClicks: r.wrongClicks,
            coldHits: r.coldHits, mountainHits: r.mountainHits
        };
        state.history.push(record);
        return { record: record, gameOver: isOver() };
    }

    // regions visited in this game; all 7 = bonus (added once)
    function regionsVisited() {
        const set = new Set(state.visited.map(regionOf).filter(Boolean));
        return Array.from(set);
    }

    function addRegionBonus() {
        if (state.regionBonus) return 0;
        if (regionsVisited().length === 7) { state.regionBonus = true; state.score += REGION_BONUS; return REGION_BONUS; }
        return 0;
    }

    function isOver() {
        return state.lives <= 0 || state.round >= TOTAL_ROUNDS;
    }

    reset();
    return { reset, getState, newRound, jump, moveDogs, hint, finishRound, regionsVisited, addRegionBonus, isOver };
}

// CLOSURE: high scores saved in localStorage
function createHighScores(storageKey, maxEntries) {
    function load() {
        try { return JSON.parse(localStorage.getItem(storageKey)) || []; }
        catch (e) { return []; }
    }
    function add(name, score) {
        const list = load();
        list.push({ name: name, score: score });
        list.sort(function (a, b) { return b.score - a.score; });
        const top = list.slice(0, maxEntries);
        try { localStorage.setItem(storageKey, JSON.stringify(top)); } catch (e) { /* storage blocked */ }
        return top;
    }
    function best() {
        const list = load();
        return list.length ? list[0].score : 0;
    }
    return { load, add, best };
}
