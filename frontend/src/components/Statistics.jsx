import React, { useEffect, useState } from "react";
import { Gauge, Fuel, Route, Wallet } from "lucide-react";
import { money, date } from "./Journal";
import { metrics } from "../metrics.mjs";
import api from "../api";

const km = (n) => n.toLocaleString("ru") + " км";
function MileageChart({ points }) {
  const rows = points.slice(-12);
  const low = Math.min(...rows.map((p) => p.Mileage)),
    high = Math.max(...rows.map((p) => p.Mileage));
  const dots = rows.map((r, i) => [
    10 + (i * 580) / (rows.length - 1),
    high === low ? 70 : 130 - (120 * (r.Mileage - low)) / (high - low),
  ]);
  return (
    <div className="distance-chart">
      <div className="row">
        <small>{km(low)}</small>
        <strong>{km(high)}</strong>
      </div>
      <svg
        viewBox="0 0 600 145"
        role="img"
        aria-label="Изменение пробега по показаниям"
      >
        <defs>
          <linearGradient id="shade" x2="0" y2="1">
            <stop stopColor="#f65a15" stopOpacity=".25" />
            <stop offset="1" stopColor="#ff7022" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[10, 70, 130].map((y) => (
          <path
            key={y}
            d={"M10 " + y + "h580"}
            stroke="#e2e5eb"
            strokeDasharray="5 5"
          />
        ))}
        <polygon
          points={"10,145 " + dots.join(" ") + " 590,145"}
          fill="url(#shade)"
        />
        <polyline
          points={dots.join(" ")}
          stroke="#e95413"
          fill="none"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {dots.map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="5"
            stroke="#e95413"
            strokeWidth="3"
            fill="white"
          >
            <title>
              {date(rows[i].Date)} · {km(rows[i].Mileage)}
            </title>
          </circle>
        ))}
      </svg>
      <div className="row">
        <small>{date(rows[0].Date)}</small>
        <small>{date(rows.at(-1).Date)}</small>
      </div>
    </div>
  );
}
export default function Statistics({ vehicle, items, update }) {
  const [from, start] = useState(""),
    [to, end] = useState("");
  const inPeriod = (e) => (!from || e.Date >= from) && (!to || e.Date <= to);
  const [readings, set] = useState(null),
    [error, fail] = useState("");
  useEffect(() => {
    api("readings")
      .then(set)
      .catch((e) => fail(e.message));
  }, []);
  if (error) return <p role="alert">{error}</p>;
  if (!readings) return <p>Загружаем показания…</p>;
  const {
    points,
    distance,
    cost,
    consumption,
    price,
    volume,
    covered,
    conflict,
  } = metrics(items.filter(inPeriod), readings.filter(inPeriod), vehicle.ID);
  const cards = [
    [Gauge, "Пройдено", distance ? km(distance) : "—", "По показаниям"],
    [
      Wallet,
      "Стоимость 1 км",
      cost == null ? "—" : money(cost),
      "Все расходы за период",
    ],
    [
      Fuel,
      "Средний расход",
      consumption == null
        ? "—"
        : consumption.toLocaleString("ru", { maximumFractionDigits: 2 }) +
          " л/100 км",
      covered ? "За " + km(covered) : "Между полными баками",
    ],
    [
      Route,
      "Средняя цена литра",
      price == null ? "—" : money(price),
      "Заправлено " + volume.toLocaleString("ru") + " л",
    ],
  ];
  return (
    <div className="stats">
      <div className="filters">
        <label>
          С даты
          <input
            type="date"
            value={from}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          По дату
          <input type="date" value={to} onChange={(e) => end(e.target.value)} />
        </label>
        <button
          onClick={() => {
            const now = new Intl.DateTimeFormat("sv-SE", {
              timeZone: "Europe/Moscow",
            }).format(new Date());
            start(now.slice(0, 7) + "-01");
            end(now);
          }}
        >
          Этот месяц
        </button>
        <button
          onClick={() => {
            start("");
            end("");
          }}
        >
          Всё время
        </button>
      </div>
      {from && to && from > to && (
        <p role="alert">Начальная дата позже конечной</p>
      )}
      <div className="metrics">
        {cards.map(([Icon, title, value, hint]) => (
          <section className="surface" key={title}>
            <span>
              <Icon size={17} />
              {title}
            </span>
            <strong>{value}</strong>
            <small>{hint}</small>
          </section>
        ))}
      </div>
      <section className="surface">
        <div className="row">
          <h3>Динамика пробега</h3>
          <button onClick={update}>Обновить пробег</button>
        </div>
        {points.length > 1 && <MileageChart points={points} />}
        <p>
          {conflict
            ? "Пробег уменьшился. Проверьте показания и даты в журнале. Расчёт стоимости километра приостановлен."
            : distance
              ? "Стоимость километра учитывает все расходы с " +
                date(points[0].Date) +
                " по " +
                date(points.at(-1).Date) +
                " включительно."
              : "Для расчёта стоимости километра нужны два разных показания пробега."}
        </p>
        {consumption == null && (
          <p>
            Для среднего расхода запишите две заправки до полного бака с
            растущим пробегом и укажите объём всех дозаправок между ними.
          </p>
        )}
        <a href={"#car/" + vehicle.ID + "/journal/expense"}>
          Добавить заправку →
        </a>
      </section>
      <section className="surface">
        <h3>История пробега</h3>
        {!points.length && <p>За выбранный период показаний нет.</p>}
        {points.length > 12 && (
          <p>На графике показаны последние 12 показаний.</p>
        )}
        {[...points].reverse().map((r) => (
          <div key={r.Date + "-" + r.Mileage} className="reading">
            <small>{date(r.Date)}</small>
            <span>{r.Title || "Карточка автомобиля"}</span>
            <b>{km(r.Mileage)}</b>
          </div>
        ))}
      </section>
    </div>
  );
}
