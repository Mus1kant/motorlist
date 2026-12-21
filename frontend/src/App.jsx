import React, { useState, useEffect } from "react";
import Login from "./components/Login";
import Garage from "./components/Garage";
import api from "./api";

export default function App() {
  const [user, enter] = useState(undefined);
  useEffect(() => {
    api("me")
      .then(enter)
      .catch(() => enter(null));
  }, []);
  return user === undefined ? null : user ? (
    <Garage user={user} exit={() => enter(null)} />
  ) : (
    <Login enter={enter} />
  );
}
