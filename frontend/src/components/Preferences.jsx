import React, { useState } from "react";
import { Download } from "lucide-react";
import api from "../api";
import { categories, date, sum } from "./Journal";

export function Export({ rows }) {
  const [busy, set] = useState(false),
    [error, fail] = useState("");
  async function download() {
    set(true);
    fail("");
    try {
      const { default: write } = await import("write-excel-file/browser");
      const header = [
        "Дата",
        "Автомобиль",
        "Категория",
        "Название",
        "Пробег, км",
        "Объём, л",
        "Сумма, ₽",
      ].map((value) => ({
        value,
        fontWeight: "bold",
        backgroundColor: "#232832",
        color: "#FFFFFF",
      }));
      const data = rows.map((r) => [
        date(r.Date),
        r.Vehicle,
        categories[r.Kind],
        r.Title,
        r.Mileage,
        r.Milliliters ? r.Milliliters / 1000 : null,
        { value: r.Amount / 100, format: "#,##0.00" },
      ]);
      const total = [
        "Итого",
        null,
        null,
        null,
        null,
        null,
        { value: sum(rows) / 100, fontWeight: "bold", format: "#,##0.00" },
      ];
      await write([header, ...data, total], {
        columns: [16, 36, 19, 40, 16, 14, 18].map((width) => ({ width })),
      }).toFile("Моторлист-расходы.xlsx");
    } catch {
      fail("Ошибка создания Excel. Повторите выгрузку.");
    } finally {
      set(false);
    }
  }
  return (
    <>
      <button disabled={busy} onClick={download}>
        <Download size={17} /> {busy ? "Подготовка…" : "Скачать Excel"}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
export function Preferences({ user, saved }) {
  const [notice, show] = useState(""),
    [error, fail] = useState(""),
    [busy, set] = useState(false);
  async function save(e) {
    e.preventDefault();
    const form = e.currentTarget,
      data = new FormData(form);
    set(true);
    show("");
    fail("");
    try {
      if (data.has("Current")) {
        const { Current, Next, Repeat } = Object.fromEntries(data);
        if (Next !== Repeat) throw Error("Пароли не совпадают");
        await api("password", "PUT", JSON.stringify({ Current, Next }));
        form.reset();
        show("Пароль изменён. Остальные сеансы завершены.");
      } else {
        if (!data.get("photo").name) data.delete("photo");
        if (data.has("photo") && data.has("remove"))
          throw Error(
            "Снимите отметку удаления аватара, чтобы загрузить новый.",
          );
        saved(await api("profile", "PUT", data));
        show("Профиль обновлён");
      }
    } catch (e) {
      fail(e.message);
    } finally {
      set(false);
    }
  }
  return (
    <>
      <form className="settings" key={user.revision} onSubmit={save}>
        <label>
          Имя
          <input name="Name" maxLength="60" defaultValue={user.Name} />
        </label>
        <label>
          Аватар · JPEG или PNG до 5 МиБ
          <input type="file" name="photo" accept="image/png,image/jpeg" />
        </label>
        {user.Avatar && (
          <label className="inline">
            <input name="remove" type="checkbox" value="true" />
            Убрать аватар
          </label>
        )}
        <label>
          Тема
          <select name="Dark" defaultValue={String(user.Dark)}>
            <option value="false">Светлая</option>
            <option value="true">Тёмная</option>
          </select>
        </label>
        <button className="primary" disabled={busy}>
          Сохранить профиль
        </button>
      </form>
      <details className="security">
        <summary>Изменить пароль</summary>
        <form className="settings" onSubmit={save}>
          <label>
            Текущий пароль
            <input
              name="Current"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            Новый пароль
            <input
              name="Next"
              type="password"
              autoComplete="new-password"
              minLength="12"
              required
            />
          </label>
          <label>
            Повторите пароль
            <input
              name="Repeat"
              type="password"
              autoComplete="new-password"
              required
            />
          </label>
          <small>
            От 12 символов до 72 байт. На других устройствах потребуется войти
            заново.
          </small>
          <button className="primary" disabled={busy}>
            Сохранить пароль
          </button>
        </form>
      </details>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
