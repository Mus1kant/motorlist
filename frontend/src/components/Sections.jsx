import React, { useEffect, useState } from "react";
import {
  ChevronRight,
  LogOut,
  Plus,
  CalendarDays,
  Bell,
  CarFront,
  Wallet,
  CheckCircle2,
} from "lucide-react";
import { Avatar } from "./Navigation";
import { Preferences, Export } from "./Preferences";
import api from "../api";
import {
  categories,
  icons,
  money,
  date,
  sum,
  month,
  plans,
  Target,
  priority,
} from "./Journal";

function Chart({ items }) {
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(month() + "-01T12:00:00");
    d.setMonth(d.getMonth() - 5 + i);
    const key =
      d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    return {
      key,
      label: d.toLocaleString("ru", { month: "short" }).replace(".", ""),
      value: sum(items.filter((e) => e.Date.startsWith(key))),
    };
  });
  const max = Math.max(1, ...months.map((m) => m.value));
  return (
    <section className="surface chart">
      <h3>Последние 6 месяцев</h3>
      <div className="columns">
        {months.map((m) => (
          <div key={m.key} title={m.key + " · " + money(m.value)}>
            <b>{m.value ? money(m.value) : "—"}</b>
            <i style={{ height: Math.max(3, (95 * m.value) / max) }} />
            <small>{m.label}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

function Events({ items, empty }) {
  if (!items.length) return <p>{empty}</p>;
  return items.map((e) => {
    const Icon = icons[e.Kind];
    return (
      <a className="event" href={"#car/" + e.VehicleID + "/journal"} key={e.ID}>
        <div className="entry-title">
          <Icon />
          <div>
            <b>{e.Title}</b>
            <small>{e.Vehicle}</small>
            {e.Kind === "plan" ? (
              <Target item={e} />
            ) : (
              <small>
                {date(e.Date)} · {categories[e.Kind]}
              </small>
            )}
          </div>
        </div>
        <div>
          {e.Kind !== "plan" && <b>{money(e.Amount)}</b>}
          <ChevronRight />
        </div>
      </a>
    );
  });
}

export function useVehicles() {
  const [vehicles, setVehicles] = useState(null),
    [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      let cars = [],
        page = 1;
      while (active) {
        const data = await api("cars?page=" + page);
        cars.push(...data.items);
        if (page * 20 >= data.total) break;
        page++;
      }
      if (active) setVehicles(cars);
    }
    load().catch((e) => setError(e.message));
    return () => {
      active = false;
    };
  }, []);
  return { vehicles, error };
}
export function Activity({ items, service }) {
  const { vehicles, error } = useVehicles();
  const [selected, select] = useState(""),
    [category, filter] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [choose, setChoose] = useState(false);
  const records = items.filter(
    (e) => !selected || String(e.VehicleID) === selected,
  );
  const pending = plans(records);
  const recent = records.filter(
    (e) =>
      e.Kind !== "plan" &&
      (service
        ? ["service", "repair"].includes(e.Kind)
        : !category || category === e.Kind),
  );
  const shown = recent.filter(
    (e) => (!from || e.Date >= from) && (!to || e.Date <= to),
  );
  const vehicle = selected || (vehicles?.length === 1 ? vehicles[0].ID : null);
  const link = (id) =>
    "#car/" + id + "/journal/" + (service ? "plan" : "expense");
  return (
    <>
      <div className="row heading">
        <h1>{service ? "Обслуживание" : "Расходы"}</h1>
        {vehicles?.length > 0 && (
          <button
            className="primary"
            onClick={() =>
              vehicle ? (location.hash = link(vehicle)) : setChoose(!choose)
            }
          >
            <Plus />
            {service ? "Запланировать ТО" : "Добавить расход"}
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {choose && (
        <div className="surface picker">
          <div className="row">
            <h3>Выберите автомобиль</h3>
            <button onClick={() => setChoose(false)}>Отмена</button>
          </div>
          {vehicles.map((v) => (
            <a key={v.ID} href={link(v.ID)}>
              {v.Brand} {v.Model} · {v.Plate}
              <ChevronRight />
            </a>
          ))}
        </div>
      )}
      {vehicles?.length === 0 ? (
        <div className="surface empty">
          <CarFront size={54} />
          <p>Сначала добавьте автомобиль в гараж.</p>
          <a href="#garage">Перейти в гараж</a>
        </div>
      ) : (
        <>
          <div className="filters">
            <label>
              Автомобиль
              <select
                value={selected}
                onChange={(e) => {
                  select(e.target.value);
                  setChoose(false);
                }}
              >
                <option value="">Все автомобили</option>
                {vehicles?.map((v) => (
                  <option key={v.ID} value={v.ID}>
                    {v.Brand} {v.Model} · {v.Plate}
                  </option>
                ))}
              </select>
            </label>
            {!service && (
              <label>
                Категория
                <select
                  value={category}
                  onChange={(e) => filter(e.target.value)}
                >
                  <option value="">Все категории</option>
                  {Object.entries(categories)
                    .filter(([k]) => k !== "plan")
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </div>
          {service ? (
            <section className="surface upcoming">
              <div className="row">
                <strong>
                  <Bell /> Запланировано · {pending.length}
                </strong>
              </div>
              <Events
                items={pending}
                empty="Нет запланированных работ. Укажите дату следующего ТО или пробег, при котором оно понадобится."
              />
            </section>
          ) : (
            <div className="analytics">
              <section className="surface spending">
                <strong>
                  <Wallet /> За текущий месяц
                </strong>
                <h2>
                  {money(sum(recent.filter((e) => e.Date.startsWith(month()))))}
                </h2>
                <p>За всё время · {money(sum(recent))}</p>
              </section>
              <Chart items={recent} />
            </div>
          )}
          {!service && !selected && vehicles?.length > 1 && (
            <section className="surface comparison">
              <h3>Сравнение расходов за всё время</h3>
              {vehicles
                .map((v) => ({
                  v,
                  amount: sum(recent.filter((e) => e.VehicleID === v.ID)),
                }))
                .sort((a, b) => b.amount - a.amount)
                .map(({ v, amount }) => (
                  <a
                    className="event"
                    key={v.ID}
                    href={"#car/" + v.ID + "/stats"}
                  >
                    <span>
                      {v.Brand} {v.Model} · {v.Plate}
                    </span>
                    <b>{money(amount)}</b>
                  </a>
                ))}
            </section>
          )}
          <section className="surface ledger">
            <div className="row">
              <h3>{service ? "История ТО и ремонта" : "История расходов"}</h3>
              <strong>{money(sum(shown))}</strong>
            </div>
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
                <input
                  type="date"
                  value={to}
                  onChange={(e) => end(e.target.value)}
                />
              </label>
              {!service && shown.length > 0 && <Export rows={shown} />}
              {(from || to) && (
                <button
                  onClick={() => {
                    start("");
                    end("");
                  }}
                >
                  Сбросить даты
                </button>
              )}
            </div>
            {from && to && from > to ? (
              <p role="alert">Начальная дата позже конечной</p>
            ) : (
              <Events
                items={shown}
                empty="По этим условиям пока нет записей."
              />
            )}
          </section>
        </>
      )}
    </>
  );
}

export function Profile({
  ready,
  updateProfile,
  user,
  total,
  items,
  logout,
  sort,
  changeSort,
}) {
  return (
    <>
      <h1>Профиль</h1>
      <section className="surface profile">
        <div className="person">
          <Avatar user={user} />
          <div>
            <small>{user.Name || "Электронная почта"}</small>
            <h3>{user.Email}</h3>
          </div>
        </div>
        <div className="facts">
          <div>
            <CarFront />
            Автомобилей <b>{total}</b>
          </div>
          <div>
            <CheckCircle2 />
            Записей в журнале{" "}
            <b>{items.filter((e) => e.Kind !== "plan").length}</b>
          </div>
          <div>
            <CalendarDays />
            ТО в ближайшие 7 дней или 500 км и просроченные{" "}
            <b>{plans(items).filter((e) => priority(e) <= 1).length}</b>
          </div>
        </div>
        <label>
          Сортировка в гараже на этом устройстве
          <Sort value={sort} change={changeSort} />
        </label>
        {ready && <Preferences user={user} saved={updateProfile} />}
        <button className="danger" onClick={logout}>
          <LogOut />
          Выйти из аккаунта
        </button>
      </section>
    </>
  );
}
export function Sort({ value, change }) {
  return (
    <select
      aria-label="Сортировка"
      value={value}
      onChange={(e) => change(e.target.value)}
    >
      <option value="recent">Сначала изменённые</option>
      <option value="brand">По марке А–Я</option>
      <option value="year">Сначала новые</option>
      <option value="mileage">Сначала больший пробег</option>
    </select>
  );
}
