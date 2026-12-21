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
import { Overview } from "./Journal";
import api from "../api";

export default function Garage({ user, exit }) {
  const [sort, setSort] = useState("recent");
  const [items, setItems] = useState([]);
  const [journalError, setJournalError] = useState("");
  const [showJournal, setShowJournal] = useState(false);
  async function refresh() {
    try {
      const records = await api("journal");
      setItems(records);
      setJournalError("");
    } catch (e) {
      setJournalError(e.message);
    }
  }
  async function openVehicle(id, journal = false) {
    try {
      const v = await api("cars/" + id);
      setShowJournal(journal);
      setCurrent(v);
    } catch (e) {
      setMessage(e.message);
    }
  }
  const [search, setSearch] = useState(""),
    [page, setPage] = useState(1),
    [data, setData] = useState(null),
    [current, setCurrent] = useState(null),
    [version, setVersion] = useState(0),
    [message, setMessage] = useState(""),
    [notice, setNotice] = useState("");
  useEffect(() => {
    refresh();
  }, [version]);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(
      () =>
        api(
          "cars?q=" +
            encodeURIComponent(search) +
            "&page=" +
            page +
            "&sort=" +
            sort,
        )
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
  }, [search, page, version, sort]);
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
          <button
            className="primary"
            onClick={() => {
              setShowJournal(false);
              setCurrent({});
            }}
          >
            <Plus />
            Добавить авто
          </button>
        </div>
        {message && <p role="alert">{message}</p>}
        {notice && <p role="status">{notice}</p>}
        {journalError ? (
          <p role="alert">
            {journalError} <button onClick={refresh}>Повторить</button>
          </p>
        ) : (
          !!data?.total && (
            <Overview items={items} open={(id) => openVehicle(id, true)} />
          )
        )}
        {!!data?.total && (
          <div className="toolbar">
            <div className="input">
              <Search />
              <input
                type="search"
                placeholder="Марка, модель, VIN или госномер"
                value={search}
                onChange={(e) => change(e.target.value)}
              />
            </div>
            <select
              aria-label="Сортировка"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
            >
              <option value="recent">Сначала изменённые</option>
              <option value="brand">По марке А–Я</option>
              <option value="year">Сначала новые</option>
              <option value="mileage">Сначала больший пробег</option>
            </select>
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
                onClick={() => openVehicle(v.ID)}
              >
                <Photo vehicle={v} />
                <section>
                  <h3>
                    {v.Brand} {v.Model}
                  </h3>
                  <p>
                    {v.Year} г. <Gauge /> {v.Mileage.toLocaleString("ru")} км
                  </p>
                  <div className="row">
                    <b>{v.Plate}</b>
                    <ChevronRight />
                  </div>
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
          items={items}
          refresh={refresh}
          showJournal={showJournal}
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
