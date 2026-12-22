import React from "react";
import {
  CarFront,
  Wallet,
  Files,
  Wrench,
  UserRound,
  LogOut,
} from "lucide-react";
import Logo from "./Logo";
const links = [
  ["garage", "Гараж", CarFront],
  ["expenses", "Расходы", Wallet],
  ["service", "Обслуживание", Wrench],
  ["documents", "Документы", Files],
  ["profile", "Профиль", UserRound],
];
export function Avatar({ user }) {
  return (
    <b>
      {user.Avatar ? (
        <img
          className="avatar"
          alt="Аватар"
          src={"/api/avatar?v=" + user.revision}
        />
      ) : (
        (user.Name || user.Email)[0].toUpperCase()
      )}
    </b>
  );
}
export default function Navigation({ section, user, logout }) {
  return (
    <div className="sidebar">
      <a href="#garage" className="brand">
        <Logo />
      </a>
      <nav aria-label="Разделы">
        {links.map(([key, label, Icon]) => (
          <a
            href={"#" + key}
            key={key}
            aria-current={section === key ? "page" : undefined}
          >
            <Icon />
            {label}
          </a>
        ))}
      </nav>
      <div className="identity">
        <a href="#profile">
          <Avatar user={user} />
          <span>{user.Name || user.Email}</span>
        </a>
        <button aria-label="Выйти" title="Выйти" onClick={logout}>
          <LogOut />
        </button>
      </div>
    </div>
  );
}
