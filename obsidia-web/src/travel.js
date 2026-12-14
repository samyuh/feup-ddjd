// Cruise at constant speed between short acceleration and braking ramps.
export function ease(t) {
  const ramp = 0.22
  if (t < ramp) return (t * t) / (2 * ramp * (1 - ramp))
  if (t > 1 - ramp) return 1 - (1 - t) ** 2 / (2 * ramp * (1 - ramp))
  return (t - ramp * 0.5) / (1 - ramp)
}
export function shuttle(path, lift) {
  const distance = Math.hypot(...path[1].map((x, i) => x - path[0][i]))
  const horizontal = Math.hypot(
    path[1][0] - path[0][0],
    path[1][2] - path[0][2],
  )
  return {
    path,
    lift,
    arch: Math.min(0.32, horizontal * 0.036),
    t: 0,
    sign: 1,
    hold: lift ? 0 : 0.85,
    duration: Math.max(2.2, distance / (lift ? 2.45 : 2.9)),
  }
}
export function advance(ride, dt, on) {
  if (ride.lift) {
    if (on) ride.hold = 1.15
    else ride.hold = Math.max(0, ride.hold - dt)
    ride.sign = ride.hold > 0 ? 1 : -1
  } else if (ride.hold > 0) {
    ride.hold -= dt
    return
  }
  ride.t = Math.max(0, Math.min(1, ride.t + (dt * ride.sign) / ride.duration))
  if (!ride.lift && (ride.t === 1 || ride.t === 0)) {
    ride.sign *= -1
    ride.hold = 1.12
  }
}
