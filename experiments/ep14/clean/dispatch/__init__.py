"""Three-car collective control with measured passenger loads."""

from collections import deque

from .model import BOTH, OUT, UP, DOWN, SIGN, LAMP, LIMIT, LOBBY, TOP, sign, Hall, Car
from .planner import Dispatcher


class Controller:
    def on_start(self, views):
        self.now = -1
        self.cars = [Car() for _ in views]
        self.calls = {}
        self.dispatcher = Dispatcher(self.cars)
        self.mode = 'NORMAL'
        self.normal_since = -1000
        self.peak = False
        self.quiet_until = {}
        self.lobby = deque()
        self.last_spill = -1000

    def on_hall_call(self, t, floor, direction, vip, views):
        if not vip and (floor == TOP or (floor == TOP - 1 and direction == UP)):
            return
        d = SIGN[direction]
        key = floor, d
        h = self.calls.get(key)
        if h is None:
            h = Hall(floor, d, t, vip)
            self.calls[key] = h
        h.vip |= vip
        # An ordinary passenger cannot generate rapid repeat presses. Give
        # priority to the other floors during a burst, without dropping the
        # request or moving its deadline on every repeat.
        if not h.vip and not h.overflow and 0 < t - h.since < 22:
            self.quiet_until[key] = max(self.quiet_until.get(key, 0), h.since + 22)
        h.weak = False
        # The hardware re-latches the request at closing if people could
        # not fit. Preserve this signal separately from ordinary retries.
        if any(c.closed == t and v.floor == floor and v.indicator in (direction, BOTH)
               for c, v in zip(self.cars, views)):
            h.overflow = True

    def on_car_call(self, t, car, floor, vip, views):
        # Manual presses and retries precede on_tick. Boarding follows
        # on_tick, with both the new weight and passenger count visible.
        v = views[car]
        if self.now != t or v.state != 'OPEN' or (floor == TOP and not vip):
            return
        before = self.previous[car]
        if v.count != before.count + 1:
            return
        self.cars[car].board(t, floor, v.load - before.load, vip)
        if v.floor == LOBBY:
            self.lobby.append(t)
        if vip:
            h = self.calls.get((v.floor, sign(floor - v.floor)))
            if h:
                h.vip = False

    def on_maintenance(self, t, car, on, views):
        c = self.cars[car]
        c.maintenance = on
        c.goal = None

    def on_mode(self, t, mode, views):
        self.mode = mode
        if mode == 'NORMAL':
            self.normal_since = t

    def on_tick(self, t, views):
        self.now = t
        self.previous = views
        while self.lobby and self.lobby[0] <= t - 120:
            self.lobby.popleft()
        rate = len(self.lobby) / max(60, min(t, 120))
        self.peak = self.mode == 'UPPEAK' or (rate >= .1 and t - self.normal_since >= 60)

        # A button may light again while the doors are still open. Do not
        # dispatch a second car until we know whether anybody is left.
        pending = {
            key: h for key, h in self.calls.items()
            if h.vip or h.overflow or t >= self.quiet_until.get(key, 0)
        }
        for v in views:
            if v.state in ('OPENING', 'OPEN'):
                for d in (1, -1):
                    if v.indicator in (BOTH, LAMP[d]):
                        pending.pop((v.floor, d), None)
        self.pending = pending
        lobby = pending.get((LOBBY, 1))
        if lobby and lobby.overflow and not lobby.weak:
            self.last_spill = t
        self.surge = (t - self.last_spill <= 15 or
                      (lobby is not None and not lobby.weak and not lobby.vip
                       and t - lobby.since >= 50 and rate >= .05))

        if not any(v.state in ('IDLE', 'OPEN') or (v.moving and c.next_at <= t)
                   for v, c in zip(views, self.cars)):
            return
        self.dispatcher.plan(t, views, pending, self.peak, rate)
        if self.surge and lobby and not lobby.vip and not lobby.weak:
            # During repeated full departures, bring empty cars back even
            # while another one is already on its way. A long-waiting hall
            # call can still divert a car. Actual stops consume requests once.
            for c in self.cars:
                if c.maintenance or c.express or (c.goal and c.goal.vip):
                    continue
                if not (c.goal and not c.goal.weak and t - c.goal.since > 360):
                    c.goal = lobby

    def _stop(self, t, v, lamp):
        f = v.floor
        c = self.cars[v.index]
        if c.maintenance:
            lamp = OUT
        direction = SIGN[lamp]
        if not direction and (len(c.drops) > int(f in c.drops)
                              or (f > LOBBY and c.direction < 0 and self.surge)):
            direction = c.direction
        expecting = []
        for d in (1, -1):
            if lamp in (BOTH, LAMP[d]):
                self.calls.pop((f, d), None)
                h = self.pending.pop((f, d), None)
                if h and not h.weak:
                    expecting.append(d)
        c.stop(t, f, direction, tuple(expecting))
        return ('STOP' if v.moving else 'OPEN', f, lamp)

    def _collect(self, h, t, v, home):
        if not h or h.weak or h.vip:
            return False
        age = t - h.since
        if age > 200 or h.overflow:
            return True
        if home:
            return False
        # Wait for the other car's compulsory stop when close in time.
        return age >= 100 or self.dispatcher.coincident(v.index, h) >= t + 50

    def _drop_lamp(self, t, v, c, vip_pickup, home):
        f = v.floor
        if (c.maintenance or len(c.express) > 1
                or v.load - c.drops[f].mass >= LIMIT
                or (f == TOP and (f, -1) not in self.pending)):
            return OUT
        if vip_pickup:
            return LAMP[c.goal.d] if c.goal.floor == f else OUT
        if f == LOBBY:
            return UP
        if f == TOP:
            return DOWN
        rest = [s for s in c.route(f) if s != f]
        if home and (not rest or c.direction < 0 or rest[0] < f):
            # At low floors an ascending car may still be full for several
            # consecutive sweeps. Allow aged calls to join on the return.
            up = self.pending.get((f, 1))
            if f <= 4 and up and t - up.since > 180:
                return BOTH
            return DOWN
        if not rest:
            return BOTH
        d = sign(rest[0] - f)
        return BOTH if (f, -d) in self.pending else LAMP[d]

    def _act(self, t, v):
        f = v.floor
        c = self.cars[v.index]
        halt = 'HALT' if v.moving else 'WAIT'
        goal = c.goal
        if goal and self.pending.get(goal.key) is not goal:
            goal = None
        vip_pickup = goal is not None and goal.vip
        home = (self.surge and not c.maintenance and not c.express and not vip_pickup
                and (goal is None or goal.floor == LOBBY))

        if c.express and c.express[0] != f:
            target = c.express[0]
        elif f in c.drops:
            return self._stop(t, v, self._drop_lamp(t, v, c, vip_pickup, home))
        elif c.maintenance:
            if not c.drops:
                return halt
            target = c.route(f)[0]
        elif vip_pickup and v.load < LIMIT:
            if goal.floor == f:
                return self._stop(t, v, LAMP[goal.d])
            target = goal.floor
        else:
            local = self.pending.get((f, 1))
            if (home and LOBBY < f <= 4 and v.load < LIMIT and local
                    and not local.vip and not local.weak and t - local.since > 180):
                return self._stop(t, v, BOTH)
            if c.drops:
                if home and f == LOBBY and v.load < LIMIT and local:
                    return self._stop(t, v, UP)
                target = c.route(f)[0]
                if home and f > LOBBY and (c.direction < 0 or target < f):
                    target = LOBBY
                d = sign(target - f)
                h = self.pending.get((f, d))
                if v.load < LIMIT and self._collect(h, t, v, home):
                    both = (f, -d) in self.pending and not (home and d < 0)
                    return self._stop(t, v, BOTH if both else LAMP[d])
            elif goal:
                if home and f > LOBBY and self._collect(self.pending.get((f, -1)), t, v, home):
                    return self._stop(t, v, DOWN)
                if goal.floor == f:
                    lamp = BOTH if (f, -goal.d) in self.pending else LAMP[goal.d]
                    return self._stop(t, v, lamp)
                target = goal.floor
            else:
                target = c.park

        d = sign(target - f)
        if not d or (v.moving and d != v.moving):
            return halt
        c.next_at = t + 2
        if c.drops or home:
            c.direction = d
        return 'CONTINUE' if v.moving else LAMP[d]

    def at_floor(self, t, car, view):
        return self._act(t, view)

    def when_idle(self, t, car, view):
        return self._act(t, view)

    def door_open(self, t, car, view):
        c = self.cars[car]
        if (not c.maintenance and not c.express and view.floor == LOBBY and c.boarded
                and view.load < LIMIT and self.peak and not any(h.vip for h in self.calls.values())
                and len(self.calls) <= 3 and view.indicator != OUT):
            limit = 14 if self.dispatcher.lobby_eta[car] > 7 else 5
            if view.door_ticks < limit:
                return 'HOLD'
        c.closed = t
        for d in (1, -1):
            if view.indicator not in (BOTH, LAMP[d]):
                continue
            key = view.floor, d
            h = self.calls.get(key)
            if d in c.expecting and not c.boarded and view.load <= 880:
                self.quiet_until[key] = t + 28
            if not h:
                continue
            if view.floor == TOP and (not h.vip or view.load <= 880):
                # An impatient passenger may have already boarded. A
                # residual lamp alone never grants access to the top.
                self.calls.pop(key)
            elif view.load <= 880:
                # Even the heaviest compatible rider would have fitted.
                h.weak = True
                h.vip = h.overflow = False
                self.quiet_until[key] = t + 20
            else:
                h.overflow = True
        return 'CLOSE'

    def display(self, t, car, view):
        c = self.cars[car]
        d = view.moving or SIGN[view.indicator]
        arrow = {1: '↑', -1: '↓', 0: '·'}[d]
        if view.state in ('OPENING', 'OPEN') and view.indicator == BOTH:
            arrow = '↕'
        state = {'OPENING': '开门', 'OPEN': '已开', 'CLOSING': '关门',
                 'IDLE': '待机', 'MOVING': '运行'}[view.state]
        if c.maintenance:
            tag = '检修送客' if view.count else '检修停用'
        elif c.express:
            tag = 'VIP直达'
        elif c.goal and c.goal.vip:
            tag = 'VIP接驾'
        elif view.load >= LIMIT:
            tag = '满载'
        elif self.peak:
            tag = '早高峰'
        elif view.count:
            tag = '载客'
        else:
            tag = '接客' if c.goal else '空闲'
        if view.load >= LIMIT and tag != '满载':
            tag += '满载'
        return f'{view.name} {view.floor:02}F {arrow}{state} {tag} {view.load // 10}%'[:24]
