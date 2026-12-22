import React, { useState, useEffect } from "react";
import { ArrowLeft, Camera, Trash2, Pencil } from "lucide-react";
import Gallery from "./Gallery";
import Photo from "./Photo";
import Journal from "./Journal";
import Statistics from "./Statistics";
import api from "../api";

const fields = {
  Brand: "Марка",
  Model: "Модель",
  Year: "Год выпуска",
  Plate: "Госномер",
  VIN: "VIN",
  Mileage: "Пробег, км",
  Color: "Цвет",
  BodyType: "Кузов",
  Fuel: "Топливо",
  Power: "Мощность, л. с.",
};
const numbers = ["Year", "Mileage", "Power"];
export default function Details({
  vehicle,
  close,
  done,
  items,
  refresh,
  journal,
  stats,
  action,
}) {
  const [vin, setVin] = useState(vehicle.VIN || "");
  const [preview, setPreview] = useState("");
  const vinError = /[^A-HJ-NPR-Z0-9]/.test(vin)
    ? "Только латиница и цифры, без I, O и Q"
    : vin.length !== 17
      ? "Нужно 17 символов"
      : "";
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const [isEditing, setEditing] = useState(!vehicle.ID),
    [message, setMessage] = useState(""),
    [isBusy, setBusy] = useState(false),
    [isDeleting, setDeleting] = useState(false);
  const path = "#car/" + vehicle.ID;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (isDeleting) {
        await api(
          "cars/" + vehicle.ID + "?version=" + vehicle.Version,
          "DELETE",
        );
        done("Автомобиль удалён");
        return;
      }
      const data = new FormData(e.target),
        car = { Version: vehicle.Version };
      for (const k in fields)
        car[k] = numbers.includes(k)
          ? data.get(k) === ""
            ? null
            : Number(data.get(k))
          : data.get(k);
      const body = new FormData();
      body.append("data", JSON.stringify(car));
      if (data.get("photo").name) body.append("photo", data.get("photo"));
      await api(
        vehicle.ID ? "cars/" + vehicle.ID : "cars",
        vehicle.ID ? "PUT" : "POST",
        body,
      );
      done(vehicle.ID ? "Изменения сохранены" : "Автомобиль добавлен");
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="vehicle-page">
      <button className="back" onClick={close}>
        <ArrowLeft />В гараж
      </button>
      <div className="row">
        <h2>
          {isDeleting
            ? "Удалить автомобиль?"
            : isEditing
              ? vehicle.ID
                ? "Редактирование"
                : "Новый автомобиль"
              : vehicle.Brand + " " + vehicle.Model}
        </h2>
        {isEditing && vehicle.ID && (
          <button
            onClick={() => {
              setEditing(false);
              setMessage("");
              setVin(vehicle.VIN);
              setPreview("");
            }}
          >
            Отмена
          </button>
        )}
      </div>
      {!isEditing && !isDeleting && (
        <nav className="tabs">
          <button
            aria-pressed={!journal && !stats}
            onClick={() => (location.hash = path)}
          >
            Автомобиль
          </button>
          <button
            aria-pressed={journal}
            onClick={() => (location.hash = path + "/journal")}
          >
            Журнал
          </button>
          <button
            aria-pressed={stats}
            onClick={() => (location.hash = path + "/stats")}
          >
            Статистика
          </button>
        </nav>
      )}
      {isDeleting ? (
        <div className="surface confirmation">
          <p>
            {vehicle.Brand} {vehicle.Model} · {vehicle.Plate} исчезнет из
            гаража. Восстановить запись через приложение нельзя.
          </p>
          <div className="row">
            <button onClick={() => setDeleting(false)}>Отмена</button>
            <button className="primary" disabled={isBusy} onClick={submit}>
              Удалить
            </button>
          </div>
        </div>
      ) : isEditing ? (
        <form className="surface vehicle-editor" onSubmit={submit}>
          <div className="fields">
            {Object.entries(fields).map(([k, name], i) =>
              k === "VIN" ? (
                <label className="vin" key={k}>
                  <span className="row">
                    VIN *<span>{vin.length} / 17</span>
                  </span>
                  <input
                    name="VIN"
                    required
                    value={vin}
                    autoComplete="off"
                    placeholder="Например, WBSJF0C05PBL12345"
                    onChange={(e) =>
                      setVin(
                        e.target.value
                          .replace(/\s/g, "")
                          .replace(/[a-z]/g, (c) => c.toUpperCase()),
                      )
                    }
                    aria-invalid={Boolean(vin && vinError)}
                    aria-describedby="vin-help"
                  />
                  <span id="vin-help">
                    {vin
                      ? vinError || "Формат верный"
                      : "17 символов без I, O и Q"}
                  </span>
                </label>
              ) : (
                <label key={k}>
                  {name}
                  {i < 6 ? " *" : ""}
                  <input
                    name={k}
                    defaultValue={vehicle[k] ?? ""}
                    required={i < 6}
                    type={numbers.includes(k) ? "number" : "text"}
                    min={k === "Year" ? 1886 : 0}
                    max={k === "Year" ? new Date().getFullYear() : undefined}
                    step={k === "Power" ? "any" : 1}
                    maxLength={120}
                  />
                </label>
              ),
            )}
          </div>
          <label className="upload">
            {preview ? (
              <img src={preview} alt="Предпросмотр" />
            ) : (
              vehicle.Photo && <Photo vehicle={vehicle} />
            )}
            <Camera /> {vehicle.Photo ? "Заменить фото" : "Фотография"} · JPEG
            или PNG до 5 МиБ
            <input
              type="file"
              name="photo"
              accept="image/jpeg,image/png"
              onChange={(e) => {
                const file = e.target.files[0];
                setMessage("");
                setPreview("");
                if (!file) return;
                if (
                  file.size > 5 * 1024 * 1024 ||
                  !["image/jpeg", "image/png"].includes(file.type)
                ) {
                  setMessage("Выберите JPEG или PNG до 5 МиБ");
                  e.target.value = "";
                  return;
                }
                setPreview(URL.createObjectURL(file));
              }}
            />
          </label>
          <button disabled={isBusy || Boolean(vinError)} className="primary">
            {isBusy ? "Сохранение…" : "Сохранить"}
          </button>
        </form>
      ) : stats ? (
        <Statistics
          vehicle={vehicle}
          items={items}
          update={() => {
            setEditing(true);
            window.scrollTo(0, 0);
          }}
        />
      ) : journal ? (
        <div className="surface journal-page">
          <Journal
            key={action || "list"}
            action={action}
            vehicle={vehicle}
            items={items}
            refresh={refresh}
          />
        </div>
      ) : (
        <>
          <div className="specs">
            <section className="surface photo-panel">
              <Photo vehicle={vehicle} />
              <div className="row">
                <b>{vehicle.Plate}</b>
                <strong>{vehicle.Mileage.toLocaleString("ru")} км</strong>
              </div>
            </section>
            <section className="surface">
              <h3>Характеристики</h3>
              <dl>
                {Object.entries(fields)
                  .filter(
                    ([k]) =>
                      !["Brand", "Model", "Plate", "Mileage"].includes(k),
                  )
                  .map(([k, name]) => (
                    <div key={k}>
                      <dt>{name}</dt>
                      <dd>
                        {k === "Mileage"
                          ? vehicle[k].toLocaleString("ru")
                          : vehicle[k] || "—"}
                      </dd>
                    </div>
                  ))}
              </dl>
            </section>
          </div>
          <p>Обновлено {new Date(vehicle.UpdatedAt).toLocaleString("ru")}</p>
          <div className="row">
            <button className="danger" onClick={() => setDeleting(true)}>
              <Trash2 />
              Удалить
            </button>
            <button
              className="primary"
              onClick={() => {
                setEditing(true);
                window.scrollTo(0, 0);
              }}
            >
              <Pencil />
              Изменить
            </button>
          </div>
          <Gallery vehicle={vehicle} />
        </>
      )}
      {message && <p role="alert">{message}</p>}
    </article>
  );
}
