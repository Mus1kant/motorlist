import React, { useState } from "react";
import { FileText, Plus, ChevronRight } from "lucide-react";
import { useVehicles } from "./Sections";
import { date } from "./Journal";
import api from "../api";

const license = "Водительское удостоверение";
function left(d) {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Moscow",
  }).format(new Date());
  return (Date.parse(d.Expires) - Date.parse(today)) / 86400000;
}
function Status({ doc }) {
  const n = left(doc);
  return (
    <span
      className={
        "deadline " +
        (n <= 1 ? "urgent" : n <= 7 ? "week" : n <= 30 ? "month" : "valid")
      }
    >
      {n < 0
        ? "Просрочен"
        : n === 0
          ? "Истекает сегодня"
          : n === 1
            ? "Истекает завтра"
            : n <= 30
              ? "Осталось " + n + " дн."
              : "Действует"}
    </span>
  );
}
export function Warnings({ docs }) {
  const alerts = docs.filter((d) => left(d) <= 30);
  if (!alerts.length) return null;
  return (
    <a className="surface doc-alert" href="#documents">
      <FileText />
      <div>
        <strong>Проверьте документы · {alerts.length}</strong>
        <div>
          {alerts[0].Kind} · {date(alerts[0].Expires)}
        </div>
      </div>
      <Status doc={alerts[0]} />
      <ChevronRight />
    </a>
  );
}
export function Documents({ docs, refresh }) {
  const { vehicles, error } = useVehicles();
  const [draft, edit] = useState(null),
    [problem, fail] = useState(""),
    [busy, set] = useState(false);
  function start(d) {
    fail("");
    edit(d);
  }
  async function save(remove) {
    set(true);
    fail("");
    try {
      await api(
        "documents" + (draft.ID ? "/" + draft.ID : ""),
        remove ? "DELETE" : draft.ID ? "PUT" : "POST",
        JSON.stringify(draft),
      );
      await refresh();
      edit(null);
    } catch (e) {
      fail(e.message);
    } finally {
      set(false);
    }
  }
  return (
    <>
      <div className="row heading">
        <h1>Документы</h1>
        {!draft && (
          <button
            className="primary"
            onClick={() =>
              start({
                Kind: vehicles?.length ? "ОСАГО" : license,
                VehicleID: vehicles?.[0]?.ID || null,
              })
            }
          >
            <Plus />
            Добавить документ
          </button>
        )}
      </div>
      <p>
        В гараже появятся предупреждения за 30, 7 и 1 день до окончания срока.
        Просроченные документы останутся в списке.
      </p>
      {error && <p role="alert">{error}</p>}
      {draft && (
        <form
          className="surface settings"
          onSubmit={(e) => {
            e.preventDefault();
            save(false);
          }}
        >
          <h3>{draft.ID ? "Изменить документ" : "Новый документ"}</h3>
          <div className="fields">
            <label>
              Документ
              <select
                name="Kind"
                value={draft.Kind}
                onChange={(e) =>
                  edit({
                    ...draft,
                    Kind: e.target.value,
                    VehicleID:
                      e.target.value === license
                        ? null
                        : draft.VehicleID || vehicles?.[0]?.ID,
                  })
                }
              >
                {["ОСАГО", "КАСКО", "Техосмотр", license].map((k) => (
                  <option key={k} disabled={k !== license && !vehicles?.length}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            {draft.Kind !== license && (
              <label>
                Автомобиль
                <select
                  required
                  value={draft.VehicleID || ""}
                  onChange={(e) =>
                    edit({ ...draft, VehicleID: Number(e.target.value) })
                  }
                >
                  {vehicles?.map((v) => (
                    <option key={v.ID} value={v.ID}>
                      {v.Brand} {v.Model} · {v.Plate}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Серия и номер
              <input
                required
                name="Number"
                maxLength={64}
                value={draft.Number || ""}
                onChange={(e) => edit({ ...draft, Number: e.target.value })}
              />
            </label>
            <label>
              Действует до
              <input
                required
                type="date"
                name="Expires"
                min="1900-01-01"
                max="9999-12-31"
                value={draft.Expires || ""}
                onChange={(e) => edit({ ...draft, Expires: e.target.value })}
              />
            </label>
          </div>
          {problem && <p role="alert">{problem}</p>}
          <div className="row">
            <button disabled={busy} type="button" onClick={() => start(null)}>
              Отмена
            </button>
            {draft.ID && (
              <button
                className="danger"
                type="button"
                disabled={busy}
                onClick={() => {
                  if (confirm("Удалить документ?")) save(true);
                }}
              >
                Удалить документ
              </button>
            )}
            <button disabled={busy} className="primary">
              Сохранить документ
            </button>
          </div>
        </form>
      )}
      {!draft && (
        <section className="surface">
          {!docs.length && (
            <p>
              Здесь можно хранить номера и сроки действия полисов, техосмотра и
              водительского удостоверения.
            </p>
          )}
          {docs.map((d) => {
            const v = vehicles?.find((v) => v.ID === d.VehicleID);
            return (
              <button className="doc-line" key={d.ID} onClick={() => start(d)}>
                <FileText />
                <div>
                  <strong>{d.Kind}</strong>
                  <small>
                    {d.Number}
                    {v ? " · " + v.Brand + " " + v.Model + " · " + v.Plate : ""}
                  </small>
                </div>
                <span>до {date(d.Expires)}</span>
                <Status doc={d} />
                <ChevronRight />
              </button>
            );
          })}
        </section>
      )}
    </>
  );
}
