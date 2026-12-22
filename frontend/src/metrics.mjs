export function metrics(items, readings, id) {
  const events = items.filter((e) => e.VehicleID === id && e.Kind !== "plan");
  const fills = events
    .filter((e) => e.Kind === "fuel")
    .sort((a, b) => a.Date.localeCompare(b.Date) || a.ID - b.ID);
  let base = null,
    used = 0,
    liters = 0,
    distance = 0,
    covered = 0,
    totalFuel = 0,
    fuelCost = 0;
  for (const f of fills) {
    if (!f.Milliliters) {
      base = null;
      continue;
    }
    totalFuel += f.Milliliters;
    fuelCost += f.Amount;
    if (base !== null) used += f.Milliliters;
    if (f.FullTank) {
      if (base !== null && f.Mileage > base) {
        liters += used;
        covered += f.Mileage - base;
      }
      base = f.Mileage;
      used = 0;
    }
  }
  // Journal events have day precision. Within a day order by odometer.
  const points = [
    ...readings.filter((r) => r.VehicleID === id),
    ...events.filter((e) => e.Mileage != null),
  ]
    .sort((a, b) => a.Date.localeCompare(b.Date) || a.Mileage - b.Mileage)
    .filter(
      (r, i, a) =>
        !i || a[i - 1].Date !== r.Date || a[i - 1].Mileage !== r.Mileage,
    );
  const conflict = points.some(
    (r, i) => i > 0 && r.Mileage < points[i - 1].Mileage,
  );
  let cost = null;
  if (points.length > 1 && !conflict) {
    const first = points[0],
      last = points.at(-1);
    distance = last.Mileage - first.Mileage;
    if (distance)
      cost =
        events
          .filter((e) => e.Date >= first.Date && e.Date <= last.Date)
          .reduce((s, e) => s + e.Amount, 0) / distance;
  }
  return {
    points,
    conflict,
    distance,
    cost,
    covered,
    consumption: covered ? liters / 10 / covered : null,
    volume: totalFuel / 1000,
    price: totalFuel ? (fuelCost * 1000) / totalFuel : null,
  };
}
