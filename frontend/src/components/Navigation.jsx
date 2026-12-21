import React from "react";
import { CarFront, Wallet, Wrench, UserRound, LogOut } from "lucide-react";
import Logo from "./Logo";
const links = [
  ["garage", "Гараж", CarFront],
  ["expenses", "Расходы", Wallet],
  ["service", "Обслуживание", Wrench],
  ["profile", "Профиль", UserRound],
];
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
          <b>{user.Email[0].toUpperCase()}</b>
          <span>{user.Email}</span>
        </a>
        <button aria-label="Выйти" title="Выйти" onClick={logout}>
          <LogOut />
        </button>
      </div>
    </div>
  );
}
