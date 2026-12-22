import React, { useState, useEffect } from "react";
import {
  Plus,
  Search,
  CarFront,
  Gauge,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Documents, Warnings } from "./Documents";
import Navigation from "./Navigation";
import { Activity, Profile, Sort } from "./Sections";
import Photo from "./Photo";
import Details from "./Details";
import { Overview } from "./Journal";
import api from "../api";

export default function Garage({ user: account, exit }) {
  const [settings, saveSettings] = useState(null),
    [docs, setDocs] = useState([]),
    [docError, docFail] = useState("");
  const user = { ...account, ...settings };
  function updateProfile(p) {
    saveSettings({ ...p, revision: Date.now() });
  }
  useEffect(() => {
    api("profile")
      .then(updateProfile)
      .catch((e) => setMessage(e.message));
  }, []);
  async function loadDocs() {
    try {
      setDocs(await api("documents"));
      docFail("");
    } catch (e) {
      docFail(e.message);
    }
  }
  const preference = "motorlist.sort." + user.Email;
  const [sort, setSort] = useState(
    () => localStorage.getItem(preference) || "recent",
  );
  function changeSort(next) {
    setSort(next);
    setPage(1);
    localStorage.setItem(preference, next);
  }
  const [route, navigate] = useState(location.hash);
  const [, part, rawID, view, action] =
    route.match(
      /^#(car|expenses|service|documents|profile|garage)(?:\/(new|[0-9]+)(?:\/(journal|stats)(?:\/(plan|expense))?)?)?$/,
    ) || [];
  const section = part === "car" || !part ? "garage" : part;
  const inCar = part === "car" && rawID;
  const back = () => {
    location.hash = "#garage";
  };
  useEffect(() => {
    function changed() {
      navigate(location.hash);
      window.scrollTo(0, 0);
      setMessage("");
    }
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  useEffect(() => {
    let active = true;
    if (inCar && rawID !== "new")
      api("cars/" + rawID)
        .then((v) => {
          if (active) setCurrent(v);
        })
        .catch((e) => {
          if (active) setMessage(e.message);
        });
    return () => {
      active = false;
    };
  }, [rawID, part]);
  useEffect(() => {
    loadDocs();
    // Re-evaluate deadlines locally without extending the server session.
    const t = setInterval(() => setDocs((current) => [...current]), 60000);
    return () => clearInterval(t);
  }, [part]);
  function logout() {
    api("logout", "POST")
      .then(() => {
        location.hash = "garage";
        exit();
      })
      .catch((e) => setMessage(e.message));
  }

  const [items, setItems] = useState([]);
  const [journalError, setJournalError] = useState("");

  async function refresh() {
    try {
      const records = await api("journal");
      setItems(records);
      setJournalError("");
    } catch (e) {
      setJournalError(e.message);
    }
  }
  function openVehicle(id, journal = false) {
    location.hash = "car/" + id + (journal ? "/journal" : "");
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
    <div className={user.Dark ? "workspace dark" : "workspace"}>
      <Navigation section={section} user={user} logout={logout} />
      <main className="content">
        {message && <p role="alert">{message}</p>}
        {notice && <p role="status">{notice}</p>}
        {journalError && (
          <p role="alert">
            {journalError}
            <button onClick={refresh}>Повторить</button>
          </p>
        )}
        {docError && <p role="alert">{docError}</p>}
        {inCar ? (
          rawID === "new" || String(current?.ID) === rawID ? (
            <Details
              key={rawID}
              items={items}
              refresh={refresh}
              journal={view === "journal"}
              stats={view === "stats"}
              action={action}
              vehicle={rawID === "new" ? {} : current}
              close={back}
              done={(m) => {
                setCurrent(null);
                change("");
                setVersion((v) => v + 1);
                setNotice(m);
                location.replace("#garage");
              }}
            />
          ) : message ? (
            <button onClick={back}>В гараж</button>
          ) : (
            <p>Загрузка…</p>
          )
        ) : section === "documents" ? (
          <Documents docs={docs} refresh={loadDocs} />
        ) : section === "profile" ? (
          <Profile
            updateProfile={updateProfile}
            ready={!!settings}
            user={user}
            total={data?.total ?? "…"}
            items={items}
            logout={logout}
            sort={sort}
            changeSort={changeSort}
          />
        ) : section !== "garage" ? (
          <Activity
            key={section}
            service={section === "service"}
            items={items}
          />
        ) : (
          <>
            <div className="row heading">
              <h1>
                Мой гараж <small>{data?.total}</small>
              </h1>
              <button className="primary" onClick={() => openVehicle("new")}>
                <Plus />
                Добавить авто
              </button>
            </div>
            <Warnings docs={docs} />
            {!!data?.total && !journalError && (
              <Overview items={items} open={(id) => openVehicle(id, true)} />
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
                <Sort value={sort} change={changeSort} />
              </div>
            )}
            {!data ? (
              <p>Загрузка…</p>
            ) : !data.count ? (
              <div className="empty">
                <CarFront size={64} />
                <h2>
                  {data.total ? "Ничего не найдено" : "В гараже пока пусто"}
                </h2>
                {data.total ? (
                  <button onClick={() => change("")}>Сбросить поиск</button>
                ) : (
                  <p>
                    Добавьте первый автомобиль, чтобы сохранить его данные и
                    фото.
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
                        {v.Year} г. <Gauge /> {v.Mileage.toLocaleString("ru")}{" "}
                        км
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
          </>
        )}
      </main>
    </div>
  );
}
