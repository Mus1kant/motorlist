import React, { useState, useEffect, useRef } from "react";
import { X, Camera, Trash2, Pencil } from "lucide-react";
import Photo from "./Photo";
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
export default function Details({ vehicle, close, done }) {
  const [isEditing, setEditing] = useState(!vehicle.ID),
    [message, setMessage] = useState(""),
    [isBusy, setBusy] = useState(false),
    [isDeleting, setDeleting] = useState(false);
  const dialogRef = useRef(null);
  useEffect(() => {
    const modal = dialogRef.current;
    modal.showModal();
    return () => modal.close();
  }, []);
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
    <dialog ref={dialogRef} onCancel={close}>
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
        <button onClick={close} aria-label="Закрыть">
          <X />
        </button>
      </div>
      {isDeleting ? (
        <>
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
        </>
      ) : isEditing ? (
        <form onSubmit={submit}>
          <div className="fields">
            {Object.entries(fields).map(([k, name], i) => (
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
                  maxLength={k === "VIN" ? 17 : 120}
                />
              </label>
            ))}
          </div>
          <label>
            <Camera /> {vehicle.Photo ? "Заменить фото" : "Фотография"} · JPEG
            или PNG до 5 МиБ
            <input type="file" name="photo" accept="image/jpeg,image/png" />
          </label>
          <button disabled={isBusy} className="primary">
            {isBusy ? "Сохранение…" : "Сохранить"}
          </button>
        </form>
      ) : (
        <>
          <Photo vehicle={vehicle} />
          <dl>
            {Object.entries(fields).map(([k, name]) => (
              <div key={k}>
                <dt>{name}</dt>
                <dd>{vehicle[k] ?? "—"}</dd>
              </div>
            ))}
          </dl>
          <p>Обновлено {new Date(vehicle.UpdatedAt).toLocaleString("ru")}</p>
          <div className="row">
            <button className="danger" onClick={() => setDeleting(true)}>
              <Trash2 />
              Удалить
            </button>
            <button className="primary" onClick={() => setEditing(true)}>
              <Pencil />
              Изменить
            </button>
          </div>
        </>
      )}
      {message && <p role="alert">{message}</p>}
    </dialog>
  );
}
