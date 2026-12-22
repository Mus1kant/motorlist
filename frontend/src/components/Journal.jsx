import React, { useState } from "react";
import {
  Bell,
  Check,
  Fuel,
  Plus,
  Pencil,
  Trash2,
  Wrench,
  Receipt,
  Settings2,
  ChevronRight,
} from "lucide-react";
import api from "../api";

const categories = {
  service: "ТО",
  repair: "Ремонт",
  fuel: "Заправка",
  other: "Прочее",
  plan: "Напоминание",
};
const icons = {
  service: Settings2,
  repair: Wrench,
  fuel: Fuel,
  other: Receipt,
  plan: Bell,
};
const money = (n) =>
  (n / 100).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
const km = (n) => n.toLocaleString("ru-RU") + " км";
const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(
    new Date(),
  );
const date = (s) => s.split("-").reverse().join(".");
const sum = (items) => items.reduce((acc, e) => acc + e.Amount, 0);
const month = () => today().slice(0, 7);

function priority(e) {
  const days = e.Date
    ? (Date.parse(e.Date) - Date.parse(today())) / 86400000
    : Infinity;
  const distance = e.Mileage == null ? Infinity : e.Mileage - e.Odometer;
  return Math.min(days / 7, distance / 500);
}
function plans(items) {
  return items
    .filter((e) => e.Kind === "plan")
    .sort((a, b) => priority(a) - priority(b));
}
function Target({ item }) {
  const rank = priority(item);
  return (
    <span className={rank <= 0 ? "overdue" : rank <= 1 ? "soon" : ""}>
      {rank <= 0 ? "Пора пройти ТО · " : rank <= 1 ? "Скоро · " : ""}
      {[item.Date && date(item.Date), item.Mileage != null && km(item.Mileage)]
        .filter(Boolean)
        .join(" или ")}
    </span>
  );
}
function Spending({ items }) {
  const [period, choose] = useState(month());
  const dates = [
    ...new Set([
      month(),
      ...items.filter((e) => e.Amount).map((e) => e.Date.slice(0, 7)),
    ]),
  ]
    .sort()
    .reverse();
  const filtered = items.filter(
    (e) => e.Amount && (!period || e.Date.startsWith(period)),
  );
  const total = sum(filtered);
  const parts = Object.keys(categories)
    .map((kind) => ({
      kind,
      amount: sum(filtered.filter((e) => e.Kind === kind)),
    }))
    .filter((p) => p.amount);
  return (
    <section className="spending">
      <div className="row">
        <strong>Расходы</strong>
        <select
          aria-label="Период расходов"
          value={period}
          onChange={(e) => choose(e.target.value)}
        >
          {dates.map((d) => (
            <option value={d} key={d}>
              {new Date(d + "-01T12:00:00").toLocaleDateString("ru", {
                month: "long",
                year: "numeric",
              })}
            </option>
          ))}
          <option value="">Всё время</option>
        </select>
      </div>
      <h2>{money(total)}</h2>
      {total ? (
        <>
          <div className="bar">
            {parts.map((p) => (
              <i
                key={p.kind}
                className={p.kind}
                style={{ width: (p.amount / total) * 100 + "%" }}
              />
            ))}
          </div>
          <div className="legend">
            {parts.map((p) => (
              <span key={p.kind}>
                <i className={p.kind} />
                {categories[p.kind]} · {money(p.amount)}
              </span>
            ))}
          </div>
        </>
      ) : (
        <p>За этот период расходов пока нет</p>
      )}
    </section>
  );
}
export function Overview({ items, open }) {
  const planned = plans(items);
  const [all, expand] = useState(false);
  return (
    <div className="overview">
      <Spending items={items} />
      <section className="upcoming">
        <div className="row">
          <strong>
            <Bell /> Ближайшие ТО
          </strong>
          {planned.length > 2 && (
            <button onClick={() => expand(!all)}>
              {all ? "Свернуть" : "Все (" + planned.length + ")"}
            </button>
          )}
        </div>
        {!planned.length ? (
          <p>
            Откройте автомобиль и добавьте напоминание в разделе «Журнал». Срок
            можно задать по дате или пробегу.
          </p>
        ) : (
          planned.slice(0, all ? undefined : 2).map((e) => (
            <button key={e.ID} onClick={() => open(e.VehicleID)}>
              <div>
                <b>{e.Title}</b>
                <small>{e.Vehicle}</small>
                <Target item={e} />
              </div>
              <ChevronRight />
            </button>
          ))
        )}
      </section>
    </div>
  );
}

function EntryForm({ initial, vehicle, cancel, persist, busy }) {
  const [kind, select] = useState(initial.Kind);
  const planned = kind === "plan";
  const [volume, setVolume] = useState(
    initial.Milliliters ? initial.Milliliters / 1000 : "",
  );
  const [amount, setAmount] = useState(
    initial.Amount != null ? initial.Amount / 100 : "",
  );
  const [full, setFull] = useState(initial.FullTank || false);
  const fuel = kind === "fuel";
  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    persist({
      ...initial,
      Kind: kind,
      Milliliters:
        fuel && volume !== "" ? Math.round(Number(volume) * 1000) : null,
      FullTank: fuel && full,
      Title: values.Title.trim(),
      Amount: planned ? 0 : Math.round(Number(values.Amount) * 100),
      Date: values.Date || "",
      Mileage: values.Mileage === "" ? null : Number(values.Mileage),
    });
  }
  return (
    <form onSubmit={submit} className="entry">
      <h3>
        {initial.complete
          ? "Выполненное ТО"
          : planned
            ? "Напоминание о ТО"
            : initial.ID
              ? "Изменить запись"
              : "Новая запись"}
      </h3>
      {!planned && (
        <label>
          Категория
          <select value={kind} onChange={(e) => select(e.target.value)}>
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
      <label>
        Название
        <input
          name="Title"
          maxLength={120}
          required
          defaultValue={initial.Title}
          placeholder={
            kind === "fuel" ? "Например, АИ-95" : "Например, замена масла"
          }
        />
      </label>
      <div className="fields">
        <label>
          {planned ? "Дата ТО" : "Дата"}
          <input
            type="date"
            name="Date"
            min="1886-01-01"
            max={planned ? undefined : today()}
            required={!planned}
            defaultValue={initial.Date ?? (planned ? "" : today())}
          />
        </label>
        <label>
          {planned ? "Пробег следующего ТО, км" : "Пробег, км"}
          <input
            name="Mileage"
            required={fuel && full}
            type="number"
            min="0"
            max="999999999"
            defaultValue={initial.Mileage ?? ""}
            placeholder={String(vehicle.Mileage)}
          />
        </label>
      </div>
      {planned ? (
        <p>
          Укажите хотя бы один срок. Если заданы оба, напомним при достижении
          первого. Пробег берётся из карточки автомобиля.
        </p>
      ) : (
        <>
          <label>
            Сумма, ₽
            <input
              name="Amount"
              required
              type="number"
              step="0.01"
              min="0"
              max="999999999.99"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0,00"
            />
          </label>
          {fuel && (
            <div className="fuel-input">
              <div className="fields">
                <label>
                  Объём, л
                  <input
                    name="Liters"
                    type="number"
                    step="0.001"
                    min="0.001"
                    max="9999.999"
                    required={full}
                    placeholder="40,00"
                    value={volume}
                    onChange={(e) => setVolume(e.target.value)}
                  />
                </label>
                <label>
                  Цена за литр
                  <output>
                    {Number(volume) > 0 && amount !== ""
                      ? money((amount * 100) / volume)
                      : "—"}
                  </output>
                </label>
              </div>
              <label className="tank">
                <input
                  type="checkbox"
                  checked={full}
                  onChange={(e) => setFull(e.target.checked)}
                />
                Заправил до полного бака
              </label>
              <p>
                Для расчёта расхода отмечайте полные баки с пробегом и
                записывайте литры всех дозаправок.
              </p>
            </div>
          )}
          <p>
            Пробег в журнале сохраняется отдельно. Текущий пробег меняется в
            карточке автомобиля.
          </p>
        </>
      )}
      <div className="row">
        <button type="button" disabled={busy} onClick={cancel}>
          Отмена
        </button>
        <button className="primary" disabled={busy}>
          {planned ? "Сохранить напоминание" : "Сохранить запись"}
        </button>
      </div>
    </form>
  );
}

export default function Journal({ vehicle, items, refresh, action }) {
  const [editing, edit] = useState(
      action === "plan"
        ? { Kind: "plan" }
        : action === "expense"
          ? { Kind: "fuel", Mileage: vehicle.Mileage }
          : null,
    ),
    [removing, remove] = useState(null),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [filter, setFilter] = useState("");
  const entries = items.filter((e) => e.VehicleID === vehicle.ID);
  const recorded = entries.filter((e) => e.Kind !== "plan");
  const shown = recorded.filter((e) => !filter || e.Kind === filter);
  async function persist(entry, deleting = false) {
    wait(true);
    fail("");
    try {
      await api(
        "cars/" + vehicle.ID + "/journal" + (entry.ID ? "/" + entry.ID : ""),
        deleting ? "DELETE" : entry.ID ? "PUT" : "POST",
        JSON.stringify(entry),
      );
      edit(null);
      remove(null);
      setFilter("");
      await refresh();
      if (action) location.replace("#car/" + vehicle.ID + "/journal");
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  function start(item) {
    fail("");
    remove(null);
    edit(item);
  }
  function line(e) {
    const Icon = icons[e.Kind];
    return (
      <div key={e.ID} className="journal-line">
        <div className="entry-title">
          <Icon />
          <div>
            <b>{e.Title}</b>
            {e.Kind === "plan" ? (
              <Target item={e} />
            ) : (
              <small>
                {categories[e.Kind]} · {date(e.Date)}
                {e.Mileage != null ? " · " + km(e.Mileage) : ""}
                {e.Milliliters && (
                  <>
                    <br />
                    {(e.Milliliters / 1000).toLocaleString("ru")} л ·{" "}
                    {money((e.Amount * 1000) / e.Milliliters)}/л
                    {e.FullTank ? " · Полный бак" : ""}
                  </>
                )}
              </small>
            )}
          </div>
        </div>
        <div className="actions">
          {removing === e.ID ? (
            <>
              <button disabled={busy} onClick={() => remove(null)}>
                Отмена
              </button>
              <button
                className="danger"
                disabled={busy}
                onClick={() => persist(e, true)}
              >
                Подтвердить удаление
              </button>
            </>
          ) : (
            <>
              {e.Kind === "plan" ? (
                <button
                  className="complete"
                  onClick={() =>
                    start({
                      ...e,
                      Kind: "service",
                      Date: today(),
                      Mileage: vehicle.Mileage,
                      complete: true,
                    })
                  }
                >
                  <Check />
                  Выполнено
                </button>
              ) : (
                <b>{money(e.Amount)}</b>
              )}
              <button
                aria-label={"Изменить: " + e.Title}
                onClick={() => start(e)}
              >
                <Pencil />
              </button>
              <button
                aria-label={"Удалить: " + e.Title}
                onClick={() => remove(e.ID)}
              >
                <Trash2 />
              </button>
            </>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="journal">
      {editing ? (
        <EntryForm
          initial={editing}
          vehicle={vehicle}
          cancel={() =>
            action
              ? location.replace("#car/" + vehicle.ID + "/journal")
              : start(null)
          }
          busy={busy}
          persist={persist}
        />
      ) : (
        <>
          <div className="tools">
            <button
              className="primary"
              onClick={() =>
                start({ Kind: "service", Mileage: vehicle.Mileage })
              }
            >
              <Plus />
              Добавить запись
            </button>
            <button onClick={() => start({ Kind: "plan" })}>
              <Bell />
              Напомнить о ТО
            </button>
          </div>
          {plans(entries).map(line)}
          <div className="row summary">
            <strong>Всего · {money(sum(shown))}</strong>
            <select
              aria-label="Фильтр журнала"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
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
          </div>
          {shown.length ? (
            shown.map(line)
          ) : (
            <p>Здесь появятся записи о ТО, ремонте и заправках.</p>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export { categories, icons, money, date, sum, month, plans, Target, priority };
