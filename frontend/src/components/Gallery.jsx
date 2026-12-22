import React, { useState, useEffect } from "react";
import { Images } from "lucide-react";
import api from "../api";
export default function Gallery({ vehicle }) {
  const path = "cars/" + vehicle.ID + "/gallery";
  const [photos, set] = useState([]),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [selected, select] = useState(null);
  async function load() {
    set(await api(path));
  }
  useEffect(() => {
    load().catch((e) => fail(e.message));
  }, [path]);
  async function change(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (selected && !confirm("Удалить выбранное фото из галереи?")) return;
    wait(true);
    fail("");
    try {
      if (selected) {
        await api(path + "/" + selected, "DELETE");
        select(null);
      } else {
        await api(path, "POST", new FormData(form));
        form.reset();
      }
      await load();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const url = (id) => "/api/" + path + "/" + id;
  return (
    <section className="surface album">
      <h3>
        <Images size={19} /> Галерея · {photos.length}
      </h3>
      {selected ? (
        <>
          <img
            className="large-photo"
            src={url(selected)}
            alt="Выбранное фото"
          />
          <div className="row">
            <button disabled={busy} onClick={() => select(null)}>
              Закрыть фото
            </button>
            <button className="danger" disabled={busy} onClick={change}>
              Удалить фото
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={change}>
          <label>
            Дополнительное фото · JPEG или PNG до 5 МиБ
            <input
              name="photo"
              type="file"
              required
              accept="image/jpeg,image/png"
            />
          </label>
          <button disabled={busy}>Добавить фото</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="thumbs">
        {photos.map((id, i) => (
          <button disabled={busy} key={id} onClick={() => select(id)}>
            <img loading="lazy" src={url(id)} alt={"Фото " + (i + 1)} />
          </button>
        ))}
      </div>
    </section>
  );
}
