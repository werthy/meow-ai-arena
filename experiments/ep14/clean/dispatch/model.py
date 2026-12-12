"""The call register and one car's memory. Floors are numbered from one."""

from dataclasses import dataclass, field

UP, DOWN, BOTH, OUT = 'UP', 'DOWN', 'NONE', 'OUT'
LOBBY, TOP = 1, 20
LIMIT = 800  # bypass hall calls at 80% of rated load
SIGN = {UP: 1, DOWN: -1, BOTH: 0, OUT: 0}
LAMP = {1: UP, -1: DOWN, 0: BOTH}


def sign(delta):
    return (delta > 0) - (delta < 0)


@dataclass
class Hall:
    floor: int
    d: int
    since: int
    vip: bool
    overflow: bool = False  # a queue was left behind at closing
    weak: bool = False      # re-latched while open, queue probably gone

    @property
    def key(self):
        return self.floor, self.d


@dataclass
class Drop:
    count: int = 0
    mass: int = 0


@dataclass
class Car:
    maintenance: bool = False
    drops: dict = field(default_factory=dict)
    express: list = field(default_factory=list)
    direction: int = 0  # service direction, distinct from empty positioning
    goal: Hall = None
    park: int = LOBBY
    next_at: int = 0
    opened: int = 0
    last_activity: int = 0
    closed: int = -1
    leaving: int = 0
    boarded: int = 0
    expecting: tuple = ()

    def board(self, t, floor, kg, vip):
        drop = self.drops.setdefault(floor, Drop())
        drop.mass += kg
        drop.count += 1
        if vip and floor not in self.express:
            self.express.append(floor)
        self.last_activity = t
        self.boarded += 1

    def stop(self, t, floor, direction, expecting):
        self.opened = t
        self.last_activity = t + 2
        # Remove the landing once, before any passengers board. Their new
        # button presses must survive the rest of this door cycle.
        drop = self.drops.pop(floor, None)
        self.leaving = drop.count if drop else 0
        if floor in self.express:
            self.express.remove(floor)
        self.boarded = 0
        self.goal = None
        self.direction = direction
        self.expecting = expecting

    def origin(self, t, view):
        """Next floor at which an action is physically possible, and when."""
        if view.moving:
            return view.floor + view.moving, self.next_at
        if view.state == 'CLOSING':
            return view.floor, self.closed + 3
        if view.state in ('OPENING', 'OPEN'):
            # Two quiet seconds, two seconds closing, then the idle callback.
            last = max(self.opened + 2 + self.leaving, self.last_activity)
            return view.floor, max(t, last + 5)
        return view.floor, t

    def route(self, floor):
        """Serve VIPs directly, then one sweep and the return sweep."""
        d = self.direction
        if self.express:
            floor = self.express[-1]
        stops = sorted(s for s in self.drops if s not in self.express)
        if d == 0 and stops:
            nearest = min(stops, key=lambda s: abs(s - floor))
            d = sign(nearest - floor) or 1
        if d < 0:
            stops.reverse()
        return (self.express + [s for s in stops if (s - floor) * d >= 0]
                + [s for s in reversed(stops) if (s - floor) * d < 0])
