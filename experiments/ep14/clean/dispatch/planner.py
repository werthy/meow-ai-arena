"""Predict stops, reserve express pickups, and match calls to empty cars."""

from .model import LIMIT, LOBBY, OUT, sign

LATE = 1000000


class Forecast:
    def __init__(self, t, view, car):
        self.i = view.index
        self.car = car
        self.f, self.time = car.origin(t, view)
        self.moving = view.moving
        self.free = not car.drops and view.state in ('IDLE', 'MOVING')
        self.busy = view.state in ('OPENING', 'OPEN') and view.indicator != OUT
        self.stops = {}
        self.landings = {}

        # Compute remaining capacity after each alighting. The same car
        # can be full now and an ideal collector a few floors further on.
        f = self.f
        now = self.time
        if self.busy:
            if car.expecting and not car.boarded:
                now += 30 if not car.drops else 4  # unknown destination
            else:
                now += 2
        self.load = mass = sum(drop.mass for drop in car.drops.values())
        prev = view.moving
        floors = car.route(f)
        for j, target in enumerate(floors):
            d = sign(target - f)
            if prev and d == -prev:
                now += 1  # HALT before reversing
            if j >= len(car.express) and mass < LIMIT and d:
                for x in range(f, target, d):
                    if x != f or j == 0:
                        self.stops.setdefault((x, d), now + 2 * abs(x - f))
            drop = car.drops[target]
            now += 2 * abs(target - f) + drop.count
            mass -= drop.mass
            if mass < LIMIT and j + 1 >= len(car.express):
                self.landings[target] = now
                for direction in (1, -1):
                    self.stops.setdefault((target, direction), now)
            now += 7  # door cycle, apart from transfer time
            f = target
            prev = 0
        self.end = f
        self.done = now
        self.lobby = self.eta((LOBBY, 1))

    def direct(self, dest):
        return self.time + 2 * abs(dest - self.f) + int((dest - self.f) * self.moving < 0)

    def eta(self, key):
        if key in self.stops:
            return self.stops[key]
        return self.done + 2 * abs(key[0] - self.end) + (0 if self.free else 3)

    def vip_eta(self, h):
        if self.free:
            return self.direct(h.floor)
        if self.car.express or self.load >= LIMIT:
            return self.eta(h.key) + 3
        # The pickup may precede the end of the normal sweep. Include
        # intermediate passenger stops, but no intermediate hall calls.
        a, b = sorted((self.f, h.floor))
        cost = sum(7 + p.count for s, p in self.car.drops.items() if a <= s <= b and s != h.floor)
        return self.direct(h.floor) + cost + (10 if self.busy else 3)


class Dispatcher:
    def __init__(self, cars):
        self.cars = cars
        self.lobby_eta = [0] * len(cars)

    def coincident(self, i, h):
        return min((p.landings.get(h.floor, LATE) for p in self.fleet
                    if p.i != i and not (p.car.goal and p.car.goal.vip)), default=LATE)

    def plan(self, t, views, pending, peak, rate):
        fleet = [Forecast(t, v, c) for v, c in zip(views, self.cars) if not c.maintenance]
        self.fleet = fleet
        old = [c.goal for c in self.cars]
        for c in self.cars:
            c.goal = None
        for p in fleet:
            self.lobby_eta[p.i] = min((q.lobby for q in fleet if p != q), default=t + 90) - t
        available = fleet.copy()
        calls = list(pending.values())

        for h in sorted((h for h in calls if h.vip), key=lambda h: h.since):
            if not available:
                break
            chosen = min(available, key=lambda p: p.vip_eta(h) - (6 if old[p.i] is h else 0))
            chosen.car.goal = h
            available.remove(chosen)

        free = [p for p in available if p.free]
        if not free:
            return
        busy = [p for p in available if not p.free]
        candidates = []
        for h in calls:
            if h.vip:
                continue
            # Prefer requests that another car will not be able to pick up
            # soon, and turn-around points that cover several queued floors.
            other = min((p.eta(h.key) for p in busy), default=LATE)
            age = t - h.since
            priority = min(30, age * .18) + max(0, age - 100) * .35
            priority += .5 * max(0, min(52, other - t) - 14)
            if h.floor == LOBBY:
                priority += (16 if peak else 8) + min(16, rate * age * 3)
            else:
                for x in calls:
                    ahead = (x.floor - h.floor) * h.d
                    if 1 <= ahead <= 14 and x.d == h.d and not x.weak:
                        priority += 5 * (1 - .045 * ahead)
            if h.overflow:
                priority += 70 if h.floor == LOBBY else 20
            if h.weak:
                priority -= 40
            if (h.floor, -h.d) in pending:
                priority += 5
            for p in free:
                at = p.direct(h.floor)
                if other <= at + (0 if h.floor == LOBBY else 2):
                    continue
                cost = at - t - priority + .6 * max(0, 30 - (other - at))
                if (h.floor - p.f) * h.d <= 0:
                    cost -= 5
                if any(q != p and q.direct(h.floor) < at for q in free):
                    cost += 7
                if old[p.i] is h:
                    cost -= 4
                if (h.floor - p.f) * p.moving < 0:
                    cost += 3
                if p.moving == h.d:
                    cost -= 1
                candidates.append((cost, at, p.i, h))

        taken = set()
        for _, _, i, h in sorted(candidates, key=lambda x: x[:3]):
            c = self.cars[i]
            if c.goal is None and h.floor not in taken:
                c.goal = h
                taken.add(h.floor)

        # Keep the vertical order when repositioning idle cars. Assign
        # fewer zones when one or more cars are busy or out for service.
        spare = sorted((p for p in free if p.car.goal is None), key=lambda p: (p.f, p.i))
        n = len(spare)
        if not n:
            return
        covered = any(p.lobby <= t + 9 for p in busy) or LOBBY in taken
        if peak:
            targets = [LOBBY] * n
        elif covered:
            targets = {1: [12], 2: [7, 16], 3: [1, 8, 16]}[n]
        else:
            targets = {1: [1 if rate >= .05 else 5], 2: [1, 13], 3: [1, 8, 16]}[n]
        for p, f in zip(spare, targets):
            p.car.park = f
