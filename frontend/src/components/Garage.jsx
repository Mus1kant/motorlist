import React, { useState, useEffect } from "react";
import {
  LogOut,
  Plus,
  Search,
  CarFront,
  Gauge,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import Logo from "./Logo";
import Photo from "./Photo";
import Details from "./Details";
import api from "../api";

export default function Garage({ user, exit }) {
  const [search, setSearch] = useState(""),
    [page, setPage] = useState(1),
    [data, setData] = useState(null),
    [current, setCurrent] = useState(null),
    [version, setVersion] = useState(0),
    [message, setMessage] = useState(""),
    [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    const timer = setTimeout(
      () =>
        api("cars?q=" + encodeURIComponent(search) + "&page=" + page)
          .then((x) => {
            if (active) {
              setData(x);
              setMessage("");
            }
          })
          .catch((e) => active && setMessage(e.message)),
      160,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, page, version]);
  useEffect(() => {
    const t = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(t);
  }, [notice, version]);
  function change(x) {
    setSearch(x);
    setPage(1);
  }
  return (
    <>
      <header>
        <div className="row wrap">
          <Logo />
          <div className="account">
            {user.Email}
            <button
              aria-label="Выйти"
              title="Выйти"
              onClick={() =>
                api("logout", "POST")
                  .then(exit)
                  .catch((e) => setMessage(e.message))
              }
            >
              <LogOut />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="row">
          <h1>
            Мой гараж <small>{data?.total}</small>
          </h1>
          <button className="primary" onClick={() => setCurrent({})}>
            <Plus />
            Добавить авто
          </button>
        </div>
        {message && <p role="alert">{message}</p>}
        {notice && <p role="status">{notice}</p>}
        {!!data?.total && (
          <div className="input">
            <Search />
            <input
              type="search"
              placeholder="Марка, модель, VIN или госномер"
              value={search}
              onChange={(e) => change(e.target.value)}
            />
          </div>
        )}
        {!data ? (
          <p>Загрузка…</p>
        ) : !data.count ? (
          <div className="empty">
            <CarFront size={64} />
            <h2>{data.total ? "Ничего не найдено" : "В гараже пока пусто"}</h2>
            {data.total ? (
              <button onClick={() => change("")}>Сбросить поиск</button>
            ) : (
              <p>
                Добавьте первый автомобиль, чтобы сохранить его данные и фото.
              </p>
            )}
          </div>
        ) : (
          <div className="cards">
            {data.items.map((v) => (
              <button
                className="card"
                key={v.ID}
                onClick={() =>
                  api("cars/" + v.ID)
                    .then(setCurrent)
                    .catch((e) => setMessage(e.message))
                }
              >
                <Photo vehicle={v} />
                <section>
                  <h3>
                    {v.Brand} {v.Model}
                  </h3>
                  <p>
                    {v.Year} г. <Gauge /> {v.Mileage.toLocaleString("ru")} км
                  </p>
                  <b>{v.Plate}</b>
                </section>
              </button>
            ))}
          </div>
        )}
        {data?.count > 20 && (
          <footer>
            <button
              disabled={data.page === 1}
              onClick={() => setPage(data.page - 1)}
            >
              <ChevronLeft />
            </button>
            {data.page} из {Math.ceil(data.count / 20)}
            <button
              disabled={data.page * 20 >= data.count}
              onClick={() => setPage(data.page + 1)}
            >
              <ChevronRight />
            </button>
          </footer>
        )}
      </main>
      {current && (
        <Details
          vehicle={current}
          close={() => setCurrent(null)}
          done={(m) => {
            setCurrent(null);
            change("");
            setVersion(version + 1);
            setNotice(m);
          }}
        />
      )}
    </>
  );
}
