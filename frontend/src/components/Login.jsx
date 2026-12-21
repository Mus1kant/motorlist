import React, { useState } from "react";
import { Mail, LockKeyhole, Eye, EyeOff, ArrowRight } from "lucide-react";
import Logo from "./Logo";
import api from "../api";

export default function Login({ enter }) {
  const [isRegistering, setRegistering] = useState(false),
    [showPassword, setShowPassword] = useState(false),
    [message, setMessage] = useState(""),
    [isBusy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      enter(
        await api(
          isRegistering ? "register" : "login",
          "POST",
          JSON.stringify(Object.fromEntries(new FormData(e.target))),
        ),
      );
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login">
      <aside>
        <Logo />
        <div>
          <h1>
            Ваш гараж
            <br />в одном месте<span>.</span>
          </h1>
          <p>
            Храните фотографии и характеристики
            <br />
            автомобилей в личном реестре.
          </p>
        </div>
      </aside>
      <section>
        <form onSubmit={submit}>
          <Logo />
          <h2>{isRegistering ? "Регистрация" : "Вход в гараж"}</h2>
          <p>
            {isRegistering
              ? "Создайте аккаунт для своих автомобилей."
              : "Введите почту и пароль, чтобы продолжить."}
          </p>
          <label>
            Электронная почта
            <div className="input">
              <Mail />
              <input
                name="Email"
                required
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
              />
            </div>
          </label>
          <label>
            Пароль
            <div className="input">
              <LockKeyhole />
              <input
                name="Password"
                required
                type={showPassword ? "text" : "password"}
                autoComplete={
                  isRegistering ? "new-password" : "current-password"
                }
                minLength={isRegistering ? 12 : 1}
                placeholder={
                  isRegistering ? "Не менее 12 символов" : "Введите пароль"
                }
              />
              <button
                type="button"
                aria-label="Показать или скрыть пароль"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {message && <p role="alert">{message}</p>}
          <button className="primary" disabled={isBusy}>
            {isBusy
              ? "Подождите…"
              : isRegistering
                ? "Создать аккаунт"
                : "Войти"}
            <ArrowRight />
          </button>
          <footer>
            {isRegistering ? "Уже есть аккаунт?" : "Нет аккаунта?"}{" "}
            <button
              type="button"
              onClick={() => {
                setRegistering(!isRegistering);
                setMessage("");
              }}
            >
              {isRegistering ? "Войти" : "Зарегистрироваться"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
